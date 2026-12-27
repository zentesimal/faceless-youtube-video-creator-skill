import { createHash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { EngineError } from '../engine.mjs'
import { inside } from './paths.mjs'

export { inside } from './paths.mjs'

const INSTALLS = ['browser', 'voice']
const POSTS = ['long', 'shorts']
const HOW = ['asked', 'summary', 'autopilot']
const PUBLISH_MS = 30 * 60 * 1000

const lastLine = (text) =>
  String(text ?? '')
    .trim()
    .split('\n')
    .pop()

function settingsFlags({ profile, last, set = {} } = {}) {
  const out = []
  if (profile) out.push('--profile', String(profile))
  if (last) out.push('--last')
  for (const [key, value] of Object.entries(set)) {
    if (!/^[A-Za-z][\w.]*$/.test(key)) throw new EngineError('bad-args', `"${key}" isn't a setting`)
    out.push('--set', `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`)
  }
  return out
}

function planFlags(o = {}) {
  const when = ['at', 'queue', 'now'].filter((k) => o[k])
  if (when.length !== 1)
    throw new EngineError('bad-args', 'say when: one of at ("YYYY-MM-DD HH:mm"), queue or now')
  const out = o.at ? ['--at', String(o.at)] : [o.queue ? '--queue' : '--now']
  const values = {
    tz: '--tz',
    shorts: '--shorts',
    shortsTime: '--shorts-time',
    thumb: '--thumb',
    visibility: '--visibility',
    playlist: '--playlist'
  }
  for (const [key, flag] of Object.entries(values)) if (o[key]) out.push(flag, String(o[key]))
  return out
}

export function planCode(text) {
  return createHash('sha256').update(text).digest('hex').slice(0, 12)
}

export function createOps({ engine, project }) {
  const root = realpathSync(project)
  const used = new Set()
  const video = (rel) => inside(root, rel)

  async function command(script, args, opts = {}) {
    const r = await engine.run({ project: root, script, args, ...opts })
    if (r.data === null && !r.ok)
      throw new EngineError('script-failed', lastLine(r.stderr) || `${script} exited ${r.code}`)
    return r
  }

  const started = (script, args) => engine.start({ project: root, script, args }).snapshot()

  async function finished(script, args) {
    const result = await engine.start({ project: root, script, args }).result
    return { ...result, stderr: await engine.mask(root, result.stderr) }
  }

  function job(id) {
    const found = engine.get(id)
    if (!found || found.project !== root) throw new EngineError('no-job', `no job ${id}`)
    return found
  }

  function readPlan(W) {
    const path = join(root, W, 'publish.json')
    if (!existsSync(path))
      throw new EngineError('no-plan', 'no publish plan for this video: make the plan first')
    return readFileSync(path, 'utf8')
  }

  return {
    keyStatus: () => engine.keyStatus(root),

    async setupCheck() {
      return (await command('setup-check', ['--json'])).data
    },

    install(what) {
      if (!INSTALLS.includes(what))
        throw new EngineError('bad-args', `install ${INSTALLS.join(' or ')}, not "${what}"`)
      return started('setup-check', ['.', '--install', what])
    },

    async proposeSettings({ video: v, ...opts } = {}) {
      const args = ['propose', ...(v ? [video(v)] : []), ...settingsFlags(opts), '--json']
      return (await command('setup', args)).data
    },

    async saveSettings({ video: v, how = 'asked', ...opts } = {}) {
      if (!HOW.includes(how)) throw new EngineError('bad-args', `how is ${HOW.join(', ')}`)
      const r = await command('setup', ['write', video(v), ...settingsFlags(opts), '--how', how])
      return { ok: r.ok, message: lastLine(r.ok ? r.text : r.stderr) }
    },

    async profiles() {
      return (await command('setup', ['profiles', '--json'])).data
    },

    async saveProfile({ name, video: v }) {
      if (!/^[\w.-]+$/.test(String(name ?? '')))
        throw new EngineError('bad-args', 'a profile name is letters, digits, dots and dashes')
      const r = await command('setup', ['save', name, video(v)])
      return { ok: r.ok, message: lastLine(r.ok ? r.text : r.stderr) }
    },

    async outline({ video: v }) {
      return (await command('outline', ['show', video(v), '--json'])).data
    },

    async approveOutline({ video: v, how = 'asked' }) {
      if (!HOW.includes(how)) throw new EngineError('bad-args', `how is ${HOW.join(', ')}`)
      const r = await command('outline', ['approve', video(v), '--how', how])
      return { ok: r.ok, message: lastLine(r.ok ? r.text : r.stderr) }
    },

    scriptCheck({ video: v, minutes }) {
      const args = [join(video(v), 'script.md')]
      if (minutes) args.push('--minutes', String(minutes))
      return finished('script-stats', args)
    },

    async hook({ video: v }) {
      return (await command('hook', ['show', video(v), '--json'])).data
    },

    async slideSpecs({ video: v, slide }) {
      const args = [video(v), '--json']
      if (slide !== undefined) args.push('--slide', String(slide))
      return (await command('slide-spec', args)).data
    },

    slidePreview({ video: v }) {
      return started('render-video', [video(v), '--slides'])
    },

    startRender({ video: v, first = false }) {
      return started('render-video', first ? [video(v), '--first', '30'] : [video(v)])
    },

    job: (id) => job(id).snapshot(),

    cancel: (id) => job(id).cancel(),

    thumbnails({ video: v, gallery = false, pick }) {
      const args = [join(video(v), 'thumbs', 'spec.json')]
      if (gallery) args.push('--gallery')
      if (pick) args.push('--pick', String(pick))
      return started('render-thumbnails', args)
    },

    packagingCheck({ video: v, short = false }) {
      return finished('youtube-meta', short ? [video(v), '--short'] : [video(v)])
    },

    async publishPlan({ video: v, ...when }) {
      const W = video(v)
      const r = await command('zernio', ['plan', W, ...planFlags(when), '--json'])
      if (!r.ok)
        throw new EngineError('script-failed', lastLine(r.stderr) || `zernio exited ${r.code}`)
      return { plan: r.data, code: planCode(readPlan(W)) }
    },

    async publish({ video: v, what = 'long', code }) {
      if (!POSTS.includes(what))
        throw new EngineError('bad-args', `publish ${POSTS.join(' or ')}, not "${what}"`)
      const W = video(v)
      if (!code || planCode(readPlan(W)) !== code)
        throw new EngineError(
          'bad-code',
          'that confirmation code is not for the current plan: make the plan again and confirm it'
        )
      const once = `${W}\n${what}\n${code}`
      if (used.has(once))
        throw new EngineError(
          'used-code',
          'that plan was already confirmed: nothing was posted again'
        )
      used.add(once)
      const r = await engine.run({
        project: root,
        script: 'zernio',
        args: [what, W, '--confirm'],
        timeoutMs: PUBLISH_MS
      })
      return { ok: r.ok, message: lastLine(r.ok ? r.text : r.stderr) }
    }
  }
}
