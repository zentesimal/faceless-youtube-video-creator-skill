// 0.16.0 motion: the stepper (`steps`), the sidekick (`character` pins), the `grid` and `versus` layouts and pill
// captions. The pure parts of scripts/overlays.mjs, plus the settings and checks as the CLIs run them.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import vm from 'node:vm'
import {
  CAPTION_STYLES,
  CHARACTERS,
  HOLD_POSES,
  PER_VIDEO_KEYS,
  PILL_POP,
  POSES,
  SIDEKICK_ID,
  STEPS_ID,
  TONE_POSE,
  addSidekick,
  addSteps,
  captionPage,
  captionStyle,
  chunkWords,
  cueProblems,
  gridFocus,
  itemProblems,
  resolvePins,
  sidekickOf,
  stepIndex,
  stepsMode,
  wordStates,
  wordTimes
} from '../scripts/overlays.mjs'
import { loadStyle } from '../scripts/style.mjs'
import { SKILL, readJson, run, tmpProject } from './helpers.mjs'

const STEPS = { type: 'steps', items: ['HyperFrames', 'GSAP', 'Blender', 'Shotcraft'] }
const sec = (tag, title) => ({ tag, title })

describe('settings: each its own choice, off by default', () => {
  test('pill is a caption style, in a long video and a Short', () => {
    assert.ok(CAPTION_STYLES.includes('pill'))
    assert.equal(captionStyle('pill', false), 'pill')
    assert.equal(captionStyle('pill', true), 'pill')
    assert.equal(captionStyle('karaoke', true), 'karaoke', 'karaoke unchanged')
    assert.equal(captionStyle(undefined, false), null, 'still none in a long video by default')
  })

  test('steps: off unless "auto" (true and "on" mean auto)', () => {
    for (const v of [undefined, null, 'off', false, 'nope']) assert.equal(stepsMode(v), 'off')
    for (const v of ['auto', true, 'on']) assert.equal(stepsMode(v), 'auto')
  })

  test("sidekick: off by default; on = the look's mascot (a ghost if it isn't a drawn character)", () => {
    for (const v of [undefined, 'off', false, 'dragon']) assert.equal(sidekickOf(v, 'robot'), null)
    assert.equal(sidekickOf('on', 'robot'), 'robot')
    assert.equal(sidekickOf(true, 'person'), 'person')
    assert.equal(sidekickOf('on', 'mascot.png'), 'ghost')
    assert.equal(sidekickOf('robot', 'ghost'), 'robot')
  })

  test('a look never turns the stepper or the sidekick on', () => {
    assert.ok(PER_VIDEO_KEYS.includes('steps'))
    assert.ok(PER_VIDEO_KEYS.includes('sidekick'))
    const styles = join(SKILL, 'styles')
    for (const d of readdirSync(styles, { withFileTypes: true }).filter((x) => x.isDirectory())) {
      const st = JSON.parse(readFileSync(join(styles, d.name, 'style.json'), 'utf8'))
      for (const k of ['steps', 'sidekick']) assert.equal(st[k], undefined, `${d.name} sets ${k}`)
    }
  })

  test("a video's own style.json keeps them (with a preset)", (t) => {
    const dir = tmpProject(
      { 'v/style.json': { preset: 'kinetic-type', steps: 'auto', sidekick: 'robot' } },
      t
    )
    const s = loadStyle(join(dir, 'v'))
    assert.equal(s.steps, 'auto')
    assert.equal(s.sidekick, 'robot')
  })

  test('the characters and poses match the scene library', () => {
    const ctx = { window: {} }
    vm.runInNewContext(readFileSync(join(SKILL, 'assets', 'scenes.js'), 'utf8'), ctx)
    assert.deepEqual([...ctx.window.SCENE.characters], CHARACTERS)
    assert.deepEqual([...ctx.window.SCENE.poses], POSES)
    for (const p of [...Object.values(TONE_POSE), ...HOLD_POSES]) assert.ok(POSES.includes(p), p)
  })

  test('scenes.js draws one character on its own, with the groups the page animates', () => {
    const ctx = { window: {} }
    vm.runInNewContext(readFileSync(join(SKILL, 'assets', 'scenes.js'), 'utf8'), ctx)
    for (const who of CHARACTERS) {
      const f = ctx.window.figure(who, 'shock')
      assert.equal(f.who, who)
      assert.equal(f.pose, 'shock')
      assert.match(f.svg, /^<svg class="fig1" viewBox="0 0 \d+ \d+"/)
      for (const cls of ['fig', 'pop', 'act', 'bob', 'arm', 'eyes', 'shadow'])
        assert.match(f.svg, new RegExp(`class="[^"]*\\b${cls}\\b`), `${who}: .${cls}`)
      assert.match(f.svg, /data-act="jump"/)
    }
    const fallback = ctx.window.figure('dragon', 'dance')
    assert.deepEqual([fallback.who, fallback.pose], ['ghost', 'neutral'])
  })
})

