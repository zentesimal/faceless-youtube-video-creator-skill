import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { slideChrome, slidePage, slideSpec } from '../scripts/slide-spec.mjs'
import { loadStyle } from '../scripts/style.mjs'
import { allLayoutsScript, writePictures } from './fixtures/all-layouts.mjs'
import { SKILL, run, tmpProject } from './helpers.mjs'

const LAYOUTS = [
  'statement',
  'word',
  'points',
  'number',
  'table',
  'doc',
  'chat',
  'quote',
  'scene',
  'grid',
  'versus',
  'chapter',
  'image',
  'screen',
  'mock',
  'illustration',
  'subscribe',
  'end',
  'doodle',
  'fields',
  'flow',
  'meter',
  'point'
]

function project(t, style = {}) {
  const dir = tmpProject(
    {
      'faceless-youtube.config.json': {},
      'videos/x/script.md': allLayoutsScript(),
      'videos/x/style.json': style
    },
    t
  )
  writePictures(join(dir, 'videos/x'))
  return dir
}

const slide = (fields) => ({ id: 's001', line: 3, _over: [], _pins: [], ...fields })

describe('slide-spec.mjs', () => {
  test('gives every one of the 23 layouts a spec, with its pictures', (t) => {
    const dir = project(t)
    const r = run('slide-spec.mjs', ['videos/x', '--json'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const out = r.json()
    assert.deepEqual(Object.keys(out), ['chrome', 'classes', 'slides', 'problems', 'warnings'])
    assert.deepEqual([...new Set(out.slides.map((x) => x.layout))].sort(), [...LAYOUTS].sort())
    const by = (id) => out.slides.find((x) => x.id === id).spec
    assert.match(by('s017')._src, /^data:image\/png;base64,/)
    assert.equal(by('s018')._scr.states.length, 1)
    assert.ok(by('s019')._history.length)
    assert.equal(by('s022')._layers.length, 2)
    assert.match(by('s024')._bg, /^data:image\/png;base64,/)
    assert.deepEqual(
      out.slides.filter((x) => x.layout === 'subscribe').map((x) => [x.frame, x.spec._frame]),
      [
        [0, 0],
        [1, 1],
        [2, 2]
      ]
    )
    for (const x of out.slides) {
      assert.equal(x.spec.say, undefined)
      assert.equal(x.spec.takes, undefined)
    }
    assert.deepEqual(out.problems, [])
    assert.deepEqual(out.warnings, [
      {
        slide: 's023',
        line: 67,
        message: 'picture not generated yet: run scripts/gen-images.mjs (placeholder for now)'
      }
    ])
    assert.equal(out.chrome.lang, 'en')
    assert.deepEqual(out.classes, [])
  })

  test('--slide picks one slide, and nothing is written in the video folder', (t) => {
    const dir = project(t)
    const short = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'videos/s/style.json': { format: 'short' },
        'videos/s/script.md': [
          '## [HOOK]',
          '> SLIDE {"layout":"statement","text":"Stop"}',
          'Stop doing this.',
          '## [PAYOFF]',
          '> SLIDE {"layout":"word","text":"Now"}',
          'Do this now.',
          '## [LOOP]',
          '> SLIDE {"layout":"word","text":"Again"}',
          'Again?',
          ''
        ].join('\n')
      },
      t
    )
    const one = run('slide-spec.mjs', ['videos/s', '--json', '--slide', 's002'], { cwd: short })
    assert.equal(one.code, 0, one.stderr)
    const out = one.json()
    assert.deepEqual(
      out.slides.map((x) => x.id),
      ['s002']
    )
    assert.deepEqual(out.classes, ['vertical'])
    assert.equal(existsSync(join(short, 'videos/s/video')), false)
    const none = run('slide-spec.mjs', ['videos/x', '--slide', 's999'], { cwd: dir })
    assert.equal(none.code, 1)
    assert.match(none.stderr, /no slide s999/)
    assert.equal(existsSync(join(dir, 'videos/x/video')), false)
  })

  test('without --json it lists the slides', (t) => {
    const dir = project(t)
    const r = run('slide-spec.mjs', ['videos/x'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /^s001 · statement · script line 3$/m)
    assert.match(r.stdout, /^s029\.2 · subscribe · script line 87$/m)
    assert.match(r.stderr, /warning \[s023, line 67\]: picture not generated yet/)
  })

  test('a wrong call exits 1 with the usage', (t) => {
    const dir = project(t)
    assert.equal(run('slide-spec.mjs', [], { cwd: dir }).code, 1)
    assert.equal(run('slide-spec.mjs', ['videos/x', '--slide'], { cwd: dir }).code, 1)
    const both = run('render-video.mjs', ['videos/x', '--specs', '--jsonl'], { cwd: dir })
    assert.equal(both.code, 1)
  })
})

describe('slideSpec', () => {
  test('a missing image or picture gives the same problem text as before', (t) => {
    const dir = project(t)
    const W = join(dir, 'videos/x')
    const style = loadStyle(W)
    const image = slideSpec(W, slide({ layout: 'image', src: 'assets/nope.png' }), style)
    assert.deepEqual(image.problems, ['image not found: assets/nope.png'])
    assert.equal(image.spec._src, undefined)
    const screen = slideSpec(W, slide({ layout: 'screen', src: 'assets/gone.png' }), style)
    assert.deepEqual(screen.problems, ['image not found: assets/gone.png'])
    const drawn = slide({ layout: 'illustration', prompt: 'a desk' })
    assert.deepEqual(slideSpec(W, drawn, style).problems, [
      'picture not generated yet: run scripts/gen-images.mjs'
    ])
    const placeholder = slideSpec(W, drawn, style, { onlySlides: true })
    assert.deepEqual(placeholder.problems, [])
    assert.deepEqual(placeholder.warnings, [
      'picture not generated yet: run scripts/gen-images.mjs (placeholder for now)'
    ])
    const layers = slide({
      layout: 'illustration',
      layers: [{ src: 'assets/backdrop.png' }, { src: 'assets/missing.png' }]
    })
    const half = slideSpec(W, layers, style)
    assert.deepEqual(half.problems, ['image not found: assets/missing.png'])
    assert.equal(half.spec._layers, undefined)
  })

  test('a subscribe frame keeps its pins but not their entrance', () => {
    const pin = { id: 'list', _changed: true, _enter: true }
    const s = slide({ layout: 'subscribe', _over: [{ type: 'chip' }], _pins: [pin] })
    const first = slideSpec('/nowhere', s, {}, { frame: null }).spec
    assert.deepEqual(first._pins, [pin])
    assert.deepEqual(first._over, [{ type: 'chip' }])
    const later = slideSpec('/nowhere', s, {}, { frame: 1 }).spec
    assert.deepEqual(later._pins, [{ id: 'list', _changed: false, _enter: false }])
    assert.equal(later._over, undefined)
    assert.equal(later._frame, 1)
  })

  test('the page has every placeholder filled, and the chrome names the channel', (t) => {
    const dir = project(t, { language: 'es', voice: 'ef_dora' })
    const style = loadStyle(join(dir, 'videos/x'))
    const html = slidePage(style)
    for (const file of ['doodles.js', 'scenes.js', 'screens.js'])
      assert.ok(html.includes(readFileSync(join(SKILL, 'assets', file), 'utf8')), file)
    assert.equal(html.includes("window.LOGO = '__LOGO__'"), false)
    assert.equal(html.includes("window.YTICON = '__YTICON__'"), false)
    assert.match(html, /window\.show/)
    const chrome = slideChrome(style)
    assert.deepEqual(Object.keys(chrome), [
      'brand',
      'name',
      'mascot',
      'theme',
      'fonts',
      'channel',
      'lang',
      'treat'
    ])
    assert.equal(chrome.lang, 'es')
  })
})
