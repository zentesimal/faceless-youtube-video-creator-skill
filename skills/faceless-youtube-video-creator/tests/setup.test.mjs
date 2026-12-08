// scripts/setup.mjs: the settings summary, profiles and "same as last time". Run as the CLI it is, in a temp project.
import assert from 'node:assert/strict'
import { existsSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { readJson, run, tmpProject } from './helpers.mjs'

const CONFIG = 'faceless-youtube.config.json'
const setup = (args, cwd) => run('setup.mjs', args, { cwd })

describe('setup.mjs propose', () => {
  test('fills every setting in an empty project, with where each came from', (t) => {
    const dir = tmpProject({}, t)
    const r = setup(['propose', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const { settings, source, estimate } = r.json()
    assert.equal(settings.level, 2)
    assert.equal(settings.preset, 'clean')
    assert.equal(settings.language, 'en')
    assert.equal(settings.voice, 'af_heart', 'the voice is recommended from the language')
    assert.equal(typeof settings.minutes, 'number', 'the length is recommended from the level')
    assert.equal(source.level, 'default')
    assert.ok(estimate)
  })

  test("the config's video defaults beat the built-in ones; --set beats both", (t) => {
    const dir = tmpProject({ [CONFIG]: { video: { pace: 5, minutes: 12 } } }, t)
    const r = setup(['propose', '--set', 'minutes=9', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const { settings, source } = r.json()
    assert.equal(settings.pace, 5)
    assert.equal(source.pace, 'config')
    assert.equal(settings.minutes, 9)
    assert.equal(source.minutes, 'request')
  })

  test('an unknown profile stops with exit 2', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    const r = setup(['propose', '--profile', 'nope'], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /no profile "nope"/)
  })

  test('--last with no earlier video stops with exit 2', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    const r = setup(['propose', 'videos/new', '--last'], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /no earlier video/)
  })

  test('an unknown command prints the usage and exits 1', (t) => {
    const r = setup(['nope'], tmpProject({}, t))
    assert.equal(r.code, 1)
    assert.match(r.stderr, /usage: setup.mjs/)
  })
})

// 0.8.2: profiles and "same as last time" used to carry the previous video's topic into the next one
describe('setup.mjs never carries a topic or a source to another video (0.8.2)', () => {
  const old = {
    topic: 'Old topic',
    source: 'https://example.com/post',
    sourceOwner: 'own',
    research: false,
    level: 4,
    pace: 2,
    preset: 'clean'
  }

  test('save stores the settings without topic, source, sourceOwner or research', (t) => {
    const dir = tmpProject(
      { [CONFIG]: { identity: { name: 'Kept' } }, 'videos/a/style.json': old },
      t
    )
    const r = setup(['save', 'weekly', 'videos/a'], dir)
    assert.equal(r.code, 0, r.stderr)
    const cfg = readJson(dir, CONFIG)
    assert.deepEqual(cfg.profiles.weekly, { level: 4, pace: 2, preset: 'clean' })
    assert.equal(cfg.identity.name, 'Kept', 'the rest of the config is kept')
  })

  test('save without a config asks for the first-run setup', (t) => {
    const dir = tmpProject({ 'videos/a/style.json': old }, t)
    const r = setup(['save', 'weekly', 'videos/a'], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /no faceless-youtube.config.json yet/)
  })

  test('--profile applies the profile but ignores a topic saved in it', (t) => {
    const dir = tmpProject({ [CONFIG]: { profiles: { weekly: old } } }, t)
    const r = setup(['propose', 'videos/new', '--profile', 'weekly', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const { settings, source } = r.json()
    assert.equal(settings.level, 4)
    assert.equal(source.level, 'profile weekly')
    for (const k of ['topic', 'source', 'sourceOwner']) assert.equal(settings[k], undefined, k)
  })

  test('a profile named default applies by itself, also without its topic', (t) => {
    const dir = tmpProject({ [CONFIG]: { profiles: { default: old } } }, t)
    const { settings, source } = setup(['propose', 'videos/new', '--json'], dir).json()
    assert.equal(settings.level, 4)
    assert.equal(source.level, 'profile default')
    assert.equal(settings.topic, undefined)
  })

  test('--last copies the newest video but not its topic or source', (t) => {
    const dir = tmpProject(
      {
        [CONFIG]: {},
        'videos/older/style.json': { level: 1, topic: 'Older' },
        'videos/old/style.json': old
      },
      t
    )
    // make "old" the newest by mtime, whatever order the files were written in
    const past = new Date(Date.now() - 3600e3)
    utimesSync(join(dir, 'videos/older/style.json'), past, past)
    const r = setup(['propose', 'videos/new', '--last', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const { settings, source } = r.json()
    assert.equal(settings.level, 4)
    assert.equal(source.level, 'last video (old)')
    for (const k of ['topic', 'source', 'sourceOwner']) assert.equal(settings[k], undefined, k)
  })

  test("a video's own style.json keeps its topic", (t) => {
    const dir = tmpProject({ [CONFIG]: {}, 'videos/a/style.json': { topic: 'Mine', level: 3 } }, t)
    const { settings, source } = setup(['propose', 'videos/a', '--json'], dir).json()
    assert.equal(settings.topic, 'Mine')
    assert.equal(source.topic, 'this video')
  })
})

describe('setup.mjs write', () => {
  test('writes style.json with how it was decided', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    const r = setup(['write', 'videos/a', '--set', 'topic=Prompts', '--how', 'asked'], dir)
    assert.equal(r.code, 0, r.stderr)
    const s = readJson(dir, 'videos/a/style.json')
    assert.equal(s.topic, 'Prompts')
    assert.equal(s.setup.how, 'asked')
    assert.ok(s.setup.at)
  })

  test('keeps what only this video had (characters)', (t) => {
    const characters = { Ana: 'a tall woman in a red coat' }
    const dir = tmpProject({ [CONFIG]: {}, 'videos/a/style.json': { characters } }, t)
    assert.equal(setup(['write', 'videos/a'], dir).code, 0)
    assert.deepEqual(readJson(dir, 'videos/a/style.json').characters, characters)
  })

  const fromSource = {
    [CONFIG]: {},
    'videos/a/source/map.json': {
      title: 'A post about prompts',
      canonical: 'https://example.com/post',
      kind: 'html',
      recommend: { minutes: 10, research: false }
    }
  }

  test('a video from a source needs sourceOwner (exit 2)', (t) => {
    const dir = tmpProject(fromSource, t)
    const r = setup(['write', 'videos/a'], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /needs --set sourceOwner=own .* or third-party/)
    assert.equal(existsSync(join(dir, 'videos/a/style.json')), false)
  })

  test('autopilot assumes third-party; the source title becomes the topic', (t) => {
    const dir = tmpProject(fromSource, t)
    const r = setup(['write', 'videos/a', '--how', 'autopilot'], dir)
    assert.equal(r.code, 0, r.stderr)
    const s = readJson(dir, 'videos/a/style.json')
    assert.equal(s.sourceOwner, 'third-party')
    assert.equal(s.topic, 'A post about prompts')
    assert.equal(s.source, 'https://example.com/post')
  })

  test('an invalid sourceOwner stops with exit 2', (t) => {
    const dir = tmpProject(fromSource, t)
    const r = setup(['write', 'videos/a', '--set', 'sourceOwner=mine'], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /sourceOwner must be own or third-party/)
  })
})

describe('setup.mjs: the click-bait level', () => {
  test('defaults to 3; the config, a profile and --set change it, and write saves it', (t) => {
    const empty = setup(['propose', '--json'], tmpProject({}, t))
    assert.equal(empty.code, 0, empty.stderr)
    assert.equal(empty.json().settings.clickbait, 3)
    assert.equal(empty.json().source.clickbait, 'default')

    const dir = tmpProject(
      { [CONFIG]: { video: { clickbait: 1 }, profiles: { viral: { clickbait: 5 } } } },
      t
    )
    const cfg = setup(['propose', '--json'], dir).json()
    assert.deepEqual([cfg.settings.clickbait, cfg.source.clickbait], [1, 'config'])
    const prof = setup(['propose', '--profile', 'viral', '--json'], dir).json()
    assert.deepEqual([prof.settings.clickbait, prof.source.clickbait], [5, 'profile viral'])

    const w = setup(['write', 'videos/a', '--set', 'clickbait=0'], dir)
    assert.equal(w.code, 0, w.stderr)
    assert.equal(readJson(dir, 'videos/a/style.json').clickbait, 0)
  })

  test('the summary shows it; anything but a whole 0–5 stops with exit 2', (t) => {
    const dir = tmpProject({}, t)
    assert.match(
      setup(['propose', '--set', 'clickbait=4'], dir).stdout,
      /click-bait level\s+4\s+request/
    )
    for (const bad of ['7', '-1', '2.5', 'high']) {
      const r = setup(['propose', '--set', `clickbait=${bad}`], dir)
      assert.equal(r.code, 2, bad)
      assert.match(r.stderr, /clickbait must be 0–5/)
    }
  })

  test('--last carries it from the previous video', (t) => {
    const dir = tmpProject(
      { [CONFIG]: {}, 'videos/old/style.json': { clickbait: 5, preset: 'clean' } },
      t
    )
    const r = setup(['propose', 'videos/new', '--last', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.equal(r.json().settings.clickbait, 5)
  })
})
