import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { signalGroup, stopGroup } from './processes.mjs'

export const SCRIPTS = [
  'render-video',
  'script-stats',
  'render-thumbnails',
  'youtube-meta',
  'gen-images',
  'setup-check'
]
export const COMMANDS = [
  'setup',
  'outline',
  'hook',
  'presets',
  'voice-samples',
  'source',
  'title-model',
  'competition',
  'topics',
  'zernio',
  'setup-check',
  'providers',
  'slide-spec'
]
export const CANCELLED =
  'cancelled: stopped before the end; run it again to go on, what was finished is kept'

const here = dirname(fileURLToPath(import.meta.url))

export class EngineError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'EngineError'
    this.code = code
  }
}

export function findSkill(from = here) {
  for (const rel of ['../skill', '../../skills/faceless-youtube-video-creator']) {
    const dir = resolve(from, rel)
    if (existsSync(join(dir, 'scripts', 'jsonl.mjs'))) return dir
  }
  return null
}

function realDir(project) {
  try {
    const dir = realpathSync(project)
    if (statSync(dir).isDirectory()) return dir
  } catch {}
  throw new EngineError('no-project', `no project folder at ${project}`)
}

const fields = ({ type, ...rest }) => rest

export function readJson(text) {
  const t = String(text ?? '').trim()
  if (!t) return null
  try {
    return JSON.parse(t)
  } catch {}
  try {
    return JSON.parse(t.split('\n').pop())
  } catch {
    return null
  }
}

const hide = (keys, text) => keys.reduce((t, key) => t.split(key).join('***'), String(text ?? ''))

class Job extends EventEmitter {
  #log = []
  #wake = []
  #tail = Buffer.alloc(0)
  #tailBytes
  #state = { stage: null, done: 0, total: undefined }
  #problems = []
  #warnings = []
  #files = []
  #exit = null
  #stopping = null
  #cancelAsked = false
  #graceMs
  #exited
  #finish

