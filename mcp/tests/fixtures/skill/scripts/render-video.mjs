import { spawn } from 'node:child_process'
import { line } from './jsonl.mjs'

const [, mode, extra] = process.argv.slice(2)
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

if (mode === 'args') line({ type: 'args', argv: process.argv.slice(2), cwd: process.cwd() })

if (mode === 'talk') {
  const stage = JSON.stringify({ type: 'stage', stage: 'slides', total: 2 })
  process.stdout.write(stage.slice(0, 9))
  await wait(30)
  process.stdout.write(stage.slice(9) + '\nnot json\n[1,2]\n{"no":"type"}\n')
  process.stderr.write('drawing the slides\n')
  line({ type: 'file', kind: 'slide', path: '/p/s001.png', slide: 's001', line: 2 })
  line({ type: 'progress', stage: 'slides', done: 1, total: 2, slide: 's001', line: 2 })
  line({ type: 'warning', message: 'slide s002 is long', slide: 's002' })
  line({ type: 'later', what: 'a type this engine does not know' })
  line({ type: 'progress', stage: 'slides', done: 2, total: 2, slide: 's002', line: 4 })
}

if (mode === 'problem') {
  line({ type: 'problem', message: 'image not found: chart.png', slide: 's002', line: 4 })
  process.exit(2)
}

if (mode === 'exit') process.exit(Number(extra))

if (mode === 'hang') {
  const inGroup = spawn('sleep', ['60'], { stdio: 'ignore' })
  const ownGroup = spawn('sleep', ['61'], { stdio: 'ignore', detached: true })
  line({ type: 'stage', stage: 'slides', total: 1 })
  line({ type: 'children', pids: [inGroup.pid, ownGroup.pid] })
  process.on('SIGTERM', () => {
    if (extra === 'stubborn') return
    line({ type: 'problem', message: 'cancelled: by the fake' })
    process.exit(1)
  })
  setInterval(() => {}, 1000)
}
