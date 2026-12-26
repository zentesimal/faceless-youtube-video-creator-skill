import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { describe, test } from 'node:test'
import { launchBrowser } from '../scripts/style.mjs'
import { installFakeVoice } from './fixtures/fake-tts.mjs'
import { run, tmpProject, write } from './helpers.mjs'

let skip = false
try {
  const browser = await launchBrowser()
  await browser.close()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install, then npx playwright install chromium`
}
if (!skip && spawnSync('ffmpeg', ['-version']).error) skip = 'no ffmpeg on PATH'

const cue = (spec, line) => [`> SLIDE ${JSON.stringify(spec)}`, line]
const script = (edited) =>
  [
    '## [HOOK]',
    ...cue(
      { layout: 'statement', text: 'Small steps win', highlight: 'Small' },
      'Small steps beat big plans.'
    ),
    ...cue(
      { layout: 'number', from: '8%', value: '62%', label: 'kept the habit' },
      'From eight to sixty two percent.'
    ),
    '## [INTRO]',
    ...cue(
      { layout: 'statement', text: 'For busy people', highlight: 'busy' },
      'For anyone who keeps starting over.'
    ),
    ...cue({ layout: 'word', text: 'Three rules' }, 'Three rules, all for today.'),
    '## [IDEA 1] Write it down',
    ...cue(
      {
        layout: 'statement',
        text: 'Write the plan down',
        highlight: 'plan',
        over: { type: 'chip', text: 'Rule 1', at: 'paper' }
      },
      'Write the plan on paper first.'
    ),
    ...cue(
      { layout: 'point', n: 1, of: 2, title: 'Write it down', text: 'One line is enough' },
      'One line is enough to start.'
    ),
    ...(edited
      ? cue(
          { layout: 'point', n: 2, of: 2, title: 'Write it down', text: 'Put it on the fridge' },
          'Put it on the fridge, where the whole family sees it.'
        )
      : cue(
          { layout: 'point', n: 2, of: 2, title: 'Write it down', text: 'Put it where you look' },
          'Put it where you look.'
        )),
    '## [SUMMARY]',
    ...cue(
      { layout: 'statement', text: 'Write it, shrink it, track it', highlight: 'track it' },
      'Write it, shrink it, track it.'
    ),
    ...cue(
      { layout: 'statement', text: 'Start today', highlight: 'today' },
      'Pick one rule and start today.'
    ),
    '## [OUTRO]',
    ...cue({ layout: 'word', text: 'See you' }, 'Next: the same rules on sleep.'),
    ''
  ].join('\n')

function project(t, edited) {
  const dir = tmpProject(
    {
      'faceless-youtube.config.json': {},
      'videos/v/style.json': { pace: 3, animate: 'off', captions: 'chunk' },
      'videos/v/script.md': script(edited)
    },
    t
  )
  installFakeVoice(join(dir, 'videos/.tts'))
  return dir
}

function render(dir) {
  const r = run('render-video.mjs', ['videos/v', '--jsonl'], {
    cwd: dir,
    env: { YT_CHUNK: '2' },
    timeout: 240000
  })
  assert.equal(r.code, 0, r.stderr)
  const events = r.stdout
    .trimEnd()
    .split('\n')
    .map((l) => JSON.parse(l))
  return events.filter((e) => e.type === 'progress' && e.stage === 'join').map((e) => e.reused)
}

const out = (dir, f) => join(dir, 'videos/v/out', f)
const probe = (file, stream, entry) =>
  execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      stream,
      ...(stream === 'v:0' ? ['-count_packets'] : []),
      '-show_entries',
      `stream=${entry}`,
      '-of',
      'csv=p=0',
      file
    ],
    { encoding: 'utf8' }
  ).trim()
const framemd5 = (file) =>
  execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v', '-f', 'framemd5', '-'], {
    encoding: 'utf8',
    maxBuffer: 1 << 26
  })
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split(',').pop().trim())
const parts = (dir) => {
  const p = join(dir, 'videos/v/video/parts')
  return Object.fromEntries(readdirSync(p).map((f) => [join(p, f), statSync(join(p, f)).mtimeMs]))
}
const psnrMin = (a, b) => {
  const r = spawnSync('ffmpeg', ['-i', a, '-i', b, '-lavfi', '[0:v][1:v]psnr', '-f', 'null', '-'], {
    encoding: 'utf8'
  })
  const min = r.stderr.match(/PSNR .* min:(\S+)/)[1]
  return min === 'inf' ? Infinity : Number(min)
}
function tiles(whole, pieces) {
  const starts = pieces.map((seq) => {
    const at = whole.findIndex((_, i) => seq.every((h, k) => whole[i + k] === h))
    assert.ok(at >= 0, 'every part is in the video frame for frame')
    return [at, seq.length]
  })
  starts.sort((a, b) => a[0] - b[0])
  let next = 0
  for (const [at, n] of starts) {
    assert.equal(at, next, 'the parts follow each other with no frame lost or repeated')
    next += n
  }
  assert.equal(next, whole.length)
}

describe('render-video.mjs: the video in parts', { skip }, () => {
  test('a one-slide edit rebuilds only its parts and matches a render from scratch', (t) => {
    const dir = project(t, false)
    const first = render(dir)
    assert.ok(first.length >= 5, `cut into parts (${first.length})`)
    assert.ok(first.every((r) => r === false))
    const total = JSON.parse(readFileSync(out(dir, 'timeline.json'), 'utf8')).total
    const video = out(dir, 'video.mp4')
    assert.equal(parseInt(probe(video, 'v:0', 'nb_read_packets')), Math.round(total * 30))
    assert.ok(Math.abs(parseFloat(probe(video, 'v:0', 'duration')) - total) < 0.001)
    const a = parseFloat(probe(video, 'a:0', 'duration'))
    assert.ok(Math.abs(a - total) <= 1 / 30, `audio ${a} s, video ${total} s`)
    const before = parts(dir)
    assert.equal(Object.keys(before).length, first.length)

    write(dir, 'videos/v/script.md', script(true))
    const second = render(dir)
    assert.equal(second.length, first.length)
    const rebuilt = second.filter((r) => !r).length
    assert.ok(rebuilt >= 1 && rebuilt <= 2, `rebuilt ${rebuilt} of ${second.length}`)
    const after = parts(dir)
    assert.equal(Object.keys(after).length, second.length, 'unused parts are swept')
    const kept = Object.keys(after).filter((f) => f in before)
    assert.equal(kept.length, second.length - rebuilt)
    for (const f of kept) assert.equal(after[f], before[f], `${f} untouched`)

    const fresh = project(t, true)
    render(fresh)
    for (const f of ['timeline.json', 'video.srt', 'chapters.txt'])
      assert.equal(readFileSync(out(fresh, f), 'utf8'), readFileSync(out(dir, f), 'utf8'), f)
    assert.deepEqual(
      Object.keys(parts(fresh)).map((f) => basename(f)),
      Object.keys(after).map((f) => basename(f)),
      'the same parts as a render from scratch'
    )
    tiles(
      framemd5(out(dir, 'video.mp4')),
      Object.keys(after).map((f) => framemd5(f))
    )
    assert.ok(psnrMin(out(fresh, 'video.mp4'), out(dir, 'video.mp4')) >= 35)
  })
})
