import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createEngine } from '../lib/engine.mjs'
import { delay } from '../lib/processes.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const SKILL = resolve(here, '..', '..', 'skills', 'faceless-youtube-video-creator')
const KEY = 'sk-test-0123456789'

let skip = false
try {
  const { launchBrowser } =
    await import('../../skills/faceless-youtube-video-creator/scripts/style.mjs')
  const browser = await launchBrowser()
  await browser.close()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install in the skill folder, then npx playwright install chromium`
}
const skipFilm = skip || (spawnSync('ffmpeg', ['-version']).error ? 'no ffmpeg on PATH' : false)

const FAKE_VOICE = `#!${process.execPath}
const { mkdirSync, readFileSync, writeFileSync, writeSync } = require('node:fs')
const { join } = require('node:path')
const [, , , linesPath, outDir] = process.argv
const wav = (seconds) => {
  const rate = 24000
  const data = Math.round(seconds * rate) * 2
  const b = Buffer.alloc(44 + data)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + data, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(data, 40)
  return b
}
const lines = JSON.parse(readFileSync(linesPath, 'utf8'))
const seconds = {}
mkdirSync(outDir, { recursive: true })
lines.forEach((l, i) => {
  seconds[l.id] = Math.max(0.6, l.text.split(/\\s+/).length * 0.4)
  writeFileSync(join(outDir, l.id + '.wav'), wav(seconds[l.id]))
  if (process.env.TTS_PROGRESS_FD)
    writeSync(Number(process.env.TTS_PROGRESS_FD), JSON.stringify({ type: 'progress', stage: 'voice', done: i + 1, total: lines.length }) + '\\n')
})
console.log(JSON.stringify(seconds))
`

const SLIDES = [
  'Most people write prompts the slow way.',
  'There is a faster way to do it.',
  'Start with the result you want.',
  'Then show one good example.',
  'Ask for the format at the end.',
  'That is the whole trick.'
]

function project(t, { slides = SLIDES, style = {} } = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'engine-render-')))
  const put = (rel, body) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), body)
  }
  put('faceless-youtube.config.json', '{}\n')
  put('videos/v/style.json', JSON.stringify(style))
  put(
    'videos/v/script.md',
    [
      '## [HOOK]',
      ...slides.flatMap((s, i) => [`> SLIDE {"layout":"statement","text":"Point ${i + 1}"}`, s]),
      ''
    ].join('\n')
  )
  put('videos/.tts/venv/bin/python', FAKE_VOICE)
  chmodSync(join(dir, 'videos/.tts/venv/bin/python'), 0o755)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function engine(t, opts = {}) {
  const env = { ...process.env, OPENAI_API_KEY: KEY }
  for (const k of [
    'ANTHROPIC_API_KEY',
    'ELEVENLABS_API_KEY',
    'YOUTUBE_API_KEY',
    'ZERNIO_API_KEY',
    'TYPESAFE_API_KEY',
    'NODE_OPTIONS'
  ])
    delete env[k]
  const e = createEngine({ env, ...opts })
  t.after(() => e.close())
  return e
}

async function first(job, match) {
  for await (const e of job.events()) if (match(e)) return e
  throw new Error('the job ended first')
}

function familyOf(pid) {
  const rows = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,stat=,command='], { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.match(/^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/))
    .filter((m) => m && !m[3].startsWith('Z'))
    .map((m) => ({ pid: Number(m[1]), ppid: Number(m[2]), command: m[4] }))
  const out = rows.filter((r) => r.pid === pid)
  for (let i = 0; i < out.length; i++) out.push(...rows.filter((r) => r.ppid === out[i].pid))
  return out
}

function running(pids) {
  const live = new Set(
    execFileSync('ps', ['-A', '-o', 'pid=,stat='], { encoding: 'utf8' })
      .split('\n')
      .map((l) => l.trim().split(/\s+/))
      .filter(([pid, stat]) => pid && !stat?.startsWith('Z'))
      .map(([pid]) => Number(pid))
  )
  return pids.filter((p) => live.has(p))
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]
  )
}

const clips = (dir) => {
  const clipsDir = join(dir, 'videos/v/video/clips')
  return existsSync(clipsDir)
    ? Object.fromEntries(
        readdirSync(clipsDir)
          .filter((f) => /^a-.*\.mp4$/.test(f))
          .map((f) => [f, statSync(join(clipsDir, f)).mtimeMs])
      )
    : {}
}

describe('engine with the real skill', { skip }, () => {
  test('render-video --slides from another working folder: absolute paths inside the project', async (t) => {
    const dir = project(t, { slides: SLIDES.slice(0, 2) })
    assert.notEqual(process.cwd(), dir)
    const r = await engine(t).start({
      project: dir,
      script: 'render-video',
      args: ['videos/v', '--slides']
    }).result
    assert.equal(r.ok, true, r.stderr)
    assert.deepEqual(
      r.files.map((f) => f.kind),
      ['slide', 'slide', 'sheet']
    )
    for (const f of r.files) {
      assert.ok(isAbsolute(f.path) && f.path.startsWith(dir + sep), f.path)
      assert.ok(existsSync(f.path), f.path)
    }
  })

  test('a lock another process holds stops the render with exit 1', async (t) => {
    const dir = project(t, { slides: SLIDES.slice(0, 1) })
    const lockFile = join(dir, 'videos/v/video/.render.lock')
    mkdirSync(dirname(lockFile), { recursive: true })
    writeFileSync(lockFile, JSON.stringify({ pid: process.pid, started: new Date().toISOString() }))
    const r = await engine(t).start({ project: dir, script: 'render-video', args: ['videos/v'] })
      .result
    assert.equal(r.status, 'failed')
    assert.equal(r.code, 1)
    assert.match(r.problems[0].message, new RegExp(`already running \\(pid ${process.pid} `))
    assert.ok(existsSync(lockFile))
  })
})

describe('engine cancel and restart', { skip: skipFilm }, () => {
  test(
    'cancelled during the slides, nothing is left running; the restart reuses the clips',
    { timeout: 600000 },
    async (t) => {
      const dir = project(t, { style: { voice: 'openai:coral', pace: 3, animate: 'auto' } })
      const e = engine(t)
      const job = e.start({ project: dir, script: 'render-video', args: ['videos/v'] })
      await first(job, (ev) => ev.type === 'file' && ev.kind === 'slide')
      const before = familyOf(job.pid)
      assert.ok(
        before.some((p) => /chrom|headless_shell/i.test(p.command)),
        before.map((p) => p.command).join('\n')
      )
      const r = await job.cancel()
      assert.equal(r.status, 'cancelled')
      assert.equal(r.code, 1)
      const pids = before.map((p) => p.pid)
      for (let until = Date.now() + 3000; running(pids).length && Date.now() < until; )
        await delay(100)
      assert.deepEqual(running(pids), [])
      assert.deepEqual(
        walk(join(dir, 'videos/v')).filter((f) => /\.part(-|$)/.test(f)),
        []
      )
      assert.equal(existsSync(join(dir, 'videos/v/video/.render.lock')), false)
      const kept = clips(dir)
      assert.ok(Object.keys(kept).length >= 1, 'no clip was filmed before the cancel')

      const again = e.start({ project: dir, script: 'render-video', args: ['videos/v'] })
      await first(again, (ev) => ev.type === 'stage')
      assert.throws(
        () => e.start({ project: dir, script: 'render-video', args: ['videos/v'] }),
        (err) => err.code === 'busy'
      )
      const cli = spawnSync(
        process.execPath,
        [join(SKILL, 'scripts/render-video.mjs'), 'videos/v'],
        { cwd: dir, encoding: 'utf8', timeout: 60000 }
      )
      assert.equal(cli.status, 1)
      assert.match(cli.stderr, /already running/)
      const r2 = await again.result
      assert.equal(r2.ok, true, r2.stderr + JSON.stringify(r2.problems))
      assert.ok(existsSync(join(dir, 'videos/v/out/video.mp4')))
      const now = clips(dir)
      for (const [name, mtime] of Object.entries(kept)) assert.equal(now[name], mtime, name)
    }
  )
})
