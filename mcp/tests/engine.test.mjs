import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { CANCELLED, EngineError, createEngine } from '../lib/engine.mjs'
import { delay } from '../lib/processes.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const FAKE = join(here, 'fixtures', 'skill')
const SKILL = resolve(here, '..', '..', 'skills', 'faceless-youtube-video-creator')

function project(t, files = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'engine-test-')))
  for (const [rel, body] of Object.entries({ 'v/script.md': '', 'w/script.md': '', ...files })) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), body)
  }
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function fake(t, opts = {}) {
  const engine = createEngine({ skillDir: FAKE, ...opts })
  t.after(() => engine.close())
  return engine
}

async function next(job, type) {
  for await (const e of job.events()) if (e.type === type) return e
  throw new Error(`no ${type} event`)
}

const alive = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code !== 'ESRCH'
  }
}
async function gone(pids) {
  for (const until = Date.now() + 3000; Date.now() < until; await delay(50))
    if (!pids.some(alive)) return true
  return false
}

const refused = (fn, code) => assert.throws(fn, (e) => e instanceof EngineError && e.code === code)

describe('engine: reading a script', () => {
  test('JSON lines split across chunks; anything else goes to the log', async (t) => {
    const job = fake(t).start({ project: project(t), script: 'render-video', args: ['v', 'talk'] })
    const seen = []
    job.on('event', (e) => seen.push(e.type))
    const r = await job.result
    assert.equal(r.ok, true)
    assert.equal(r.status, 'done')
    assert.equal(r.code, 0)
    assert.equal(r.stage, 'slides')
    assert.deepEqual(seen, ['stage', 'file', 'progress', 'warning', 'later', 'progress'])
    assert.deepEqual(r.files, [{ kind: 'slide', path: '/p/s001.png', slide: 's001', line: 2 }])
    assert.deepEqual(r.warnings, [{ message: 'slide s002 is long', slide: 's002' }])
    assert.deepEqual(r.problems, [])
    for (const text of ['not json', '[1,2]', '{"no":"type"}', 'drawing the slides'])
      assert.ok(r.stderr.includes(text), text)
    const s = job.snapshot()
    assert.equal(s.status, 'done')
    assert.equal(s.done, 2)
    assert.equal(s.total, 2)
  })

  test('events() replays what happened, then follows until the end', async (t) => {
    const job = fake(t).start({ project: project(t), script: 'render-video', args: ['v', 'talk'] })
    await next(job, 'file')
    const types = []
    for await (const e of job.events()) types.push(e.type)
    assert.deepEqual(types, ['stage', 'file', 'progress', 'warning', 'later', 'progress'])
  })

  test('--jsonl is added once, at the end, and the script runs in the project folder', async (t) => {
    const dir = project(t)
    const job = fake(t).start({
      project: dir,
      script: 'render-video.mjs',
      args: ['v', '--jsonl', 'args', '--slides']
    })
    const e = await next(job, 'args')
    assert.deepEqual(e.argv, ['v', 'args', '--slides', '--jsonl'])
    assert.equal(e.cwd, dir)
    assert.deepEqual(job.args, ['v', 'args', '--slides'])
  })

  test('the setup check runs on the project folder', async (t) => {
    const dir = project(t)
    const job = fake(t).start({
      project: dir,
      script: 'setup-check',
      args: ['.', '--install', 'voice']
    })
    const e = await next(job, 'args')
    assert.deepEqual(e.argv, ['.', '--install', 'voice', '--jsonl'])
    assert.equal(e.cwd, dir)
    assert.equal((await job.result).ok, true)
  })

  test('a problem and its exit code', async (t) => {
    const r = await fake(t).start({
      project: project(t),
      script: 'render-video',
      args: ['v', 'problem']
    }).result
    assert.equal(r.status, 'failed')
    assert.equal(r.code, 2)
    assert.deepEqual(r.problems, [
      { message: 'image not found: chart.png', slide: 's002', line: 4 }
    ])
  })

  test('an exit other than 0 without a problem says so', async (t) => {
    const r = await fake(t).start({
      project: project(t),
      script: 'render-video',
      args: ['v', 'exit', '3']
    }).result
    assert.equal(r.status, 'failed')
    assert.deepEqual(r.problems, [{ message: 'stopped without saying why (exit 3)' }])
  })
})

