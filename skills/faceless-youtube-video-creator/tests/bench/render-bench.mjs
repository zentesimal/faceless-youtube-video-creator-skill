import { execFileSync, spawn } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { loadavg, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { installFakeVoice } from '../fixtures/fake-tts.mjs'
import { longScript } from '../fixtures/long-script.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const flag = (name, d) => {
  const i = args.indexOf(name)
  return i < 0 ? d : (args[i + 1] ?? d)
}
if (args.includes('--help')) {
  console.log(
    'usage: node tests/bench/render-bench.mjs [--skill <skill folder>] [--label <name>] [--runs 1]\n' +
      '         [--scenarios first,text,voice,add] [--variant base|chunk|pace2|still] [--json <file>] [--keep]'
  )
  process.exit(0)
}

const SKILL = resolve(flag('--skill', resolve(here, '../..')))
const LABEL = flag('--label', SKILL === resolve(here, '../..') ? 'this checkout' : SKILL)
const RUNS = Math.max(1, Number(flag('--runs', '1')) || 1)
const SCENARIOS = flag('--scenarios', 'first,text,voice,add').split(',').filter(Boolean)
const VARIANT = flag('--variant', 'base')
const VARIANTS = {
  base: {},
  chunk: { captions: 'chunk' },
  pace2: { pace: 2 },
  still: { pace: 2, animate: 'off' }
}
if (!VARIANTS[VARIANT]) {
  console.error(`--variant must be one of ${Object.keys(VARIANTS).join(', ')}`)
  process.exit(1)
}
const EDITS = {
  first: {},
  text: { text: true },
  voice: { text: true, voice: true },
  add: { text: true, voice: true, add: true }
}
for (const s of SCENARIOS)
  if (!EDITS[s]) {
    console.error(`unknown scenario ${s}; use ${Object.keys(EDITS).join(', ')}`)
    process.exit(1)
  }

const probe = (file, entries, stream) =>
  execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      ...(stream ? ['-select_streams', stream] : []),
      ...(stream === 'v:0' ? ['-count_packets'] : []),
      '-show_entries',
      entries,
      '-of',
      'csv=p=0',
      file
    ],
    { encoding: 'utf8' }
  ).trim()

function render(project) {
  const started = Date.now()
  const stages = []
  const reused = []
  let tail = ''
  return new Promise((ok, ko) => {
    const child = spawn(
      process.execPath,
      [join(SKILL, 'scripts/render-video.mjs'), 'videos/bench', '--jsonl'],
      { cwd: project, stdio: ['ignore', 'pipe', 'pipe'] }
    )
    child.stderr.on('data', (d) => (tail = (tail + d).slice(-4000)))
    createInterface({ input: child.stdout }).on('line', (line) => {
      let e
      try {
        e = JSON.parse(line)
      } catch {
        return
      }
      if (e.type === 'stage') stages.push({ name: e.stage, at: Date.now() })
      if (e.type === 'progress' && e.stage === 'join' && 'reused' in e) reused.push(e.reused)
    })
    child.on('close', (code) => {
      const end = Date.now()
      if (code !== 0) return ko(new Error(`render-video exited ${code}\n${tail}`))
      const times = {}
      stages.forEach((s, i) => {
        times[s.name] = (times[s.name] || 0) + ((stages[i + 1]?.at ?? end) - s.at) / 1000
      })
      ok({ seconds: (end - started) / 1000, stages: times, reused })
    })
  })
}
function measure(project) {
  const out = join(project, 'videos/bench/out')
  const video = join(out, 'video.mp4')
  const total = JSON.parse(readFileSync(join(out, 'timeline.json'), 'utf8')).total
  const frames = parseInt(probe(video, 'stream=nb_read_packets', 'v:0'))
  const audio = parseFloat(probe(video, 'stream=duration', 'a:0'))
  const mb = statSync(video).size / 1048576
  return {
    total,
    frames,
    expected: Math.round(total * 30),
    audio,
    mbPerMin: mb / (total / 60)
  }
}

async function run(r) {
  const project = realpathSync(mkdtempSync(join(tmpdir(), 'faceless-bench-')))
  writeFileSync(join(project, 'faceless-youtube.config.json'), '{}\n')
  mkdirSync(join(project, 'videos/bench'), { recursive: true })
  writeFileSync(
    join(project, 'videos/bench/style.json'),
    JSON.stringify({ minutes: 10, ...VARIANTS[VARIANT] }, null, 2) + '\n'
  )
  installFakeVoice(join(project, 'videos/.tts'))
  const rows = []
  try {
    for (const scenario of SCENARIOS) {
      writeFileSync(join(project, 'videos/bench/script.md'), longScript(EDITS[scenario]))
      const load = loadavg()[0]
      const res = await render(project)
      const row = { run: r + 1, scenario, load, ...res, ...measure(project) }
      rows.push(row)
      console.error(
        `run ${row.run} ${scenario}: ${row.seconds.toFixed(1)} s (load ${load.toFixed(2)})`
      )
    }
  } finally {
    if (args.includes('--keep')) console.error(`kept ${project}`)
    else rmSync(project, { recursive: true, force: true })
  }
  return rows
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

const all = []
for (let r = 0; r < RUNS; r++) all.push(...(await run(r)))

const stageNames = [...new Set(all.flatMap((x) => Object.keys(x.stages)))]
const head = [
  'scenario',
  'total s',
  ...stageNames,
  'parts reused',
  'MB/min',
  'frames',
  'round(total·30)',
  'audio s',
  'load'
]
const lines = [
  `${LABEL} · variant ${VARIANT} · ${RUNS} run${RUNS > 1 ? 's' : ''} (median)`,
  '',
  '| ' + head.join(' | ') + ' |',
  '|' + head.map(() => ' --- ').join('|') + '|'
]
for (const scenario of SCENARIOS) {
  const xs = all.filter((x) => x.scenario === scenario)
  const last = xs.at(-1)
  const reused = last.reused.length
    ? `${last.reused.filter(Boolean).length}/${last.reused.length}`
    : '-'
  lines.push(
    '| ' +
      [
        scenario,
        median(xs.map((x) => x.seconds)).toFixed(1),
        ...stageNames.map((n) => median(xs.map((x) => x.stages[n] || 0)).toFixed(1)),
        reused,
        last.mbPerMin.toFixed(2),
        last.frames,
        last.expected,
        last.audio.toFixed(3),
        median(xs.map((x) => x.load)).toFixed(2)
      ].join(' | ') +
      ' |'
  )
}
console.log(lines.join('\n'))
const jsonFile = flag('--json', '')
if (jsonFile)
  writeFileSync(
    jsonFile,
    JSON.stringify({ label: LABEL, variant: VARIANT, runs: all }, null, 2) + '\n'
  )
