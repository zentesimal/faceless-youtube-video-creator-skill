// 0.16.0 motion, in the real slide page (assets/slide.html in headless Chromium): the stepper and the sidekick
// pins, the grid and versus layouts (the still and the animation), pill captions on the caption page, and the
// renderer's --slides with every new setting on. Skipped when Playwright or a Chromium can't start.
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { captionPage, wordStates, wordTimes } from '../scripts/overlays.mjs'
import { launchBrowser } from '../scripts/style.mjs'
import { SKILL, run, tmpProject } from './helpers.mjs'

let browser = null
let skip = false
try {
  browser = await launchBrowser()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install, then npx playwright install chromium`
}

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

// a fresh page (16:9, or a Short), with show / anim / seek / check as the renderer calls them
async function open(vertical = false) {
  const page = await browser.newPage({
    viewport: vertical ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 },
    deviceScaleFactor: 1
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(pageFile.p).href)
  if (vertical) await page.evaluate(() => document.documentElement.classList.add('vertical'))
  const chrome = { brand: true, name: 'My Channel', progress: 0.4, mascot: 'ghost', lang: 'en' }
  return {
    page,
    errors,
    show: (S) => page.evaluate(([S, C]) => window.show(S, C), [S, chrome]),
    anim: (S, o = {}) => page.evaluate(([S, o]) => window.anim(S, { fps: 30, ...o }), [S, o]),
    seek: (t) => page.evaluate((t) => window.seek(t), t),
    check: () => page.evaluate(() => window.check()),
    $eval: (fn, arg) => page.evaluate(fn, arg)
  }
}
const STEPS = ['HyperFrames', 'GSAP skills', 'Blender MCP', 'Shotcraft']
const CARDS = [
  { title: 'HyperFrames', stat: '★ 84.9K' },
  { title: 'GSAP skills', stat: '★ 18.5K' },
  'Blender MCP',
  'Shotcraft',
  'three.js',
  'Theatre.js',
  'Matter.js',
  'Rapier',
  'tsParticles',
  'Impeccable',
  'FFmpeg',
  'Motion'
]

describe('slide page: the stepper', { skip }, () => {
  test('done chips ticked, the current one marked, the rest numbered', async () => {
    const P = await open()
    await P.show({
      layout: 'statement',
      text: 'Two',
      _pins: [{ id: 's', type: 'steps', items: STEPS, current: 1, _changed: false }]
    })
    const chips = await P.$eval(() =>
      [...document.querySelectorAll('.hud .ov-steps .st')].map((c) => [
        c.className,
        c.querySelector('.n').textContent
      ])
    )
    assert.deepEqual(chips, [
      ['st done', '✓'],
      ['st now', '2'],
      ['st', '3'],
      ['st', '4']
    ])
    assert.deepEqual(await P.check(), [])
    assert.deepEqual(P.errors, [])
    await P.page.close()
  })

  test('too wide for the frame: compact, then only the current chip with "n/N"', async () => {
    const P = await open(true)
    const read = () =>
      P.$eval(() => {
        const e = document.querySelector('.ov-steps')
        const shown = [...e.querySelectorAll('.st')].filter((c) => c.offsetWidth > 0).length
        return { cls: e.className, w: e.offsetWidth, cnt: e.querySelector('.cnt'), shown }
      })
    // far too wide with every label, far narrower compact: the result doesn't hang on the machine's fonts
    const long = Array.from({ length: 6 }, (_, i) => `Long step ${i + 1}`)
    await P.show({
      layout: 'statement',
      text: 'Many',
      _pins: [{ id: 's', type: 'steps', items: long, current: 'long step 3' }]
    })
    const compact = await read()
    assert.equal(compact.cls, 'ov ov-steps compact', 'only the current chip keeps its label')
    assert.equal(compact.shown, 6)
    assert.ok(compact.w <= 860, `${compact.w}px fits the Short's column`)
    assert.deepEqual(await P.check(), [])

    const huge = [
      ...long.slice(0, 5),
      'A step whose name alone is far too long for the column of a Short'
    ]
    await P.show({
      layout: 'statement',
      text: 'Many',
      _pins: [{ id: 's', type: 'steps', items: huge, current: 5 }]
    })
    const mini = await read()
    assert.match(mini.cls, /compact mini/)
    assert.equal(mini.shown, 1, 'only the current chip')
    assert.equal(await P.$eval(() => document.querySelector('.ov-steps .cnt').textContent), '6/6')
    await P.page.close()
  })

  test('stepping on: the new chip bounces at its word, the finished one gets its tick', async () => {
    const P = await open()
    const S = {
      layout: 'statement',
      text: 'Two',
      animate: false,
      _pins: [
        { id: 's', type: 'steps', items: STEPS, current: 2, _changed: true, _from: 1, _at: 1 }
      ]
    }
    await P.show(S)
    const info = await P.anim(S, { overOnly: true })
    assert.ok(info.intro >= 1.4, 'the change plays at its time')
    const scale = () => P.$eval(() => getComputedStyle(document.querySelector('.st.now')).transform)
    await P.seek(0.5)
    assert.match(await scale(), /matrix\(0\.86/, 'waits for its word')
    await P.seek(info.intro)
    assert.match(await scale(), /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/)
    await P.page.close()
  })
})

