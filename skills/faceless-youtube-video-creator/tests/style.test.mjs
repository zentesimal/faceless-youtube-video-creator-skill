import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, test } from 'node:test'
import {
  DEFAULTS,
  contrast,
  findConfig,
  imagePrompt,
  listPresets,
  loadConfig,
  loadStyle,
  scriptMoves,
  themeWarnings
} from '../scripts/style.mjs'
import { tmpProject } from './helpers.mjs'

// a project config the user's own folders can't shadow: every lookup starts inside a temp project
const home = tmpProject()
process.chdir(home)
after(() => {
  process.chdir(tmpdir())
  rmSync(home, { recursive: true, force: true })
})

describe('style.mjs scriptMoves', () => {
  test('defaults when neither the config nor the video says anything', () => {
    assert.deepEqual(scriptMoves({}), {
      hooks: DEFAULTS.script.hooks,
      summary: 'checklist',
      problems: []
    })
  })

  test("the video's style.json beats the config, which beats the defaults", () => {
    const m = scriptMoves(
      { script: { hooks: ['expert'], summary: 'questions' } },
      { script: { summary: 'auto' } }
    )
    assert.deepEqual(m.hooks, ['expert'])
    assert.equal(m.summary, 'auto')
  })

  test('a single hook may be a string', () => {
    assert.deepEqual(scriptMoves({ script: { hooks: 'old-way' } }).hooks, ['old-way'])
  })

  test('warns on an unknown opening and keeps the known ones', () => {
    const m = scriptMoves({ script: { hooks: ['claim', 'nope'] } })
    assert.deepEqual(m.hooks, ['claim'])
    assert.deepEqual(m.problems, [
      'script.hooks: unknown opening "nope" (use result, failure, claim, expert, old-way)'
    ])
    assert.deepEqual(scriptMoves({ script: { hooks: ['nope'] } }).hooks, DEFAULTS.script.hooks)
  })

  test('warns on an unknown summary form and falls back to checklist', () => {
    const m = scriptMoves({ script: { summary: 'poem' } })
    assert.equal(m.summary, 'checklist')
    assert.deepEqual(m.problems, [
      'script.summary: unknown form "poem" (use checklist, questions, auto)'
    ])
  })
})

describe('style.mjs theme', () => {
  test('contrast is the WCAG ratio', () => {
    assert.ok(Math.abs(contrast('#000', '#fff') - 21) < 1e-9)
    assert.equal(contrast('#2457d6', '#2457d6'), 1)
    assert.equal(contrast('#fff', '#000'), contrast('#000', '#fff'))
  })

  test('the default colours pass; low contrast and bad hex warn', () => {
    const theme = { ...DEFAULTS.look.colors }
    assert.deepEqual(themeWarnings({ theme }), [])
    const grey = themeWarnings({ theme: { ...theme, second: '#dddddd' } })
    assert.equal(grey.length, 1)
    assert.match(grey[0], /ground #f4f4f6 vs second #dddddd .*hard to read/)
    assert.deepEqual(themeWarnings({ theme: { ...theme, accent: 'orange' } }), [
      'theme.accent must be a #hex colour'
    ])
  })
})

describe('style.mjs config and look', () => {
  test('findConfig and loadConfig walk up from a video folder', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': { identity: { name: 'Test Channel' }, video: { pace: 5 } },
        'videos/a/script.md': ''
      },
      t
    )
    const W = join(dir, 'videos', 'a')
    assert.equal(findConfig(W), join(dir, 'faceless-youtube.config.json'))
    const c = loadConfig(W)
    assert.equal(c.project, dir)
    assert.equal(c.identity.name, 'Test Channel')
    assert.equal(c.identity.language, 'en', 'defaults fill what the config leaves out')
    assert.equal(c.video.pace, 5)
    assert.equal(c.workspace, join(dir, 'videos'))
  })

  test('no config: defaults, rooted in the cwd', (t) => {
    const dir = tmpProject({}, t)
    assert.equal(findConfig(dir), null)
    const c = loadConfig(dir)
    assert.equal(c.file, null)
    assert.equal(c.video.minutes, DEFAULTS.video.minutes)
  })

  test('an invalid config says so', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': '{ nope' }, t)
    assert.throws(() => loadConfig(dir), /faceless-youtube.config.json is not valid JSON/)
  })

  test('loadStyle layers the preset, the config and the video', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': { look: { colors: { main: '#123456' } } },
        'videos/a/style.json': { preset: 'clean', pace: 2, theme: { accent: '#ff0000' } }
      },
      t
    )
    const s = loadStyle(join(dir, 'videos', 'a'))
    assert.equal(s.preset, 'clean')
    assert.equal(s.pace, 2)
    assert.equal(s.brand, true)
    assert.equal(s.theme.main, '#123456')
    assert.equal(s.theme.accent, '#ff0000')
    assert.deepEqual(s.script.problems, [])
  })

  test('loadStyle names the presets when one is unknown', (t) => {
    const dir = tmpProject({ 'videos/a/style.json': { preset: 'nope' } }, t)
    assert.throws(() => loadStyle(join(dir, 'videos', 'a')), /style preset "nope" not found.*clean/)
  })

  test('the shipped presets are listed', () => {
    assert.ok(listPresets().includes('clean'))
  })
})

