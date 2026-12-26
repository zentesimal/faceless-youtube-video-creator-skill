// scripts/script-reader.mjs: script.md as every script reads it, in Node and in a browser page.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, describe, test } from 'node:test'
import { readScript } from '../scripts/script-reader.mjs'
import { launchBrowser } from '../scripts/style.mjs'
import { SCRIPTS, run, tmpProject } from './helpers.mjs'

const md = (...rows) => rows.join('\n')
const SCRIPT = md(
  '# Working title', // 1
  'A note to myself.',
  '',
  '## [HOOK]', // 4
  '> SLIDE {"layout":"statement","text":"One"}',
  '> TONE intrigue',
  'You think you know this one?',
  '> BEAT',
  'You do not.', // 9
  '',
  '### a sub heading',
  '<!-- a comment -->',
  '## [IDEA 2]  Show an example ', // 13
  '> DEMO (5s): typing',
  'Before any slide.',
  '> SLIDE {"layout":"doc"}', // 16
  '> COMMENT',
  '  Which one do you use?  '
)

describe('readScript', () => {
  test('sections, with their number, title and line', () => {
    assert.deepEqual(readScript(SCRIPT).sections, [
      { tag: 'HOOK', n: null, title: '', line: 4 },
      { tag: 'IDEA', n: 2, title: 'Show an example', line: 13 }
    ])
    assert.equal(readScript('## [MID HOOK]').sections[0].tag, 'MID HOOK')
  })

  test('slides, with their JSON, spoken lines, tones and beats', () => {
    assert.deepEqual(readScript(SCRIPT).slides, [
      {
        section: 0,
        line: 5,
        spec: { layout: 'statement', text: 'One' },
        error: null,
        say: [
          { line: 7, text: 'You think you know this one?', tone: 'intrigue' },
          { line: 9, text: 'You do not.', tone: null }
        ],
        beats: [0]
      },
      {
        section: 1,
        line: 16,
        spec: { layout: 'doc' },
        error: null,
        say: [{ line: 18, text: 'Which one do you use?', tone: null }],
        beats: []
      }
    ])
  })

  test('lines, in order: comments, headings and anything before the first section are left out', () => {
    const lines = readScript(SCRIPT).lines
    assert.deepEqual(
      lines.map((l) => [l.line, l.kind, l.section, l.slide]),
      [
        [4, 'section', 0, null],
        [5, 'slide', 0, 0],
        [6, 'tone', 0, 0],
        [7, 'say', 0, 0],
        [8, 'beat', 0, 0],
        [9, 'say', 0, 0],
        [13, 'section', 1, null],
        [14, 'cue', 1, null],
        [15, 'say', 1, null],
        [16, 'slide', 1, 1],
        [17, 'comment', 1, 1],
        [18, 'say', 1, 1]
      ]
    )
    assert.equal(lines[7].text, 'DEMO (5s): typing')
  })

  test('Windows line endings read the same', () => {
    assert.deepEqual(readScript(SCRIPT.replace(/\n/g, '\r\n')), readScript(SCRIPT))
  })

  test('a cue that is not a JSON object still starts its slide, with the reason', () => {
    for (const cue of ['{"layout":"doc",}', '{"layout":"doc"', '{"layout":"doc"} x', '', '[1]']) {
      const { slides } = readScript(
        md('## [HOOK]', '> SLIDE {"layout":"doc"}', 'One.', `> SLIDE ${cue}`, 'Two.')
      )
      assert.equal(slides.length, 2, cue)
      assert.equal(slides[1].spec, null, cue)
      assert.ok(slides[1].error, cue)
      assert.deepEqual(
        slides.map((s) => s.say.map((l) => l.text)),
        [['One.'], ['Two.']],
        cue
      )
    }
  })

  test('tones: taken by a spoken line, replaced by another tone, left over, unknown', () => {
    const { lines, slides } = readScript(
      md(
        '## [HOOK]',
        '> SLIDE {"layout":"doc"}',
        '> TONE warm',
        '> TONE: Serious',
        'One.',
        '> TONE nope',
        '> TONE playful',
        '## [INTRO]',
        'Two.'
      )
    )
    assert.deepEqual(
      lines.filter((l) => l.kind === 'tone').map((l) => [l.tone, l.spoken, l.replaced]),
      [
        ['warm', false, true],
        ['serious', true, false],
        ['', false, false],
        ['playful', false, false]
      ]
    )
    assert.equal(slides[0].say[0].tone, 'serious')
    assert.equal(lines.at(-1).tone, null, 'a tone does not cross into the next section')
  })

  test('a beat before any spoken line of its slide is marked', () => {
    const { lines, slides } = readScript(
      md('## [HOOK]', '> BEAT', '> SLIDE {"layout":"doc"}', '> BEAT', 'One.', '> beat')
    )
    assert.deepEqual(
      lines.filter((l) => l.kind === 'beat').map((l) => l.spoken),
      [false, false, true]
    )
    assert.deepEqual(slides[0].beats, [0])
  })

  test('an empty or missing script reads as nothing', () => {
    for (const x of ['', undefined, null, '# Title\n\nJust text.'])
      assert.deepEqual(readScript(x), { sections: [], slides: [], lines: [] })
  })
})

describe('the scripts agree on a SLIDE cue', () => {
  const project = (t, cue) =>
    tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/script.md': md('## [HOOK]', '> SLIDE {"layout":"doc"}', 'One.', cue, 'Two.')
      },
      t
    )

  test('render-video.mjs stops on one it cannot read instead of leaving the slide out', (t) => {
    const dir = project(t, '> SLIDE {"layout":"statement","text":"Two"')
    const render = run('render-video.mjs', ['v', '--slides'], { cwd: dir })
    assert.equal(render.code, 2, render.stdout)
    assert.match(render.stderr, /PROBLEM: line 4: SLIDE cue is not valid JSON/)
    assert.match(
      run('script-stats.mjs', ['v/script.md'], { cwd: dir }).stderr,
      /PROBLEM: line 4: SLIDE cue is not valid JSON/
    )
  })

  test('gen-images.mjs makes no picture for a cue above the first section', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/script.md': md(
          '> SLIDE {"layout":"illustration","prompt":"a lamp"}',
          '## [HOOK]',
          '> SLIDE {"layout":"illustration","prompt":"a boat"}',
          'One.'
        )
      },
      t
    )
    const r = run('gen-images.mjs', ['v', '--dry-run'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /^1 picture cue in script\.md/)
    assert.match(r.stdout, /script line 3 \(illustration\)/)
  })
})

let browser = null
let skip = false
try {
  browser = await launchBrowser()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install, then npx playwright install chromium`
}
after(() => browser?.close())

test('loads in a browser and reads the same', { skip }, async () => {
  const page = await browser.newPage()
  await page.route('http://skill.test/**', (route) => {
    const { pathname } = new URL(route.request().url())
    return pathname === '/'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
      : route.fulfill({
          contentType: 'text/javascript',
          body: readFileSync(join(SCRIPTS, pathname), 'utf8')
        })
  })
  await page.goto('http://skill.test/')
  const out = await page.evaluate(
    async (text) => (await import('/script-reader.mjs')).readScript(text),
    SCRIPT
  )
  assert.deepEqual(out, readScript(SCRIPT))
})