describe('slide page: the sidekick', { skip }, () => {
  const kick = (o = {}) => ({ id: 'k', type: 'character', who: 'mascot', pose: 'wave', ...o })

  test("sits in a free corner (the bottom right first) and draws the look's mascot", async () => {
    const P = await open()
    await P.show({ layout: 'statement', text: 'Short line.', _pins: [kick()] })
    const r = await P.$eval(() => {
      const e = document.querySelector('.hud .ov-char')
      return e && { cls: e.className, fig: e.querySelector('svg.fig1 .fig').getAttribute('class') }
    })
    assert.equal(r.cls, 'ov ov-char c-bottom-right')
    assert.match(r.fig, /fig-ghost/)
    assert.deepEqual(await P.check(), [])
    await P.page.close()
  })

  test('moves to another corner when its own is taken, and sits out a scene with a cast', async () => {
    const P = await open()
    await P.show({
      layout: 'statement',
      text: 'Pinned',
      _over: [{ type: 'card', title: 'Over here', pos: 'bottom-right', _at: 0 }],
      _pins: [kick({ who: 'robot' })]
    })
    const cls = await P.$eval(() => document.querySelector('.hud .ov-char')?.className)
    assert.ok(cls && !/bottom-right/.test(cls), `moved off the card (${cls})`)
    await P.show({ layout: 'scene', bg: 'desk', cast: ['person:wave'], _pins: [kick()] })
    assert.equal(await P.$eval(() => !!document.querySelector('.ov-char')), false)
    await P.page.close()
  })

  test('a long video with captions: seated above the band; full lists push it to the margin', async () => {
    const P = await open()
    await P.$eval(() => document.documentElement.classList.add('capband'))
    await P.show({
      layout: 'points',
      title: 'Three things',
      points: ['One thing to say', 'Another thing', 'And a third one'],
      _pins: [kick()]
    })
    const r = await P.$eval(() => {
      const e = document.querySelector('.hud .ov-char')
      return e && { cls: e.className, bottom: e.getBoundingClientRect().bottom }
    })
    assert.ok(r, 'seated somewhere')
    assert.ok(r.bottom <= 890, `clear of the captions band (bottom ${r.bottom})`)
    assert.deepEqual(await P.check(), [])
    await P.page.close()
  })

  test('a new pose: the old one shows until its word, then the new one acts', async () => {
    const P = await open()
    const S = {
      layout: 'statement',
      text: 'Wait for it',
      _pins: [kick({ pose: 'shock', _changed: true, _from: 'wave', _at: 1 })]
    }
    await P.show(S)
    const op = () =>
      P.$eval(() =>
        [...document.querySelectorAll('.ov-char svg')].map((s) => [
          s.classList.contains('old') ? 'old' : 'new',
          getComputedStyle(s).opacity
        ])
      )
    assert.deepEqual(
      await op(),
      [
        ['old', '0'],
        ['new', '1']
      ],
      'the still is the new pose'
    )
    const info = await P.anim(S)
    await P.seek(0.5)
    assert.deepEqual(await op(), [
      ['old', '1'],
      ['new', '0']
    ])
    await P.seek(info.intro)
    assert.deepEqual(await op(), [
      ['old', '0'],
      ['new', '1']
    ])
    await P.page.close()
  })

  test('a Short: inside the safe column, clear of the buttons', async () => {
    const P = await open(true)
    await P.show({ layout: 'statement', text: 'Phone', _pins: [kick({ who: 'person' })] })
    const r = await P.$eval(() => document.querySelector('.ov-char').getBoundingClientRect().right)
    assert.ok(r <= 980, `right edge ${r}`)
    assert.deepEqual(await P.check(), [])
    await P.page.close()
  })
})

