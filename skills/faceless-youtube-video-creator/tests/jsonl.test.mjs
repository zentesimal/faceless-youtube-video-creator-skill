// The `--jsonl` option (scripts/jsonl.mjs, references/json-lines.md): standard output is one JSON object per line,
// the text and the exit codes stay as they are without it, and no API key gets out.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { chmodSync, existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { describe, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { launchBrowser } from '../scripts/style.mjs'
import { SCRIPTS, run, tmpProject, write } from './helpers.mjs'

let skip = false
try {
  const browser = await launchBrowser()
  await browser.close()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install, then npx playwright install chromium`
}

const KEY = 'sk-test-0123456789'
const events = (r) =>
  r.stdout
    .trimEnd()
    .split('\n')
    .map((l) => JSON.parse(l))
const of = (r, type) => events(r).filter((e) => e.type === type)

function executable(dir, rel, body) {
  const p = write(dir, rel, body)
  chmodSync(p, 0o755)
}

const BROKEN = [
  '## [HOOK]',
  '> SLIDE {"layout":"statement","text":"Hello"}',
  '> TONE nope',
  'Hello there.',
  '> SLIDE {"layout":"statement"',
  'Another line.',
  ''
].join('\n')

describe('--jsonl', () => {
  test('script-stats.mjs: problems with their script line, the files, and the same text and exit code', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {}, 'v/script.md': BROKEN }, t)
    const text = run('script-stats.mjs', ['v/script.md'], { cwd: dir })
    const r = run('script-stats.mjs', ['v/script.md', '--jsonl'], { cwd: dir })
    assert.equal(text.code, 2)
    assert.equal(r.code, 2)
    assert.deepEqual(events(r)[0], { type: 'stage', stage: 'script' })
    const problems = of(r, 'problem')
    assert.equal(problems.length, text.stderr.match(/^PROBLEM: /gm).length)
    assert.equal(of(r, 'warning').length, text.stderr.match(/^warning: /gm).length)
    assert.match(problems.find((p) => p.line === 3).message, /^unknown TONE; use one of/)
    assert.match(problems.find((p) => p.line === 5).message, /^SLIDE cue is not valid JSON/)
    assert.deepEqual(of(r, 'file'), [
      { type: 'file', kind: 'teleprompter', path: join(dir, 'v/teleprompter.txt') },
      { type: 'file', kind: 'chapters', path: join(dir, 'v/chapters.txt') }
    ])
    for (const line of (text.stdout + text.stderr).split('\n')) assert.ok(r.stderr.includes(line))
  })

  test('the option works before the folder too', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {}, 'v/script.md': BROKEN }, t)
    const a = run('script-stats.mjs', ['--jsonl', 'v/script.md'], { cwd: dir })
    const b = run('script-stats.mjs', ['v/script.md', '--jsonl'], { cwd: dir })
    assert.equal(a.code, 2)
    assert.equal(a.stdout, b.stdout)
  })

  test('youtube-meta.mjs: what is over the limits', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/youtube.json': { title: 'x'.repeat(101), description: 'What is inside.', tags: ['a'] }
      },
      t
    )
    const r = run('youtube-meta.mjs', ['v', '--jsonl'], { cwd: dir })
    assert.equal(r.code, 2)
    assert.deepEqual(events(r)[0], { type: 'stage', stage: 'details' })
    assert.ok(of(r, 'problem').some((p) => p.message === 'title is 101 characters (max 100)'))
  })

  for (const script of [
    'render-video.mjs',
    'script-stats.mjs',
    'render-thumbnails.mjs',
    'youtube-meta.mjs',
    'gen-images.mjs'
  ])
    test(`${script}: a wrong call is a problem, with exit code 1`, (t) => {
      const r = run(script, ['--jsonl', 'nothing-here'], { cwd: tmpProject({}, t) })
      assert.equal(r.code, 1)
      assert.equal(of(r, 'problem').length, 1)
    })
})

describe('gen-images.mjs --jsonl', () => {
  const generate = (t, curl) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/style.json': { illustrations: true },
        'v/script.md':
          '## [HOOK]\n> SLIDE {"layout":"illustration","prompt":"A lighthouse"}\nHello there.\n'
      },
      t
    )
    executable(dir, 'bin/curl', `#!/bin/sh\n${curl}\n`)
    const env = { OPENAI_API_KEY: KEY, PATH: join(dir, 'bin') + delimiter + process.env.PATH }
    return run('gen-images.mjs', ['v', '--jsonl'], { cwd: dir, env })
  }

  test('a picture: its file, its script line and the progress', (t) => {
    const r = generate(t, `echo '{"data":[{"b64_json":"aGk="}]}'`)
    assert.equal(r.code, 0, r.stderr)
    const [stage, file, progress] = events(r)
    assert.deepEqual(stage, { type: 'stage', stage: 'pictures', total: 1 })
    assert.equal(file.kind, 'picture')
    assert.equal(file.line, 2)
    assert.ok(existsSync(file.path))
    assert.deepEqual(progress, {
      type: 'progress',
      stage: 'pictures',
      done: 1,
      total: 1,
      line: 2
    })
  })

  test('the API key is never printed, even when the provider sends it back', (t) => {
    const r = generate(t, `echo '{"error":{"message":"bad header: Bearer ${KEY}"}}'`)
    assert.equal(r.code, 1)
    assert.deepEqual(of(r, 'problem'), [
      { type: 'problem', message: 'no image: bad header: Bearer ***', line: 2 }
    ])
    assert.ok(!(r.stdout + r.stderr).includes(KEY))
  })
})