describe('engine: cancelling', () => {
  test('cancel stops the script, the child in its group and the one in a group of its own', async (t) => {
    const job = fake(t).start({ project: project(t), script: 'render-video', args: ['v', 'hang'] })
    const { pids } = await next(job, 'children')
    assert.ok(pids.every(alive))
    const r = await job.cancel()
    assert.equal(r.status, 'cancelled')
    assert.equal(r.code, 1)
    assert.deepEqual(r.problems, [{ message: CANCELLED }])
    assert.ok(await gone([job.pid, ...pids]), `still running: ${pids.filter(alive)}`)
    assert.equal(job.snapshot().status, 'cancelled')
  })

  test('a script that ignores SIGTERM is killed after graceMs', async (t) => {
    const job = fake(t, { graceMs: 300 }).start({
      project: project(t),
      script: 'render-video',
      args: ['v', 'hang', 'stubborn']
    })
    const { pids } = await next(job, 'children')
    const at = Date.now()
    const r = await job.cancel()
    assert.ok(Date.now() - at >= 300)
    assert.equal(r.status, 'cancelled')
    assert.equal(r.signal, 'SIGKILL')
    assert.deepEqual(r.problems, [{ message: CANCELLED }])
    assert.ok(await gone([job.pid, ...pids]))
  })

  test('close() cancels every running job', async (t) => {
    const engine = createEngine({ skillDir: FAKE })
    const dir = project(t)
    const a = engine.start({ project: dir, script: 'render-video', args: ['v', 'hang'] })
    const b = engine.start({ project: dir, script: 'render-video', args: ['w', 'hang'] })
    const [ca, cb] = await Promise.all([next(a, 'children'), next(b, 'children')])
    await engine.close()
    assert.deepEqual([a.status, b.status], ['cancelled', 'cancelled'])
    assert.ok(await gone([...ca.pids, ...cb.pids]))
  })
})

describe('engine: refusals', () => {
  test('one render per video at a time', async (t) => {
    const engine = fake(t)
    const dir = project(t)
    const job = engine.start({ project: dir, script: 'render-video', args: ['v', 'hang'] })
    refused(
      () => engine.start({ project: dir, script: 'render-video', args: ['./v/', 'hang'] }),
      'busy'
    )
    const other = engine.start({ project: dir, script: 'render-video', args: ['w', 'exit', '0'] })
    assert.equal((await other.result).status, 'done')
    await next(job, 'children')
    await job.cancel()
    const again = engine.start({ project: dir, script: 'render-video', args: ['v', 'exit', '0'] })
    assert.equal((await again.result).status, 'done')
    assert.deepEqual(
      engine.list().map((j) => j.id),
      [job.id, other.id, again.id]
    )
    assert.equal(engine.get(other.id), other)
  })

  test('an unknown script, a missing project and bad arguments', (t) => {
    const engine = fake(t)
    const dir = project(t)
    refused(() => engine.start({ project: dir, script: 'setup', args: ['v'] }), 'unknown-script')
    refused(
      () => engine.start({ project: join(dir, 'nope'), script: 'render-video', args: ['v'] }),
      'no-project'
    )
    refused(() => engine.start({ script: 'render-video', args: ['v'] }), 'no-project')
    for (const args of [[], ['--slides'], ['--jsonl'], [3], 'v'])
      refused(() => engine.start({ project: dir, script: 'render-video', args }), 'bad-args')
    assert.equal(engine.list().length, 0)
  })

  test('Windows is refused', () => {
    const platform = Object.getOwnPropertyDescriptor(process, 'platform')
    Object.defineProperty(process, 'platform', { value: 'win32' })
    try {
      refused(() => createEngine({ skillDir: FAKE }), 'unsupported-platform')
    } finally {
      Object.defineProperty(process, 'platform', platform)
    }
  })
})