describe('style.mjs imagePrompt', () => {
  const style = { theme: { ...DEFAULTS.look.colors }, brand: true, mascot: 'ghost' }

  test('house style, the scene, the framing and the no-text rule', () => {
    const p = imagePrompt('a cat reading a map', style)
    assert.match(p, /Scene: a cat reading a map/)
    assert.match(p, /Wide 16:9 composition/)
    assert.match(p, /No text, letters, numbers/)
    assert.match(p, /#2457d6/)
  })

  test('day mode adds the bright line; a background has no characters', () => {
    assert.match(imagePrompt('x', { ...style, imageMode: 'day' }), /Bright, airy/)
    assert.doesNotMatch(imagePrompt('x', style), /Bright, airy/)
    assert.match(imagePrompt('x', style, 'background'), /no people, no characters/)
  })
})

describe('style.mjs: dark looks and the shipped presets', () => {
  test('a dark look checks main and accent against second, where they are drawn', () => {
    const dark = {
      mode: 'dark',
      ground: '#ece6da',
      second: '#0f0e0c',
      main: '#d63a2f',
      accent: '#e8b931'
    }
    assert.deepEqual(themeWarnings({ theme: dark }), [])
    // the same colours as a light look would fail: red and yellow on bone white
    const light = themeWarnings({ theme: { ...dark, mode: undefined } })
    assert.ok(
      light.some((w) => /ground #ece6da vs accent/.test(w)),
      light.join('; ')
    )
    assert.ok(
      themeWarnings({ theme: { ...dark, mode: 'dim' } }).some((w) =>
        /theme.mode is "light" or "dark"/.test(w)
      )
    )
  })

  test('every shipped preset has a style.md, a preview and a theme that passes the contrast check', async () => {
    const { existsSync, readFileSync } = await import('node:fs')
    const { SKILL } = await import('./helpers.mjs')
    const names = listPresets()
    for (const n of ['dark-documentary', 'stick-figure', 'money-infographic', 'kinetic-type'])
      assert.ok(names.includes(n), n)
    for (const n of names) {
      const dir = join(SKILL, 'styles', n)
      assert.ok(existsSync(join(dir, 'style.md')), `${n}/style.md`)
      assert.ok(existsSync(join(dir, 'preview.png')), `${n}/preview.png`)
      const json = JSON.parse(readFileSync(join(dir, 'style.json'), 'utf8'))
      if (json.theme?.ground) assert.deepEqual(themeWarnings({ theme: json.theme }), [], n)
      for (const f of Object.values(json.theme?.fontFiles || {}))
        assert.ok(existsSync(join(dir, f)), `${n}: ${f}`)
    }
  })
})

describe('style.mjs: the click-bait level', () => {
  test('clickbaitLevel keeps a whole 0–5 and falls back to 3', async () => {
    const { clickbaitLevel } = await import('../scripts/style.mjs')
    assert.deepEqual([0, 5, '2'].map(clickbaitLevel), [0, 5, 2])
    assert.deepEqual([undefined, null, '', 9, 2.5, 'high'].map(clickbaitLevel), [3, 3, 3, 3, 3, 3])
  })

  test("loadStyle: the video's style.json, else the config's video.clickbait; a look never sets it", (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': { video: { clickbait: 1 } },
        'a/style.json': { preset: 'kinetic-type', clickbait: 4 },
        'b/style.json': { preset: 'kinetic-type' }
      },
      t
    )
    assert.equal(loadStyle(join(dir, 'a')).clickbait, 4)
    assert.equal(loadStyle(join(dir, 'b')).clickbait, 1)
  })
})
