import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { EngineError, createEngine } from '../lib/engine.mjs'
import { createOps, inside, planCode } from '../lib/ops/index.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const FAKE = join(here, 'fixtures', 'skill')
const KEY = 'sk-test-ops-0123456789'

function folder(t, prefix = 'ops-test-') {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function setup(t) {
  const dir = folder(t)
  mkdirSync(join(dir, 'videos', 'v'), { recursive: true })
  writeFileSync(join(dir, 'faceless-youtube.config.json'), '{}')
  const engine = createEngine({
    skillDir: FAKE,
    env: { PATH: process.env.PATH, OPENAI_API_KEY: KEY }
  })
  t.after(() => engine.close())
  return { dir, ops: createOps({ engine, project: dir }) }
}

const fails = (code) => (e) => e instanceof EngineError && e.code === code

describe('ops: paths stay in the project', () => {
  test('a relative path inside the project is kept, cleaned', (t) => {
    const dir = folder(t)
    mkdirSync(join(dir, 'videos', 'v'), { recursive: true })
    assert.equal(inside(dir, 'videos/v'), join('videos', 'v'))
    assert.equal(inside(dir, './videos/../videos/v/'), join('videos', 'v'))
    assert.equal(inside(dir, 'videos/new'), join('videos', 'new'))
  })

  test('absolute paths, .. and symlinks out of the project are refused', (t) => {
    const dir = folder(t)
    const elsewhere = folder(t, 'ops-elsewhere-')
    symlinkSync(elsewhere, join(dir, 'link'))
    for (const rel of ['/etc', '..', '../x', 'a/../../x', 'link', 'link/new', '', '--out'])
      assert.throws(() => inside(dir, rel), fails('bad-path'), rel)
  })

  test('every operation checks its video path before running anything', async (t) => {
    const { ops } = setup(t)
    await assert.rejects(ops.hook({ video: '../x' }), fails('bad-path'))
    await assert.rejects(ops.outline({ video: '/tmp' }), fails('bad-path'))
    assert.throws(() => ops.startRender({ video: '..' }), fails('bad-path'))
    assert.throws(() => ops.thumbnails({ video: '../v' }), fails('bad-path'))
    await assert.rejects(ops.slideSpecs({ video: '../x' }), fails('bad-path'))
  })
})

describe('ops: slide specs', () => {
  test('every slide, or one, as data', async (t) => {
    const { ops } = setup(t)
    const all = await ops.slideSpecs({ video: 'videos/v' })
    assert.deepEqual(all.argv, [join('videos', 'v'), '--json'])
    assert.equal(all.slides[0].spec.layout, 'statement')
    const one = await ops.slideSpecs({ video: 'videos/v', slide: 's1' })
    assert.deepEqual(one.argv, [join('videos', 'v'), '--json', '--slide', 's1'])
  })

  test('a slide with a problem still comes back, with the problem', async (t) => {
    const { dir, ops } = setup(t)
    mkdirSync(join(dir, 'videos', 'broken'))
    const data = await ops.slideSpecs({ video: 'videos/broken' })
    assert.deepEqual(data.problems, ['PROBLEM [s1, line 3]: image not found: a.png'])
  })
})

describe('ops: no key comes back', () => {
  test('a command result is masked', async (t) => {
    const { ops } = setup(t)
    const data = await ops.hook({ video: 'videos/v' })
    assert.deepEqual(data.argv, ['show', join('videos', 'v'), '--json'])
    assert.equal(data.key, '***')
    assert.ok(!JSON.stringify(data).includes(KEY))
  })

  test('a finished job is masked, standard error included', async (t) => {
    const { ops } = setup(t)
    const r = await ops.packagingCheck({ video: 'videos/v' })
    assert.equal(r.ok, false)
    assert.equal(r.problems[0].message, 'the title is too long')
    assert.ok(!JSON.stringify(r).includes(KEY))
    assert.match(r.stderr, /checked with \*\*\*/)
  })

  test('key status says set or not, never the value', async (t) => {
    const { ops } = setup(t)
    const status = await ops.keyStatus()
    assert.deepEqual(status.OPENAI_API_KEY, { set: true, source: 'environment' })
    assert.ok(!JSON.stringify(status).includes(KEY))
  })
})

describe('ops: jobs', () => {
  test('install takes only the browser or the voice', async (t) => {
    const { ops } = setup(t)
    assert.throws(() => ops.install('ffmpeg'), fails('bad-args'))
    const snap = ops.install('voice')
    assert.equal(snap.script, 'setup-check')
    assert.deepEqual(snap.args, ['.', '--install', 'voice'])
    await ops.cancel(snap.id)
  })

  test('a job is found by its id, only in this project', async (t) => {
    const { ops } = setup(t)
    const other = setup(t).ops
    const snap = ops.slidePreview({ video: 'videos/v' })
    assert.deepEqual(snap.args, [join('videos', 'v'), '--slides'])
    assert.equal(ops.job(snap.id).id, snap.id)
    assert.throws(() => other.job(snap.id), fails('no-job'))
    assert.throws(() => ops.job('nope'), fails('no-job'))
    await ops.cancel(snap.id)
  })
})

describe('ops: publishing needs the code of that exact plan', () => {
  test('wrong, stale and reused codes are refused; the right one posts once', async (t) => {
    const { dir, ops } = setup(t)
    const W = join(dir, 'videos', 'v')
    await assert.rejects(ops.publish({ video: 'videos/v', code: 'x' }), fails('no-plan'))
    await assert.rejects(ops.publishPlan({ video: 'videos/v' }), fails('bad-args'))

    const { plan, code } = await ops.publishPlan({ video: 'videos/v', at: '2027-01-10 09:00' })
    assert.deepEqual(plan.flags, ['--at', '2027-01-10 09:00'])
    assert.equal(code, planCode(readFileSync(join(W, 'publish.json'), 'utf8')))

    await assert.rejects(ops.publish({ video: 'videos/v', code: 'nope' }), fails('bad-code'))
    await assert.rejects(ops.publish({ video: 'videos/v' }), fails('bad-code'))
    assert.equal(existsSync(join(W, 'posted.log')), false)

    const r = await ops.publish({ video: 'videos/v', code })
    assert.equal(r.ok, true)
    await assert.rejects(ops.publish({ video: 'videos/v', code }), fails('used-code'))
    assert.equal(readFileSync(join(W, 'posted.log'), 'utf8'), 'long\n')

    const again = await ops.publishPlan({ video: 'videos/v', queue: true })
    assert.notEqual(again.code, code)
    writeFileSync(join(W, 'publish.json'), '{"changed": true}\n')
    await assert.rejects(
      ops.publish({ video: 'videos/v', what: 'shorts', code: again.code }),
      fails('bad-code')
    )
    await assert.rejects(ops.publish({ video: 'videos/v', what: 'all', code }), fails('bad-args'))
  })
})
