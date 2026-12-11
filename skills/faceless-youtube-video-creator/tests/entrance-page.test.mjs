// 0.18.0 text entrances in the real slide page (assets/slide.html in headless Chromium): words, zoom-in, zoom-out
// and focus as anim() plays them, the lines staying where the still put them; and the renderer filming a slide
// again when only the look's CSS changed. Skipped when Playwright or a Chromium can't start; the renderer part also
// needs ffmpeg.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { launchBrowser } from '../scripts/style.mjs'
import { SKILL, run, tmpProject, write } from './helpers.mjs'

let browser = null
let skip = false
try {
  browser = await launchBrowser()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install, then npx playwright install chromium`
}
const skipFilm = skip || (spawnSync('ffmpeg', ['-version']).error ? 'no ffmpeg on PATH' : false)

// the page as render-video.mjs builds it (no web fonts: the fallbacks are enough to lay it out)
const pageFile = (() => {
  if (skip) return null
  const dir = mkdtempSync(join(tmpdir(), 'faceless-page-'))
  const asset = (f) => readFileSync(join(SKILL, 'assets', f), 'utf8')
  const html = asset('slide.html')
    .replace('/*FONTS*/', '')
    .replace('/*DOODLES*/', () => asset('doodles.js'))
    .replace('/*SCENES*/', () => asset('scenes.js'))
    .replace('/*SCREENS*/', () => asset('screens.js'))
  const p = join(dir, 'slide.html')
  writeFileSync(p, html)
  return { p, dir }
})()
after(async () => {
  await browser?.close()
  if (pageFile) rmSync(pageFile.dir, { recursive: true, force: true })
})

async function open() {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(pageFile.p).href)
  const chrome = { brand: false, lang: 'en' }
  return {
    page,
    errors,
    show: (S) => page.evaluate(([S, C]) => window.show(S, C), [S, chrome]),
    anim: (S, o = {}) => page.evaluate(([S, o]) => window.anim(S, { fps: 30, ...o }), [S, o]),
    seek: (t) => page.evaluate((t) => window.seek(t), t),
    $eval: (fn, arg) => page.evaluate(fn, arg)
  }
}
// where each word of the headline sits: [word, left, top, width] from its text (before and after any wrapping)
const lines = () => {
  const h = document.querySelector('.box .h')
  const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT)
  const out = []
  while (walk.nextNode()) {
    const t = walk.currentNode
    for (const m of t.nodeValue.matchAll(/[^ \t\n\r]+/g)) {
      const r = document.createRange()
      r.setStart(t, m.index)
      r.setEnd(t, m.index + m[0].length)
      const b = r.getBoundingClientRect()
      out.push([m[0], Math.round(b.left), Math.round(b.top), Math.round(b.width)])
    }
  }
  return out
}
const style = (sel) => {
  const e = document.querySelector(sel)
  const cs = getComputedStyle(e)
  return { opacity: Number(cs.opacity), transform: cs.transform, filter: cs.filter }
}

describe('slide page: text entrances', { skip }, () => {
  const S = {
    layout: 'statement',
    text: 'Free tools get three times the views',
    highlight: 'three times',
    sub: 'against the same channel'
  }

  test('rise (the default): no word spans, the headline rises in as before', async () => {
    const p = await open()
    await p.show(S)
    const info = await p.anim(S)
    assert.ok(info.intro > 0)
    assert.equal(await p.$eval(() => document.querySelectorAll('.kw').length), 0)
    await p.seek(0)
    const h = await p.$eval(style, '.box .h')
    assert.equal(h.opacity, 0)
    assert.match(h.transform, /matrix\(1, 0, 0, 1, 0, 36\)/, 'it starts 36 px low')
    assert.deepEqual(p.errors, [])
    await p.page.close()
  })

  test('words: one span a word, each in after the last; the lines stay where the still put them', async () => {
    const p = await open()
    await p.show(S)
    const still = await p.$eval(lines)
    const W = { ...S, _entrance: 'words' }
    const info = await p.anim(W)
    const words = await p.$eval(() =>
      [...document.querySelectorAll('.box .h .kw')].map((w) => w.textContent)
    )
    assert.deepEqual(words, ['Free', 'tools', 'get', 'three', 'times', 'the', 'views'])
    assert.equal(
      await p.$eval(() => document.querySelectorAll('.box .h .hl .kw').length),
      2,
      'the highlighted words are wrapped inside the highlight'
    )
    await p.seek(0.15)
    const early = await p.$eval(() =>
      [...document.querySelectorAll('.box .h .kw')].map((w) => Number(getComputedStyle(w).opacity))
    )
    assert.ok(early[0] > 0, 'the first word is on its way')
    assert.equal(early[6], 0, 'the last word is not in yet')
    await p.seek(info.intro)
    const end = await p.$eval(() =>
      [...document.querySelectorAll('.box .h .kw')].map((w) => Number(getComputedStyle(w).opacity))
    )
    assert.ok(
      end.every((o) => o === 1),
      'every word is in at the end'
    )
    assert.deepEqual(await p.$eval(lines), still, 'same lines, same places as the still')
    // anim() can run twice on a slide (re-timed for a short slot): the words are wrapped once
    await p.anim(W, { speed: 2 })
    assert.equal(await p.$eval(() => document.querySelectorAll('.box .h .kw').length), 7)
    assert.deepEqual(p.errors, [])
    await p.page.close()
  })

  test('words: a no-break space keeps its words in one span', async () => {
    const p = await open()
    const N = { layout: 'word', text: 'ME: 6 %', _entrance: 'words' }
    await p.show(N)
    await p.anim(N)
    const words = await p.$eval(() =>
      [...document.querySelectorAll('.box .h .kw')].map((w) => w.textContent)
    )
    assert.deepEqual(words, ['ME:', '6 %'])
    await p.page.close()
  })

  test('zoom-in grows from small, zoom-out lands from big, focus sharpens; all land as the still', async () => {
    for (const [e, check] of [
      ['zoom-in', (h) => /matrix\(0\.5, 0, 0, 0\.5/.test(h.transform)],
      ['zoom-out', (h) => /matrix\(1\.6, 0, 0, 1\.6/.test(h.transform)],
      ['focus', (h) => /blur\(24px\)/.test(h.filter)]
    ]) {
      const p = await open()
      const X = { layout: 'word', text: 'GRATIS', _entrance: e }
      await p.show(X)
      const still = await p.$eval(lines)
      const info = await p.anim(X)
      await p.seek(0)
      const first = await p.$eval(style, '.box .h')
      assert.equal(first.opacity, 0, e)
      assert.ok(check(first), `${e} starts as ${JSON.stringify(first)}`)
      await p.seek(info.intro)
      const last = await p.$eval(style, '.box .h')
      assert.equal(last.opacity, 1, e)
      assert.match(last.transform, /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/, e)
      assert.deepEqual(await p.$eval(lines), still, e)
      assert.equal(
        await p.$eval(() => document.querySelectorAll('.kw').length),
        0,
        `${e} wraps no words`
      )
      await p.page.close()
    }
  })

  test('the line under the headline follows it in; with animations off only overlays move', async () => {
    const p = await open()
    const W = { ...S, _entrance: 'words' }
    await p.show(W)
    const info = await p.anim(W)
    await p.seek(0.5)
    assert.equal(
      (await p.$eval(style, '.box .sub')).opacity,
      0,
      'not before the headline has landed'
    )
    await p.seek(info.intro)
    assert.equal((await p.$eval(style, '.box .sub')).opacity, 1)
    const off = await p.anim(W, { overOnly: true })
    assert.equal(off.intro + 0, 0)
    await p.page.close()
  })
})

describe('render-video.mjs: a filmed slide follows the look', { skip: skipFilm }, () => {
  test("films the slide again when only the look's CSS changed; reuses it when nothing did", (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/style.json': { preset: 'clean', pace: 3, animate: 'auto', entrance: 'words' },
        'v/script.md': [
          '## [HOOK]',
          '> SLIDE {"layout":"statement","text":"Free tools get three times the views.","highlight":"three times"}',
          'Free tools get three times the views.',
          ''
        ].join('\n')
      },
      t
    )
    const film = () => {
      const r = run('render-video.mjs', ['v', '--preview', 's001'], { cwd: dir, timeout: 180000 })
      assert.equal(r.code, 0, r.stderr)
      return readdirSync(join(dir, 'v/video/clips')).filter((f) => /^a-.*\.mp4$/.test(f))
    }
    const first = film()
    assert.equal(first.length, 1, 'the slide is filmed')
    assert.deepEqual(film(), first, 'nothing changed: the clip is reused')
    write(dir, 'v/style.json', {
      preset: 'clean',
      pace: 3,
      animate: 'auto',
      entrance: 'words',
      theme: { css: '.box .h{color:#c0392b}' }
    })
    assert.equal(film().length, 2, 'new CSS: filmed again')
  })
})