describe('the voice --jsonl', () => {
  const speak = (t, python) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'speak.mjs': `import { speak } from '${pathToFileURL(join(SCRIPTS, 'tts-setup.mjs')).href}'
          const seconds = speak([{ id: 's001', text: 'Hi' }], 'voice', { voice: 'openai:coral', speed: 1 })
          console.log('seconds ' + seconds.s001)`
      },
      t
    )
    for (const tts of ['.tts', 'videos/.tts'])
      executable(dir, `${tts}/venv/bin/python`, `#!/bin/sh\n${python}\n`)
    const env = { ...process.env, OPENAI_API_KEY: KEY }
    const args = [join(dir, 'speak.mjs'), 'v', '--jsonl']
    const r = spawnSync(process.execPath, args, { cwd: dir, env, encoding: 'utf8' })
    return { code: r.status, stdout: r.stdout, stderr: r.stderr }
  }

  test("tts.py's own progress lines join ours, and its text goes to standard error", (t) => {
    const line = '{"type":"progress","stage":"voice","done":1,"total":1,"slide":"s001"}'
    const r = speak(t, `echo '${line}' >&3; echo '  voice 1/1 s001' >&2; echo '{"s001": 1.5}'`)
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(events(r), [{ type: 'stage', stage: 'voice', total: 1 }, JSON.parse(line)])
    assert.match(r.stderr, /voice 1\/1 s001/)
    assert.match(r.stderr, /seconds 1\.5/)
  })

  test('a provider error ends the script with a problem and no key', (t) => {
    const r = speak(t, `echo 'tts: api.openai.com answered 401: ${KEY}' >&2; exit 1`)
    assert.equal(r.code, 1)
    assert.deepEqual(of(r, 'problem'), [
      { type: 'problem', message: 'tts: api.openai.com answered 401: ***' }
    ])
    assert.ok(!(r.stdout + r.stderr).includes(KEY))
  })
})

describe('stopping a script --jsonl', () => {
  const stopped = async (t, body) => {
    const dir = tmpProject(
      {
        'wait.mjs': `import { execFileSync } from 'node:child_process'
          import { stage } from '${pathToFileURL(join(SCRIPTS, 'jsonl.mjs')).href}'
          stage('wait')
          ${body}`
      },
      t
    )
    const child = spawn(process.execPath, [join(dir, 'wait.mjs'), 'v', '--jsonl'], {
      cwd: dir,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let stdout = ''
    child.stdout.on('data', (d) => (stdout += d))
    child.stderr.resume()
    await new Promise((ok) => child.stdout.once('data', ok))
    await new Promise((ok) => setTimeout(ok, 200))
    process.kill(-child.pid, 'SIGTERM')
    const [code] = await once(child, 'close')
    return { code, stdout }
  }

  for (const [what, body] of [
    ['waiting on a command', "execFileSync('sleep', ['30'])"],
    ['waiting on a timer', 'await new Promise((ok) => setTimeout(ok, 30000))']
  ])
    test(`a SIGTERM to its group while ${what}: exit 1 and a last problem saying it was cancelled`, async (t) => {
      const r = await stopped(t, body)
      assert.equal(r.code, 1)
      const problems = of(r, 'problem')
      assert.equal(problems.length, 1)
      assert.match(problems.at(-1).message, /^cancelled: stopped before the end/)
    })
})

describe('the pictures --jsonl', { skip }, () => {
  test('render-video.mjs --slides: each slide as it is drawn, and a problem with its slide and line', (t) => {
    const script = [
      '## [HOOK]',
      '> SLIDE {"layout":"statement","text":"Hello"}',
      'Hello there.',
      '> SLIDE {"layout":"image","src":"chart.png"}',
      'Look at this chart.',
      ''
    ].join('\n')
    const dir = tmpProject({ 'faceless-youtube.config.json': {}, 'v/script.md': script }, t)
    const r = run('render-video.mjs', ['v', '--slides', '--jsonl'], { cwd: dir, timeout: 120000 })
    assert.equal(r.code, 2, r.stderr)
    const missing = { message: 'image not found: chart.png', slide: 's002', line: 4 }
    assert.deepEqual(of(r, 'problem')[0], { type: 'problem', ...missing })
    assert.deepEqual(
      of(r, 'progress').map((e) => [e.stage, e.done, e.total, e.slide, e.line]),
      [
        ['slides', 1, 2, 's001', 2],
        ['slides', 2, 2, 's002', 4]
      ]
    )
    const files = of(r, 'file')
    assert.deepEqual(
      files.map((e) => e.kind),
      ['slide', 'slide', 'sheet']
    )
    for (const f of files) assert.ok(existsSync(f.path), f.path)
  })

  test('render-thumbnails.mjs: each variant and the compare sheet', (t) => {
    const variant = { layout: 'bold', text: 'Read the *prompt*' }
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/thumbs/spec.json': { title: 'Prompts', variants: { A: variant, B: variant } }
      },
      t
    )
    const r = run('render-thumbnails.mjs', ['v/thumbs/spec.json', '--jsonl'], {
      cwd: dir,
      timeout: 120000
    })
    assert.ok([0, 2].includes(r.code), r.stderr)
    assert.deepEqual(events(r)[0], { type: 'stage', stage: 'thumbnails', total: 2 })
    assert.deepEqual(
      of(r, 'file').map((e) => [e.kind, e.variant]),
      [
        ['thumbnail', 'A'],
        ['thumbnail', 'B'],
        ['compare', undefined]
      ]
    )
    assert.deepEqual(
      of(r, 'progress').map((e) => [e.done, e.variant]),
      [
        [1, 'A'],
        [2, 'B']
      ]
    )
  })
})