describe(
  'slide page: scene characters still act (actFig, shared with the sidekick)',
  { skip },
  () => {
    test('a waving ghost swings its arm, a cheering person hops; the idle loop keeps waving', async () => {
      const P = await open()
      const arm = async (t) => {
        await P.seek(t)
        return P.$eval(() =>
          [...document.querySelectorAll('svg.scene .arm')].map((x) => getComputedStyle(x).transform)
        )
      }
      const wave = { layout: 'scene', bg: 'desk', cast: ['ghost:wave'], text: 'Hi' }
      await P.show(wave)
      const info = await P.anim(wave)
      assert.equal(info.loop, 2, 'the idle loop is there')
      assert.notDeepEqual(await arm(0.8), await arm(info.intro), 'the arm swings during the wave')
      const cheer = { layout: 'scene', bg: 'desk', cast: ['person:cheer'] }
      await P.show(cheer)
      await P.anim(cheer)
      await P.seek(0.85)
      assert.match(
        await P.$eval(() => getComputedStyle(document.querySelector('svg.scene .act')).transform),
        /matrix\(1, 0, 0, 1, 0, -\d/
      )
      assert.deepEqual(P.errors, [])
      await P.page.close()
    })
  }
)

describe('slide page: grid', { skip }, () => {
  const S = {
    layout: 'grid',
    title: '20 free repos',
    counter: 'repos',
    cards: CARDS,
    focus: [0, 'gsap skills', 2, 3]
  }

  test('the still: every card, the chosen ones forward, the rest blurred, "k of n"', async () => {
    for (const vertical of [false, true]) {
      const P = await open(vertical)
      await P.show(S)
      const r = await P.$eval(() => ({
        cards: document.querySelectorAll('.gcard').length,
        on: [...document.querySelectorAll('.gcard.on .gt')].map((e) => e.textContent),
        cols: getComputedStyle(document.querySelector('.grid-wrap')).getPropertyValue('--cols'),
        blur: getComputedStyle(document.querySelector('.gcard:not(.on) .gin')).filter,
        c1: getComputedStyle(document.querySelector('.gcount .c1')).opacity,
        c2: document.querySelector('.gcount .c2').textContent,
        rings: document.querySelectorAll('.gcard.on .gring').length
      }))
      assert.equal(r.cards, 12)
      assert.deepEqual(r.on, ['HyperFrames', 'GSAP skills', 'Blender MCP', 'Shotcraft'])
      assert.equal(r.cols.trim(), vertical ? '3' : '5')
      assert.equal(r.blur, 'blur(3px)')
      assert.equal(r.c1, '0')
      assert.equal(r.c2, '4 of 12')
      assert.equal(r.rings, 4)
      assert.deepEqual(await P.check(), [], vertical ? 'Short' : '16:9')
      await P.page.close()
    }
  })

  test('long words shrink every title to fit; a word too long even then breaks', async () => {
    const P = await open(true)
    await P.show({ layout: 'grid', cards: ['Supercalifragilistic', 'b', 'c', 'd', 'e', 'f'] })
    const fits = await P.$eval(() =>
      [...document.querySelectorAll('.gt')].every((t) => t.scrollWidth <= t.clientWidth + 1)
    )
    assert.ok(fits)
    await P.page.close()
  })

  test('the wall fills while the counter counts, then the focus pull lands on its time', async () => {
    const P = await open()
    const A = { ...S, _focusAt: 3 }
    await P.show(A)
    const info = await P.anim(A)
    assert.ok(info.intro >= 3.5, 'the pull at 3 s is part of the clip')
    assert.ok(info.entrance < 2, 'the entrance alone stays short (a short slide speeds only it up)')
    const look = () =>
      P.$eval(() => ({
        first: getComputedStyle(document.querySelector('.gcard')).opacity,
        blur: getComputedStyle(document.querySelector('.gcard:not(.on) .gin')).filter,
        count: document.querySelector('.gcount .c1 b').textContent
      }))
    await P.seek(0)
    const start = await look()
    assert.equal(start.first, '0', 'cards pop in')
    assert.equal(start.count, '0')
    await P.seek(2.5)
    const filled = await look()
    assert.equal(filled.first, '1')
    assert.equal(filled.count, '12')
    assert.equal(filled.blur, 'blur(0px)', 'no focus before its word')
    await P.seek(info.intro)
    assert.equal((await look()).blur, 'blur(3px)')
    await P.page.close()
  })
})

describe('slide page: versus', { skip }, () => {
  const S = {
    layout: 'versus',
    title: 'Same ball, two easings',
    a: { label: 'No skill', demo: 'ball', ease: 'linear' },
    b: { label: 'With skill', demo: 'ball', ease: 'bounce' },
    win: 'b'
  }

  test('the still: balls at the end, the winner lit with its tick, the loser dimmed', async () => {
    for (const vertical of [false, true]) {
      const P = await open(vertical)
      await P.show(S)
      const r = await P.$eval(() => ({
        dist: [...document.querySelectorAll('.vs-ball')].map((b) => Number(b.dataset.dist)),
        win: document.querySelector('.vs-side.b .vs-in').className,
        lose: getComputedStyle(document.querySelector('.vs-side.a .vs-in')).opacity,
        badge: !!document.querySelector('.vs-side.b .vs-badge')
      }))
      assert.ok(
        r.dist.every((d) => d > 100),
        JSON.stringify(r.dist)
      )
      assert.equal(r.win, 'vs-in win')
      assert.equal(r.lose, '0.55')
      assert.ok(r.badge)
      assert.deepEqual(await P.check(), [], vertical ? 'Short' : '16:9')
      await P.page.close()
    }
  })

  test('both balls start at the left; the linear one is halfway at half time, the winner lights up last', async () => {
    const P = await open()
    await P.show(S)
    const info = await P.anim(S)
    const x = () =>
      P.$eval(() =>
        [...document.querySelectorAll('.vs-ball')].map((b) => {
          const m = getComputedStyle(b).transform
          return m === 'none' ? 0 : Number(m.split(',')[4])
        })
      )
    await P.seek(0)
    assert.deepEqual(await x(), [0, 0])
    const dist = await P.$eval(() => Number(document.querySelector('.vs-ball').dataset.dist))
    await P.seek((760 + 600) / 1000)
    const [lin] = await x()
    assert.ok(Math.abs(lin - dist / 2) < 3, `linear at half time: ${lin} of ${dist}`)
    const opacity = () =>
      P.$eval(() => getComputedStyle(document.querySelector('.vs-side.a .vs-in')).opacity)
    assert.equal(await opacity(), '1', 'not dimmed yet')
    await P.seek(info.intro)
    assert.equal(await opacity(), '0.55')
    const end = await x()
    assert.ok(
      end.every((v) => Math.abs(v - dist) < 1),
      JSON.stringify(end)
    )
    await P.page.close()
  })

  test('values count up and a bar fills to its value', async () => {
    const P = await open()
    const B = {
      layout: 'versus',
      a: { label: 'By hand', value: '3h', text: 'modelling a scene' },
      b: { label: 'With the MCP', demo: 'bar', value: 90, suffix: '%' }
    }
    await P.show(B)
    assert.equal(
      await P.$eval(() => document.querySelector('.vs-side.b .vs-bar i').style.width),
      '90%'
    )
    await P.anim(B)
    await P.seek(0)
    assert.equal(await P.$eval(() => document.querySelector('.vs-side.b .vv').textContent), '0%')
    await P.page.close()
  })
})

describe('caption page: pill', { skip }, () => {
  test('the spoken word sits in an accent pill, larger while it pops; the words to come are hidden', async () => {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
    await page.setContent(
      captionPage({
        width: 1080,
        height: 1920,
        box: 'left:90px;right:120px;top:1270px;height:170px',
        size: 76,
        stroke: 16,
        family: 'sans-serif',
        ink: 'rgb(17, 17, 17)',
        accent: 'rgb(255, 136, 0)',
        mode: 'pill'
      })
    )
    const states = wordStates(wordTimes('You need **four** of them.', 2), 'pill')
    const pop = states.find((s) => /now pop/.test(s.html))
    const read = (html) =>
      page.evaluate((html) => {
        const c = document.getElementById('c')
        c.innerHTML = html
        const now = c.querySelector('.now')
        const later = c.querySelector('.later')
        return {
          bg: getComputedStyle(now).backgroundColor,
          tf: getComputedStyle(now).transform,
          later: later ? getComputedStyle(later).visibility : null
        }
      }, html)
    const p = await read(pop.html)
    assert.equal(p.bg, 'rgb(255, 136, 0)')
    assert.match(p.tf, /^matrix\(1\.16/)
    assert.equal(p.later, 'hidden')
    const settled = await read(states[states.indexOf(pop) + 1].html)
    assert.equal(settled.tf, 'none')
    await page.close()
  })
})

describe('render-video.mjs --slides with every new setting on', { skip }, () => {
  let dir
  before(() => {
    dir = tmpProject({
      'faceless-youtube.config.json': {},
      'videos/long/style.json': {
        steps: 'auto',
        sidekick: 'on',
        captions: 'pill',
        preset: 'clean',
        pace: 3
      },
      'videos/long/script.md': [
        '## [HOOK]',
        `> SLIDE ${JSON.stringify({ layout: 'grid', title: '20 free repos', counter: 'repos', cards: CARDS, focus: [0, 1, 2, 3], focusAt: 'four' })}`,
        'Twenty free repos, and you need four of them.',
        '## [IDEA 1] HyperFrames',
        '> SLIDE {"layout":"statement","text":"Write **HTML**, render video.","react":"cheer"}',
        'Write HTML and render a video.',
        '## [IDEA 2] GSAP skills',
        `> SLIDE ${JSON.stringify({ layout: 'versus', a: { label: 'No skill', demo: 'ball', ease: 'linear' }, b: { label: 'With GSAP skills', demo: 'ball', ease: 'bounce' }, win: 'b', focusAt: 'bounce', react: { pose: 'shock', at: 'bounce' } })}`,
        'Without the skill it slides; with it, it has bounce.',
        '## [OUTRO]',
        '> SLIDE {"layout":"statement","text":"Follow for more."}',
        'Follow for more.',
        ''
      ].join('\n'),
      'videos/short/style.json': {
        format: 'short',
        sidekick: 'robot',
        captions: 'pill',
        preset: 'clean'
      },
      'videos/short/script.md': [
        '## [HOOK]',
        `> SLIDE ${JSON.stringify({ layout: 'grid', counter: 'repos', cards: CARDS.slice(0, 9), focus: [0, 1, 2, 3] })}`,
        'Twenty free repos, you need four.',
        '## [PAYOFF]',
        `> SLIDE ${JSON.stringify({ layout: 'statement', text: 'HyperFrames', pin: { id: 'st', type: 'steps', items: STEPS, current: 0 } })}`,
        'One: HyperFrames.',
        `> SLIDE ${JSON.stringify({ layout: 'versus', a: { label: 'No skill', demo: 'ball' }, b: { label: 'GSAP skill', demo: 'ball', ease: 'back' }, win: 'b', react: 'shock', pin: { id: 'st', current: 1 } })}`,
        'Two: the GSAP skill.',
        '## [LOOP]',
        '> SLIDE {"layout":"statement","text":"Which one first?","unpin":"st"}',
        'Which one would you try first?',
        ''
      ].join('\n')
    })
  })
  after(() => rmSync(dir, { recursive: true, force: true }))

  test('a long video: the stepper replaces the idea label; every slide renders', () => {
    const r = run('render-video.mjs', ['videos/long', '--slides'], { cwd: dir, timeout: 180000 })
    assert.equal(r.code, 0, r.stderr)
    for (const f of ['s001', 's002', 's003', 's004', 's005', 's006'])
      assert.ok(existsSync(join(dir, 'videos/long/video/slides', f + '.png')), f)
  })

  test('a Short: grid, a hand-pinned stepper, versus and the robot render', () => {
    const r = run('render-video.mjs', ['videos/short', '--slides'], { cwd: dir, timeout: 180000 })
    assert.equal(r.code, 0, r.stderr)
    assert.ok(existsSync(join(dir, 'videos/short/video/sheet.png')))
  })

  test('a focusAt word that is not spoken stops the render (exit 2)', (t) => {
    const bad = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/script.md': [
          '## [HOOK]',
          `> SLIDE ${JSON.stringify({ layout: 'grid', cards: CARDS.slice(0, 6), focus: [1], focusAt: 'banana' })}`,
          'Six repos, one matters.',
          ''
        ].join('\n')
      },
      t
    )
    const r = run('render-video.mjs', ['v', '--slides'], { cwd: bad, timeout: 120000 })
    assert.equal(r.code, 2)
    assert.match(r.stderr, /focusAt at "banana": not a word/)
  })
})