  constructor({ child, script, project, args, graceMs, stderrBytes }) {
    super()
    this.id = randomUUID()
    this.pid = child.pid
    this.script = script
    this.project = project
    this.args = args
    this.status = 'running'
    this.startedAt = Date.now()
    this.endedAt = null
    this.#graceMs = graceMs
    this.#tailBytes = stderrBytes
    this.result = new Promise((ok) => (this.#finish = ok))

    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
    lines.on('line', (line) => this.#line(line))
    child.stderr.on('data', (chunk) => this.#keep(chunk))
    this.#exited = new Promise((ok) =>
      child.once('exit', (code, signal) => {
        this.#exit = { code, signal }
        signalGroup(this.pid, 'SIGKILL')
        setTimeout(() => {
          child.stdout.destroy()
          child.stderr.destroy()
        }, 2000).unref()
        ok()
      })
    )
    child.on('error', (e) => {
      if (this.pid) return
      this.#exit = { code: null, signal: null }
      this.#add({ type: 'problem', message: `could not start ${script}: ${e.message}` })
      this.#end()
    })
    const closed = (emitter) => new Promise((ok) => emitter.once('close', ok))
    if (this.pid)
      Promise.all([closed(child), closed(lines), this.#exited]).then(async () => {
        await this.#stopping
        this.#end()
      })
  }

  #keep(chunk) {
    this.#tail = Buffer.concat([this.#tail, Buffer.from(chunk)])
    if (this.#tail.length > this.#tailBytes)
      this.#tail = this.#tail.subarray(this.#tail.length - this.#tailBytes)
  }

  #line(line) {
    let event = null
    try {
      event = JSON.parse(line)
    } catch {}
    if (
      event &&
      typeof event === 'object' &&
      !Array.isArray(event) &&
      typeof event.type === 'string'
    )
      this.#take(event)
    else this.#keep(line + '\n')
  }

  #take(event) {
    if (event.type === 'problem' && this.#cancelAsked) return
    if (event.type === 'stage') this.#state = { stage: event.stage, done: 0, total: event.total }
    else if (event.type === 'progress') {
      this.#state.done = event.done
      if (event.total !== undefined) this.#state.total = event.total
    }
    this.#add(event)
  }

  #add(event) {
    if (event.type === 'problem') this.#problems.push(fields(event))
    else if (event.type === 'warning') this.#warnings.push(fields(event))
    else if (event.type === 'file') this.#files.push(fields(event))
    this.#log.push(event)
    this.emit('event', event)
    this.#wakeUp()
  }

  #wakeUp() {
    for (const wake of this.#wake.splice(0)) wake()
  }

  #end() {
    if (this.status !== 'running') return
    const { code, signal } = this.#exit
    if (this.#cancelAsked) this.#add({ type: 'problem', message: CANCELLED })
    else if (code !== 0 && !this.#problems.length)
      this.#add({
        type: 'problem',
        message: `stopped without saying why (${code !== null ? `exit ${code}` : `signal ${signal}`})`
      })
    this.status = this.#cancelAsked ? 'cancelled' : code === 0 ? 'done' : 'failed'
    this.endedAt = Date.now()
    const result = {
      ok: this.status === 'done',
      status: this.status,
      code,
      signal,
      stage: this.#state.stage,
      problems: [...this.#problems],
      warnings: [...this.#warnings],
      files: [...this.#files],
      stderr: this.#tail.toString('utf8')
    }
    this.emit('end', result)
    this.#wakeUp()
    this.#finish(result)
  }

  cancel() {
    if (this.status === 'running' && !this.#exit && !this.#cancelAsked) {
      this.#cancelAsked = true
      this.#stopping = stopGroup(this.pid, { graceMs: this.#graceMs, exited: this.#exited })
    }
    return this.result
  }

  async *events() {
    for (let i = 0; ; ) {
      while (i < this.#log.length) yield this.#log[i++]
      if (this.status !== 'running') return
      await new Promise((ok) => this.#wake.push(ok))
    }
  }

  snapshot() {
    return {
      id: this.id,
      pid: this.pid,
      script: this.script,
      project: this.project,
      args: [...this.args],
      status: this.status,
      stage: this.#state.stage,
      done: this.#state.done,
      total: this.#state.total,
      problems: [...this.#problems],
      warnings: [...this.#warnings],
      files: [...this.#files],
      code: this.#exit?.code ?? null,
      signal: this.#exit?.signal ?? null,
      startedAt: this.startedAt,
      endedAt: this.endedAt
    }
  }
}

export function createEngine({
  skillDir,
  graceMs = 5000,
  env = process.env,
  stderrBytes = 65536
} = {}) {
  if (process.platform === 'win32')
    throw new EngineError(
      'unsupported-platform',
      'the engine runs on macOS and Linux; on Windows, run it inside WSL'
    )
  const skill = skillDir ? resolve(skillDir) : findSkill()
  if (!skill || !existsSync(join(skill, 'scripts', 'jsonl.mjs')))
    throw new EngineError('no-skill', `no skill folder with scripts/jsonl.mjs at ${skill ?? here}`)

  const jobs = new Map()
  const renders = new Map()
  const onExit = () => {
    for (const job of jobs.values()) if (job.status === 'running') signalGroup(job.pid, 'SIGTERM')
  }
  let hooked = false

  function start({ project, script, args = [] } = {}) {
    const name = String(script ?? '').replace(/\.mjs$/, '')
    if (!SCRIPTS.includes(name))
      throw new EngineError(
        'unknown-script',
        `unknown script "${script}" (use ${SCRIPTS.join(', ')})`
      )
    const dir = realDir(project)
    if (!Array.isArray(args) || !args.every((a) => typeof a === 'string'))
      throw new EngineError('bad-args', 'args must be a list of strings')
    const rest = args.filter((a) => a !== '--jsonl')
    if (!rest[0] || rest[0].startsWith('--'))
      throw new EngineError(
        'bad-args',
        `the first argument is the video folder (or the file) ${name} works on, relative to the project`
      )
    let key = null
    if (name === 'render-video') {
      const target = resolve(dir, rest[0])
      try {
        key = realpathSync(target)
      } catch {
        key = target
      }
      const other = renders.get(key)
      if (other) throw new EngineError('busy', `${key} is already being rendered (job ${other.id})`)
    }

    const child = spawn(
      process.execPath,
      [join(skill, 'scripts', `${name}.mjs`), ...rest, '--jsonl'],
      {
        cwd: dir,
        env,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe']
      }
    )
    const job = new Job({ child, script: name, project: dir, args: rest, graceMs, stderrBytes })
    jobs.set(job.id, job)
    if (key) {
      renders.set(key, job)
      job.result.then(() => renders.get(key) === job && renders.delete(key))
    }
    if (!hooked) {
      hooked = true
      process.on('exit', onExit)
    }
    return job
  }

  let envModule = null
  const skillEnv = async () =>
    (envModule ??= await import(pathToFileURL(join(skill, 'scripts', 'env.mjs')).href))

  async function secrets(dir) {
    const m = await skillEnv()
    const path = join(m.projectDir(undefined, dir), '.env')
    const vars = existsSync(path) ? m.parseEnv(readFileSync(path, 'utf8')) : {}
    return Object.keys(m.KNOWN)
      .filter((name) => name.endsWith('_KEY'))
      .map((name) => env[name] || vars[name])
      .filter((key) => key?.length >= 8)
  }

  async function run({ project, script, args = [], timeoutMs = 120000 } = {}) {
    const name = String(script ?? '').replace(/\.mjs$/, '')
    if (!COMMANDS.includes(name))
      throw new EngineError(
        'unknown-script',
        `unknown command "${script}" (use ${COMMANDS.join(', ')})`
      )
    const dir = realDir(project)
    if (!Array.isArray(args) || !args.every((a) => typeof a === 'string'))
      throw new EngineError('bad-args', 'args must be a list of strings')
    const keys = await secrets(dir)
    const child = spawn(process.execPath, [join(skill, 'scripts', `${name}.mjs`), ...args], {
      cwd: dir,
      env,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    const out = []
    let err = Buffer.alloc(0)
    child.stdout.on('data', (chunk) => out.push(chunk))
    child.stderr.on('data', (chunk) => {
      err = Buffer.concat([err, chunk])
      if (err.length > stderrBytes) err = err.subarray(err.length - stderrBytes)
    })
    const exited = new Promise((ok) => child.once('exit', ok))
    let stopping = null
    const timer = setTimeout(() => {
      stopping = stopGroup(child.pid, { graceMs, exited })
    }, timeoutMs)
    const [code, signal] = await new Promise((ok, fail) => {
      child.once('error', (e) => {
        clearTimeout(timer)
        fail(new EngineError('start-failed', `could not start ${name}: ${e.message}`))
      })
      child.once('close', (c, s) => {
        clearTimeout(timer)
        ok([c, s])
      })
    })
    signalGroup(child.pid, 'SIGKILL')
    if (stopping) {
      await stopping
      throw new EngineError(
        'timeout',
        `${name} ran longer than ${Math.round(timeoutMs / 1000)} s and was stopped`
      )
    }
    const stdout = hide(keys, Buffer.concat(out).toString('utf8'))
    return {
      ok: code === 0,
      code,
      signal,
      data: readJson(stdout),
      text: stdout,
      stderr: hide(keys, err.toString('utf8'))
    }
  }

  return {
    skillDir: skill,
    scripts: [...SCRIPTS],
    commands: [...COMMANDS],
    start,
    run,
    get: (id) => jobs.get(id),
    list: () => [...jobs.values()],
    async keyStatus(project) {
      const dir = realDir(project)
      const { keyStatus } = await skillEnv()
      return keyStatus(dir, env)
    },
    async mask(project, text) {
      return hide(await secrets(realDir(project)), text)
    },
    async close() {
      await Promise.all([...jobs.values()].map((job) => job.cancel()))
      if (hooked) process.off('exit', onExit)
      hooked = false
    }
  }
}
