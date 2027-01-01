import { createHash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { EngineError } from '../engine.mjs'
import { inside } from './paths.mjs'

export { inside } from './paths.mjs'

const INSTALLS = ['browser', 'voice']
const POSTS = ['long', 'shorts']
const HOW = ['asked', 'summary', 'autopilot']
const PUBLISH_MS = 30 * 60 * 1000
const SAMPLES_MS = 15 * 60 * 1000
const PROFILE = /^[\w-]+$/
const SAMPLE_LANGS = ['en', 'es']
const SAMPLE_PROVIDERS = ['kokoro', 'openai', 'elevenlabs']
const TOPIC_STATUSES = ['idea', 'to do', 'draft', 'scheduled', 'published', 'to ignore']
const TOPIC_ID = /^[\w-]+$/
const SOURCE_KINDS = ['post', 'page', 'doc', 'pdf', 'transcript']
const SOURCE_MS = 3 * 60 * 1000
const SUBFOLDER = /^[\w-]+(\/[\w-]+)*$/
const COMPETITION_MS = 5 * 60 * 1000
const TITLE_MS = 45 * 60 * 1000
const TITLE_STEPS = ['fetch', 'build', 'tag', 'analyze']
const TITLE_SETS = ['titles', 'hooks']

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

  async function setupCommand(args) {
    const r = await engine.run({ project: root, script: 'setup', args })
    if (r.code === 2) throw new EngineError('bad-value', lastLine(r.stderr))
    if (!r.ok)
      throw new EngineError('script-failed', lastLine(r.stderr) || `setup exited ${r.code}`)
    return r.data
  }

  let envModule = null
  const skillEnv = async () =>
    (envModule ??= await import(pathToFileURL(join(engine.skillDir, 'scripts', 'env.mjs')).href))

  async function writeKey(write) {
    try {
      return write(await skillEnv())
    } catch (e) {
      if (e instanceof EngineError) throw e
      throw new EngineError('bad-value', e.message)
    }
  }

  async function looks() {
    return (await command('presets', ['--json'])).data.map(({ preview, ...look }) => ({
      ...look,
      preview: Boolean(preview)
    }))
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

    async saveProfile({ name, video: v, set }) {
      if (!PROFILE.test(String(name ?? '')))
        throw new EngineError('bad-args', 'a profile name is letters, digits, - and _')
      if (v === undefined) {
        const flags = settingsFlags({ set })
        if (!flags.length) throw new EngineError('bad-args', 'a profile needs a video or settings')
        return setupCommand(['save', name, ...flags, '--json'])
      }
      const r = await command('setup', ['save', name, video(v)])
      return { ok: r.ok, message: lastLine(r.ok ? r.text : r.stderr) }
    },

    async removeProfile(name) {
      if (!PROFILE.test(String(name ?? '')))
        throw new EngineError('bad-args', 'a profile name is letters, digits, - and _')
      return setupCommand(['remove', name, '--json'])
    },

    async initProject({ set = {}, force = false } = {}) {
      return setupCommand([
        'init',
        ...settingsFlags({ set }),
        ...(force ? ['--force'] : []),
        '--json'
      ])
    },

    async saveDefaults(set = {}) {
      const flags = settingsFlags({ set })
      if (!flags.length) throw new EngineError('bad-args', 'no settings to save')
      return setupCommand(['defaults', ...flags, '--json'])
    },

    setKey: (name, value) => writeKey((m) => m.setKey(root, name, value)),

    removeKey: (name) => writeKey((m) => m.removeKey(root, name)),

    async checkKeys() {
      return (await command('providers', ['--check', '--json'], { timeoutMs: 60000 })).data
    },

    looks,

    async lookPreview(name) {
      const found = (await looks()).find((l) => l.name === name && l.preview)
      return found ? join(engine.skillDir, 'styles', found.name, 'preview.png') : null
    },

    async voiceSamples({ lang = 'en', provider = 'kokoro' } = {}) {
      if (!SAMPLE_LANGS.includes(lang))
        throw new EngineError('bad-args', `samples are in ${SAMPLE_LANGS.join(' or ')}`)
      if (!SAMPLE_PROVIDERS.includes(provider))
        throw new EngineError('bad-args', `the voices are ${SAMPLE_PROVIDERS.join(', ')}`)
      const args = ['--lang', lang, '--json']
      if (provider !== 'kokoro') args.push('--provider', provider)
      const r = await command('voice-samples', args, { timeoutMs: SAMPLES_MS })
      if (!r.ok) throw new EngineError('script-failed', lastLine(r.stderr))
      return {
        samples: (r.data?.samples ?? []).map((s) => ({
          voice: s.voice,
          seconds: s.seconds,
          note: s.note,
          file: basename(s.file)
        }))
      }
    },

    async outline({ video: v }) {
      return (await command('outline', ['show', video(v), '--json'])).data
    },

    async setOutline({ video: v, fields }) {
      if (!fields || typeof fields !== 'object' || Array.isArray(fields))
        throw new EngineError('bad-args', 'the outline fields must be an object')
      const r = await engine.run({
        project: root,
        script: 'outline',
        args: ['set', video(v), '--fields', JSON.stringify(fields), '--json']
      })
      if (r.code === 2) throw new EngineError('bad-value', lastLine(r.stderr))
      if (!r.ok || r.data === null)
        throw new EngineError('script-failed', lastLine(r.stderr) || `outline exited ${r.code}`)
      return r.data
    },

    async competition({ video: v, phrases, big }) {
      const W = video(v)
      const list = Array.isArray(phrases) ? phrases.map((p) => String(p ?? '').trim()) : []
      if (!list.length || list.length > 5 || list.some((p) => !p || p.length > 120))
        throw new EngineError('bad-args', 'one to five phrases, each up to 120 characters')
      const args = ['check', ...list, '--json', '--save', W]
      if (big !== undefined) {
        const n = Number(big)
        if (!Number.isInteger(n) || n < 1000)
          throw new EngineError('bad-args', 'big is a subscriber count of 1,000 or more')
        args.push('--big', String(n))
      }
      const r = await engine.run({
        project: root,
        script: 'competition',
        args,
        timeoutMs: COMPETITION_MS
      })
      if (!r.ok || !Array.isArray(r.data)) {
        const message = lastLine(r.stderr) || `competition exited ${r.code}`
        throw new EngineError(/YOUTUBE_API_KEY/.test(message) ? 'no-key' : 'script-failed', message)
      }
      return r.data
    },

    async competitionBrief({ video: v }) {
      const r = await engine.run({
        project: root,
        script: 'competition',
        args: ['brief', video(v)]
      })
      return { ok: r.ok, message: lastLine(r.ok ? r.text : r.stderr) }
    },

    async titleModel({ video: v }) {
      const W = video(v)
      const status = (await command('title-model', ['status', W, '--json'])).data
      const p = await engine.run({
        project: root,
        script: 'title-model',
        args: ['plan', W, '--json']
      })
      const done = (name) => status.steps.some((s) => s.name === name && s.done)
      const model = done('model')
        ? (await command('title-model', ['show', W, '--json'])).data
        : null
      return { status, plan: p.data ?? null, model }
    },

    async setTitlePlan({ video: v, fields }) {
      if (!fields || typeof fields !== 'object' || Array.isArray(fields))
        throw new EngineError('bad-args', 'the plan fields must be an object')
      const r = await engine.run({
        project: root,
        script: 'title-model',
        args: ['plan', video(v), '--fields', JSON.stringify(fields), '--json']
      })
      if (r.code === 2) throw new EngineError('bad-value', lastLine(r.stderr))
      if (!r.ok || r.data === null)
        throw new EngineError('script-failed', lastLine(r.stderr) || `title-model exited ${r.code}`)
      return r.data
    },

    async reuseTitleModel({ video: v, from } = {}) {
      const W = video(v)
      if (from !== undefined) {
        const F = video(from)
        if (F === W) throw new EngineError('bad-args', 'a video cannot reuse its own model')
        const r = await engine.run({
          project: root,
          script: 'title-model',
          args: ['reuse', W, '--from', F]
        })
        if (!r.ok)
          throw new EngineError(
            'script-failed',
            lastLine(r.stderr) || `title-model exited ${r.code}`
          )
        return {
          copied: true,
          message: r.text.trim().split('\n')[0],
          warning: r.text.match(/^warning: (.*)$/m)?.[1] ?? null
        }
      }
      const r = await engine.run({
        project: root,
        script: 'title-model',
        args: ['reuse', W, '--json']
      })
      if (r.data === null)
        throw new EngineError('script-failed', lastLine(r.stderr) || `title-model exited ${r.code}`)
      return r.data
    },

    async titleModelStep({ video: v, step }) {
      if (!TITLE_STEPS.includes(step))
        throw new EngineError('bad-args', `step is ${TITLE_STEPS.join(', ')}`)
      const r = await engine.run({
        project: root,
        script: 'title-model',
        args: [step, video(v)],
        timeoutMs: TITLE_MS
      })
      if (!r.ok) {
        const message = lastLine(r.stderr) || `title-model ${step} exited ${r.code}`
        throw new EngineError(
          /TYPESAFE_API_KEY|YouTube API key|YOUTUBE_API_KEY/.test(message)
            ? 'no-key'
            : r.code === 1
              ? 'needs-first'
              : 'script-failed',
          message
        )
      }
      return { ok: true, text: r.text }
    },

    async titleSummary({ video: v }) {
      const r = await engine.run({ project: root, script: 'title-model', args: ['show', video(v)] })
      return r.ok ? r.text.trim() : null
    },

    async titleTagCount({ video: v }) {
      return (await command('title-model', ['tag', video(v), '--dry-run', '--json'])).data
    },

    async titleSample({ video: v, set = 'titles', n = 10 }) {
      if (!TITLE_SETS.includes(set))
        throw new EngineError('bad-args', `set is ${TITLE_SETS.join(' or ')}`)
      const count = Number(n)
      if (!Number.isInteger(count) || count < 1 || count > 30)
        throw new EngineError('bad-args', 'n is a whole number from 1 to 30')
      return (
        await command('title-model', [
          'sample',
          video(v),
          '--set',
          set,
          '--n',
          String(count),
          '--json'
        ])
      ).data
    },

    async topics({ status = 'to do', top = 20 } = {}) {
      if (!TOPIC_STATUSES.includes(status))
        throw new EngineError('bad-args', `status is ${TOPIC_STATUSES.join(', ')}`)
      const n = Number(top)
      if (!Number.isInteger(n) || n < 1 || n > 200)
        throw new EngineError('bad-args', 'top is a whole number from 1 to 200')
      return (await command('topics', ['--json', '--status', status, '--top', String(n)])).data
    },

    async topicRow(id) {
      if (!TOPIC_ID.test(String(id ?? '')))
        throw new EngineError('bad-args', 'a topic id is letters, digits and dashes')
      const r = await engine.run({ project: root, script: 'topics', args: ['--id', id, '--json'] })
      return r.ok && r.data ? (r.data.row ?? null) : null
    },

    async readSource({ video: v, ref, kind, browser = false, to } = {}) {
      const W = video(v)
      if (typeof ref !== 'string' || !ref.trim())
        throw new EngineError('bad-args', 'give a link or a file to read')
      const url = /^https?:\/\//i.test(ref)
      const args = ['fetch', url ? ref : inside(root, ref), W]
      if (kind !== undefined) {
        if (!SOURCE_KINDS.includes(kind))
          throw new EngineError('bad-args', `kind is ${SOURCE_KINDS.join(', ')}`)
        args.push('--kind', kind)
      }
      if (browser) args.push('--browser')
      if (to !== undefined) {
        if (!SUBFOLDER.test(String(to)))
          throw new EngineError(
            'bad-path',
            'a folder inside the video folder, like research/sources/1'
          )
        args.push('--to', to)
      }
      args.push('--json')
      const r = await engine.run({ project: root, script: 'source', args, timeoutMs: SOURCE_MS })
      if (r.code === 3) throw new EngineError('needs-tool', lastLine(r.stderr))
      if (r.code === 2) throw new EngineError('unreadable', lastLine(r.stderr))
      if (!r.ok || r.data === null)
        throw new EngineError('script-failed', lastLine(r.stderr) || `source exited ${r.code}`)
      return r.data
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