describe('steps and character items', () => {
  test('a stepper needs 2–8 labels; current and done must point at them', () => {
    assert.deepEqual(itemProblems({ ...STEPS, current: 1 }, 'pin'), [])
    assert.deepEqual(itemProblems({ ...STEPS, current: 'gsap', done: 1 }, 'pin'), [])
    assert.match(itemProblems({ type: 'steps', items: ['one'] }, 'pin')[0], /2–8 short labels/)
    assert.match(itemProblems({ type: 'steps', items: [] }, 'pin')[0], /2–8/)
    assert.match(
      itemProblems({ type: 'steps', items: Array(9).fill('x') }, 'pin')[0],
      /2–8/,
      'nine is too many'
    )
    assert.match(itemProblems({ ...STEPS, current: 4 }, 'pin')[0], /current is an item/)
    assert.match(itemProblems({ ...STEPS, current: 'Rapier' }, 'pin')[0], /current/)
    assert.match(itemProblems({ ...STEPS, done: 5 }, 'pin')[0], /done is how many/)
    assert.equal(itemProblems({ ...STEPS, text: undefined }, 'pin').length, 0, 'no text needed')
  })

  test('stepIndex: an index from 0 or a label (case and accents ignored)', () => {
    assert.equal(stepIndex(STEPS.items, 2), 2)
    assert.equal(stepIndex(STEPS.items, 'BLENDER'), 2)
    assert.equal(stepIndex(['Diseño', 'Código'], 'diseno'), 0)
    assert.equal(stepIndex(STEPS.items, 7), -1)
    assert.equal(stepIndex(STEPS.items, 'nope'), -1)
  })

  test('a character is mascot or a drawn character, in a pose', () => {
    assert.deepEqual(itemProblems({ type: 'character' }, 'pin'), [])
    assert.deepEqual(itemProblems({ type: 'character', who: 'mascot', pose: 'cheer' }, 'pin'), [])
    assert.match(itemProblems({ type: 'character', who: 'cat' }, 'pin')[0], /who is mascot/)
    assert.match(itemProblems({ type: 'character', pose: 'dance' }, 'pin')[0], /pose is one of/)
  })

  test('pins: a stepper remembers its last step, a character its last pose; a character sits in a corner', () => {
    const { pins, problems } = resolvePins([
      {
        pin: [
          { id: 's', ...STEPS, current: 0 },
          { id: 'k', type: 'character', pose: 'wave' }
        ]
      },
      { pin: [{ id: 's', current: 1 }] },
      { pin: [{ id: 'k', pose: 'shock', at: 'wow' }] },
      { unpin: true }
    ])
    assert.deepEqual(problems, [])
    const step = pins[1].find((p) => p.id === 's')
    assert.deepEqual([step._changed, step._enter, step._from, step.current], [true, false, 0, 1])
    const kick = pins[2].find((p) => p.id === 'k')
    assert.deepEqual([kick._from, kick.pose, kick.at], ['wave', 'shock', 'wow'])
    assert.equal(pins[2].find((p) => p.id === 's')._changed, false, 'unchanged pins stay still')
    assert.deepEqual(pins[3], [])

    const corner = resolvePins([{ pin: { id: 'k', type: 'character', pos: 'top-left' } }])
    assert.deepEqual(corner.problems, [])
    const top = resolvePins([{ pin: { id: 'k', type: 'character', pos: 'top' } }])
    assert.match(top.problems[0].msg, /a character's pos is bottom-right/)
    const chip = resolvePins([{ pin: { id: 'c', type: 'chip', text: 'x', pos: 'top-left' } }])
    assert.match(chip.problems[0].msg, /pos is top or bottom/, 'other pins keep top/bottom')
  })
})

describe('grid and versus cues', () => {
  const cards = ['HyperFrames', 'GSAP', 'Blender', 'Shotcraft', 'three.js', 'Rapier']
  test('a grid holds 4–24 cards and pulls some, not all, into focus', () => {
    assert.deepEqual(cueProblems({ layout: 'grid', cards, focus: [0, 'gsap'] }), [])
    assert.deepEqual(
      cueProblems({ layout: 'grid', cards: cards.map((title) => ({ title, stat: '★ 1K' })) }),
      []
    )
    assert.match(cueProblems({ layout: 'grid', cards: cards.slice(0, 3) })[0], /4–24 cards/)
    assert.match(cueProblems({ layout: 'grid', cards: Array(25).fill('x') })[0], /4–24/)
    assert.match(cueProblems({ layout: 'grid', cards, focus: ['Rust'] })[0], /focus lists cards/)
    assert.match(cueProblems({ layout: 'grid', cards, focus: [9] })[0], /focus lists cards/)
    assert.match(
      cueProblems({ layout: 'grid', cards: cards.slice(0, 4), focus: [0, 1, 2, 3] })[0],
      /some of the cards, not all/
    )
    assert.match(
      cueProblems({ layout: 'grid', cards: [...cards, { stat: '1' }] })[0],
      /needs a title/
    )
    assert.deepEqual(gridFocus({ cards, focus: ['three.JS', 1] }), [4, 1])
  })

  test('versus needs both sides; demos, easings and the winner are checked', () => {
    const a = { label: 'No skill', demo: 'ball', ease: 'linear' }
    const b = { label: 'With skill', demo: 'bar', value: 80 }
    assert.deepEqual(cueProblems({ layout: 'versus', a, b, win: 'b' }), [])
    assert.match(cueProblems({ layout: 'versus', a })[0], /needs b/)
    assert.match(cueProblems({ layout: 'versus', a: { demo: 'ball' }, b })[0], /a needs a label/)
    assert.match(
      cueProblems({ layout: 'versus', a: { ...a, demo: 'spin' }, b })[0],
      /demo is one of/
    )
    assert.match(
      cueProblems({ layout: 'versus', a: { ...a, ease: 'elastic' }, b })[0],
      /ease is one of/
    )
    assert.match(
      cueProblems({ layout: 'versus', a, b: { ...b, value: '80%' } })[0],
      /numeric value/
    )
    assert.match(cueProblems({ layout: 'versus', a, b, win: 'c' })[0], /win is a or b/)
  })

  test('react is a pose (or {pose, at}); focusAt is a word or seconds', () => {
    assert.deepEqual(cueProblems({ react: 'shock' }), [])
    assert.deepEqual(cueProblems({ react: { pose: 'cheer', at: 'won' }, focusAt: 2.5 }), [])
    assert.match(cueProblems({ react: 'dance' })[0], /react is the sidekick's pose/)
    assert.match(cueProblems({ react: { pose: 'cheer', at: {} } })[0], /react.at/)
    assert.match(cueProblems({ focusAt: [1] })[0], /focusAt is a word/)
  })
})

describe('addSteps: one chip per idea in a long video', () => {
  const build = (ideas) => {
    const hook = sec('HOOK')
    const mid = sec('MID HOOK')
    const summary = sec('SUMMARY')
    const I = ideas.map((t, k) => sec('IDEA', t || `Idea ${k + 1}`))
    const slides = [{ sec: hook }]
    I.forEach((s, k) => {
      slides.push({ sec: s, auto: true, layout: 'chapter' }, { sec: s }, { sec: s })
      if (k === 0) slides.push({ sec: mid })
    })
    slides.push({ sec: summary }, { sec: summary, layout: 'end' })
    return slides
  }

  test('pins at the first slide of each idea, keeps through the mid hook, unpins after the last idea', () => {
    const slides = build(['Say the result', 'Show an example', 'Check the answer'])
    const r = addSteps(slides)
    assert.deepEqual(r.items, ['Say the result', 'Show an example', 'Check the answer'])
    assert.equal(slides[0].pin, undefined, 'nothing on the hook')
    assert.equal(slides[1].pin, undefined, 'chapter cards are left alone')
    assert.deepEqual(slides[2].pin, [{ id: STEPS_ID, type: 'steps', items: r.items, current: 0 }])
    assert.equal(slides[3].pin, undefined, "the idea's second slide adds nothing")
    const resolved = resolvePins(slides, (s) => s.auto || s.layout === 'end')
    assert.deepEqual(resolved.problems, [])
    const midPins = resolved.pins[4]
    assert.equal(midPins[0].current, 0, 'the mid hook still shows the stepper')
    assert.deepEqual(slides[6].pin, [{ id: STEPS_ID, current: 1 }])
    assert.deepEqual(slides[9].pin, [{ id: STEPS_ID, current: 2 }])
    assert.deepEqual(slides[11].unpin, [STEPS_ID], 'gone from the summary')
    assert.deepEqual(resolved.pins[11], [])
  })

  test("keeps a slide's own pins and unpins; long titles are shortened", () => {
    const slides = build(['A very long idea title that runs on and on', 'Two'])
    slides[2].pin = { id: 'mine', type: 'chip', text: 'x' }
    slides[8].unpin = 'mine'
    const r = addSteps(slides)
    assert.ok(r.items[0].length <= 26 && r.items[0].endsWith('…'), r.items[0])
    assert.equal(slides[2].pin.length, 2)
    assert.deepEqual(slides[8].unpin, ['mine', STEPS_ID])
  })

  test('fewer than 2 or more than 8 ideas: nothing added, and why', () => {
    const one = build(['Only'])
    assert.match(addSteps(one).skip, /2 or more ideas \(has 1\)/)
    assert.ok(one.every((s) => s.pin == null))
    const many = build(Array(9).fill(''))
    assert.match(addSteps(many).skip, /9 ideas are too many/)
  })
})

describe('addSidekick: a character that reacts', () => {
  const noPins = (s) => ['chapter', 'end'].includes(s.layout)

  test('comes in waving, reacts to `react` (with its word) and to tones, then settles', () => {
    const slides = [
      { layout: 'chapter' },
      {},
      { react: { pose: 'shock', at: 'wait' } },
      {},
      { tones: { 1: 'warm', 0: 'surprise' } },
      { react: 'think' },
      {},
      { tones: { 0: 'suspense' } },
      { layout: 'end' }
    ]
    const changes = addSidekick(slides, 'robot', noPins)
    assert.equal(slides[0].pin, undefined, 'not on a chapter card')
    assert.deepEqual(slides[1].pin, [
      {
        id: SIDEKICK_ID,
        type: 'character',
        who: 'robot',
        pose: 'wave',
        pos: 'bottom-right',
        at: undefined
      }
    ])
    assert.deepEqual(slides[2].pin, [{ id: SIDEKICK_ID, pose: 'shock', at: 'wait' }])
    assert.deepEqual(slides[3].pin, [{ id: SIDEKICK_ID, pose: 'neutral', at: undefined }])
    assert.equal(slides[4].pin[0].pose, 'shock', "the slide's first toned line decides")
    assert.equal(slides[5].pin[0].pose, 'think')
    assert.equal(slides[6].pin, undefined, 'a calm pose holds')
    assert.equal(slides[7].pin, undefined, 'suspense is think too: no change')
    assert.equal(slides[8].pin, undefined)
    assert.equal(changes, 4)
    assert.deepEqual(resolvePins(slides, noPins).problems, [])
  })

  test('a first slide with a reaction comes in with it', () => {
    const slides = [{ react: 'cheer' }]
    addSidekick(slides, 'ghost')
    assert.equal(slides[0].pin[0].pose, 'cheer')
  })
})

describe('caption word states', () => {
  const ws = wordTimes('So I give it a **folder**, and it works.', 3)
  test('chunks: up to 3 words, ending at punctuation', () => {
    const ch = chunkWords(ws).map((c) => c.map((w) => w.word).join(' '))
    assert.deepEqual(ch, ['So I give', 'it a folder,', 'and it works.'])
  })

  test('karaoke: one state per word, the rest of the chunk hidden, emphasis marked', () => {
    const st = wordStates(ws, 'karaoke')
    assert.equal(st.length, ws.length)
    assert.equal(
      st[0].html,
      '<span class="now">So</span> <span class="later">I</span> <span class="later">give</span>'
    )
    assert.match(st[5].html, /<span class="now em">folder,<\/span>/)
    for (let i = 1; i < st.length; i++) assert.ok(st[i].at >= st[i - 1].end - 1e-9, 'in order')
    assert.ok(!st.some((s) => /\bpop\b/.test(s.html)), 'no pop in karaoke')
  })

  test('pill: each long-enough word pops for its first frames, then settles', () => {
    const st = wordStates(ws, 'pill')
    const pops = st.filter((s) => /class="now pop/.test(s.html))
    assert.ok(pops.length > 0)
    for (const p of pops) {
      assert.ok(Math.abs(p.end - p.at - PILL_POP) < 1e-9)
      const next = st[st.indexOf(p) + 1]
      assert.equal(next.at, p.end, 'the settled state follows at once')
      assert.equal(next.html, p.html.replace('now pop', 'now'))
    }
    const quick = wordStates(wordTimes('a b c', 0.2), 'pill')
    assert.ok(!quick.some((s) => /pop/.test(s.html)), 'too short to pop: no pop state')
    assert.equal(quick.length, 3)
  })

  test('the caption page marks pill mode', () => {
    const o = {
      width: 10,
      height: 10,
      box: '',
      size: 10,
      stroke: 1,
      family: 'x',
      ink: '#111',
      accent: '#f80'
    }
    assert.match(captionPage({ ...o, mode: 'pill' }), /<div id="c" class="pill">/)
    assert.match(captionPage({ ...o, mode: 'karaoke' }), /<div id="c" class="">/)
  })
})

// ---------- the CLIs ----------
const CONFIG = 'faceless-youtube.config.json'
describe('setup.mjs: steps and sidekick', () => {
  test('both off by default and shown in the summary', (t) => {
    const r = run('setup.mjs', ['propose', '--json'], { cwd: tmpProject({}, t) })
    assert.equal(r.code, 0, r.stderr)
    const { settings, source } = r.json()
    assert.deepEqual([settings.steps, settings.sidekick], ['off', 'off'])
    assert.deepEqual([source.steps, source.sidekick], ['default', 'default'])
    const text = run('setup.mjs', ['propose'], { cwd: tmpProject({}, t) }).stdout
    assert.match(text, /progress stepper\s+off/)
    assert.match(text, /sidekick\s+off/)
  })

  test('--set turns them on (true = auto / on) and write saves them, with pill captions', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    const w = run(
      'setup.mjs',
      [
        'write',
        'videos/a',
        '--set',
        'steps=true',
        '--set',
        'sidekick=robot',
        '--set',
        'captions=pill'
      ],
      { cwd: dir }
    )
    assert.equal(w.code, 0, w.stderr)
    const st = readJson(dir, 'videos/a/style.json')
    assert.deepEqual([st.steps, st.sidekick, st.captions], ['auto', 'robot', 'pill'])
    const on = run('setup.mjs', ['propose', '--set', 'sidekick=true', '--json'], { cwd: dir })
    assert.equal(on.json().settings.sidekick, 'on')
  })

  test('anything else stops with exit 2', (t) => {
    const dir = tmpProject({}, t)
    const bad = run('setup.mjs', ['propose', '--set', 'steps=always'], { cwd: dir })
    assert.equal(bad.code, 2)
    assert.match(bad.stderr, /steps must be off or auto/)
    const who = run('setup.mjs', ['propose', '--set', 'sidekick=cat'], { cwd: dir })
    assert.equal(who.code, 2)
    assert.match(who.stderr, /sidekick must be off, on, ghost, person, robot/)
  })
})

describe('script-stats.mjs: the new cues', () => {
  const STYLE = {
    level: 2,
    language: 'en',
    minutes: 1,
    preset: 'clean',
    pace: 4,
    voice: 'af_heart',
    illustrations: false,
    expressive: 0,
    format: 'short'
  }
  const check = (t, lines) => {
    const dir = tmpProject(
      {
        [CONFIG]: {},
        'v/style.json': STYLE,
        'v/script.md': [
          '## [HOOK]',
          ...lines,
          '## [PAYOFF]',
          '> SLIDE {"layout":"statement","text":"Two"}',
          'The payoff line is here.',
          '## [LOOP]',
          '> SLIDE {"layout":"statement","text":"Three"}',
          'And back to the start.',
          ''
        ].join('\n')
      },
      t
    )
    return run('script-stats.mjs', ['v/script.md', '--min', '0', '--max', '10'], { cwd: dir })
  }

  test('a bad grid, a focusAt or react word not in the voiceover: PROBLEMs (exit 2)', (t) => {
    const r = check(t, [
      '> SLIDE {"layout":"grid","cards":["a","b","c"],"focusAt":"seven","react":{"pose":"shock","at":"banana"}}',
      'Twenty repos and you need four.'
    ])
    assert.equal(r.code, 2)
    assert.match(r.stderr, /a grid holds 4–24 cards/)
    assert.match(r.stderr, /focusAt at "seven": not a word/)
    assert.match(r.stderr, /react at "banana": not a word/)
  })

  test('a good grid, versus and stepper pass', (t) => {
    const r = check(t, [
      '> SLIDE {"layout":"grid","cards":["a","b","c","d","e"],"focus":["b","d"],"focusAt":"four","pin":{"id":"st","type":"steps","items":["a","b"],"current":0}}',
      'Twenty repos and you need four.',
      '> SLIDE {"layout":"versus","a":{"label":"x","demo":"ball"},"b":{"label":"y","demo":"ball","ease":"bounce"},"win":"b","react":"cheer","pin":{"id":"st","current":1}}',
      'The same ball with bounce.'
    ])
    assert.doesNotMatch(r.stderr, /PROBLEM/, r.stderr)
  })
})