describe('engine: the skill and its keys', () => {
  test('finds the skill next to it', () => {
    const engine = createEngine()
    assert.equal(engine.skillDir, SKILL)
    assert.deepEqual(engine.scripts, [
      'render-video',
      'script-stats',
      'render-thumbnails',
      'youtube-meta',
      'gen-images',
      'setup-check'
    ])
  })

  test('keyStatus says where each key comes from, sees .env edits and never holds a value', async (t) => {
    const secret = 'sk-test-engine-0123456789'
    const dir = project(t, { 'faceless-youtube.config.json': '{}' })
    const engine = createEngine({ env: { PATH: process.env.PATH, YOUTUBE_API_KEY: secret } })
    const before = await engine.keyStatus(dir)
    assert.deepEqual(before.OPENAI_API_KEY, { set: false, source: null })
    assert.deepEqual(before.YOUTUBE_API_KEY, { set: true, source: 'environment' })
    writeFileSync(join(dir, '.env'), `OPENAI_API_KEY=${secret}\n`)
    const after = await engine.keyStatus(join(dir, 'v'))
    assert.deepEqual(after.OPENAI_API_KEY, { set: true, source: join(dir, '.env') })
    assert.ok(!JSON.stringify([before, after]).includes(secret))
    await assert.rejects(engine.keyStatus(join(dir, 'nope')), (e) => e.code === 'no-project')
  })
})

describe('engine: short commands', () => {
  const KEY = 'sk-test-run-0123456789'
  const DOTENV_KEY = 'sk-test-dotenv-9876543210'

  test('run returns the JSON a command prints, run in the project folder', async (t) => {
    const dir = project(t)
    const r = await fake(t).run({ project: dir, script: 'hook', args: ['show', 'v', '--json'] })
    assert.equal(r.ok, true)
    assert.equal(r.code, 0)
    assert.deepEqual(r.data.argv, ['show', 'v', '--json'])
    assert.equal(r.data.cwd, dir)
  })

  test('the JSON may come after other lines', async (t) => {
    const r = await fake(t).run({ project: project(t), script: 'hook', args: ['noisy'] })
    assert.deepEqual(r.data.argv, ['noisy'])
    assert.match(r.text, /^setting things up\n/)
  })

  test('a failure keeps its exit code and the end of standard error', async (t) => {
    const r = await fake(t).run({ project: project(t), script: 'hook', args: ['fail'] })
    assert.equal(r.ok, false)
    assert.equal(r.code, 2)
    assert.equal(r.data, null)
    assert.match(r.stderr, /PROBLEM: broken/)
  })

  test('a command that runs too long is stopped', async (t) => {
    const engine = fake(t, { graceMs: 200 })
    await assert.rejects(
      engine.run({ project: project(t), script: 'hook', args: ['sleep'], timeoutMs: 300 }),
      (e) => e instanceof EngineError && e.code === 'timeout'
    )
  })

  test('only the listed commands run', async (t) => {
    const engine = fake(t)
    const dir = project(t)
    for (const script of ['render-video', 'rm', '../hook'])
      await assert.rejects(
        engine.run({ project: dir, script }),
        (e) => e instanceof EngineError && e.code === 'unknown-script'
      )
    await assert.rejects(
      engine.run({ project: dir, script: 'hook', args: [3] }),
      (e) => e.code === 'bad-args'
    )
    await assert.rejects(
      engine.run({ project: join(dir, 'nope'), script: 'hook' }),
      (e) => e.code === 'no-project'
    )
    assert.ok(engine.commands.includes('setup-check'))
    assert.ok(engine.commands.includes('slide-spec'))
  })

  test("keys from the environment and the project's .env never come back", async (t) => {
    const dir = project(t, {
      'faceless-youtube.config.json': '{}',
      '.env': `ELEVENLABS_API_KEY=${DOTENV_KEY}\n`
    })
    const engine = fake(t, { env: { PATH: process.env.PATH, OPENAI_API_KEY: KEY } })
    const r = await engine.run({ project: dir, script: 'hook', args: ['show'] })
    const all = JSON.stringify(r)
    assert.ok(!all.includes(KEY))
    assert.ok(!all.includes(DOTENV_KEY))
    assert.equal(r.data.key, '***')
    assert.match(r.stderr, /using \*\*\* ELEVENLABS_API_KEY=\*\*\*/)
    assert.equal(await engine.mask(dir, `a ${KEY} b`), 'a *** b')
  })
})
