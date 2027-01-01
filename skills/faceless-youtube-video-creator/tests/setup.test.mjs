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
    topicId: 'yt-007',
    source: 'https://example.com/post',
    sourceOwner: 'own',
    research: false,
    level: 4,
    pace: 2,
    preset: 'clean'
  }

  test('save stores the settings without topic, topicId, source, sourceOwner or research', (t) => {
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

// 0.19.1: the thumbnail styles a channel picks first (thumbs.prefer) and leaves out (thumbs.avoid)
describe('setup.mjs: thumbnail styles', () => {
  test('absent by default: no thumbs in the settings or in style.json', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    assert.equal(setup(['propose', '--json'], dir).json().settings.thumbs, undefined)
    assert.equal(setup(['write', 'videos/a'], dir).code, 0)
    assert.equal(readJson(dir, 'videos/a/style.json').thumbs, undefined)
  })

  test("the config's video.thumbs goes into style.json and the summary", (t) => {
    const thumbs = { prefer: ['versus', 'tier', 'generated'], avoid: ['number', 'title'] }
    const dir = tmpProject({ [CONFIG]: { video: { thumbs } } }, t)
    const w = setup(['write', 'videos/a'], dir)
    assert.equal(w.code, 0, w.stderr)
    assert.deepEqual(readJson(dir, 'videos/a/style.json').thumbs, thumbs)
    assert.match(
      w.stdout,
      /thumbnail styles\s+prefer versus, tier, generated · avoid number, title\s+config/
    )
  })

  test("--set thumbs.prefer takes a comma list and keeps the profile's avoid", (t) => {
    const dir = tmpProject(
      { [CONFIG]: { profiles: { weekly: { thumbs: { avoid: ['number'] } } } } },
      t
    )
    const r = setup(
      ['propose', '--profile', 'weekly', '--set', 'thumbs.prefer=Versus, generated', '--json'],
      dir
    )
    assert.equal(r.code, 0, r.stderr)
    const { settings, source } = r.json()
    assert.deepEqual(settings.thumbs, { prefer: ['versus', 'generated'], avoid: ['number'] })
    assert.equal(source.thumbs, 'profile weekly + request')
  })

  test('angles go next to layouts; thumbs=null clears the preference', (t) => {
    const dir = tmpProject({ [CONFIG]: { video: { thumbs: { prefer: ['proof'] } } } }, t)
    const r = setup(['propose', '--set', 'thumbs.avoid=fear,curiosity', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(r.json().settings.thumbs, { prefer: ['proof'], avoid: ['fear', 'curiosity'] })
    const off = setup(['propose', '--set', 'thumbs=null', '--json'], dir)
    assert.equal(off.json().settings.thumbs, undefined)
  })

  test('save and --last carry it to the next video', (t) => {
    const thumbs = { prefer: ['versus', 'generated'] }
    const dir = tmpProject(
      { [CONFIG]: {}, 'videos/old/style.json': { preset: 'clean', thumbs } },
      t
    )
    const last = setup(['propose', 'videos/new', '--last', '--json'], dir)
    assert.deepEqual(last.json().settings.thumbs, thumbs)
    assert.equal(setup(['save', 'weekly', 'videos/old'], dir).code, 0)
    assert.deepEqual(readJson(dir, CONFIG).profiles.weekly.thumbs, thumbs)
  })

  test('an unknown name or field, or a name in both lists, stops with exit 2', (t) => {
    const dir = tmpProject({}, t)
    const cases = [
      [['thumbs.prefer=versus,banner'], /banner is not a thumbnail layout or angle/],
      [['thumbs.like=versus'], /thumbs is \{"prefer"/],
      [['thumbs=versus'], /thumbs is \{"prefer"/],
      [['thumbs.prefer=number', 'thumbs.avoid=number'], /number is in both prefer and avoid/]
    ]
    for (const [sets, msg] of cases) {
      const r = setup(['propose', ...sets.flatMap((s) => ['--set', s])], dir)
      assert.equal(r.code, 2, sets.join(' '))
      assert.match(r.stderr, msg)
    }
  })

  test('a note when generated is preferred without the generated C, or avoided with it', (t) => {
    const dir = tmpProject({}, t)
    const off = setup(['propose', '--set', 'thumbs.prefer=generated'], dir)
    assert.match(off.stdout, /thumbs.prefer lists generated, but generatedThumbs is off/)
    const on = run('setup.mjs', ['propose', '--set', 'thumbs.avoid=generated', '--json'], {
      cwd: dir,
      env: { OPENAI_API_KEY: 'sk-test' }
    })
    assert.equal(on.code, 0, on.stderr)
    assert.ok(on.json().notes.some((n) => /the long video gets no generated C/.test(n)))
  })
})

// 0.20.0: the competition check (§2) and the comment ask (§4), each off by default
describe('setup.mjs: competition check and comment ask', () => {
  test('both off by default and written to style.json', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    const { settings, source } = setup(['propose', '--json'], dir).json()
    assert.deepEqual([settings.competition, settings.commentAsk], ['off', 'off'])
    assert.equal(source.competition, 'default')
    assert.equal(setup(['write', 'videos/a'], dir).code, 0)
    const sj = readJson(dir, 'videos/a/style.json')
    assert.deepEqual([sj.competition, sj.commentAsk], ['off', 'off'])
  })

  test('--set turns them on (true works too); the summary shows them', (t) => {
    const dir = tmpProject({}, t)
    const r = setup(['propose', '--set', 'competition=on', '--set', 'commentAsk=true'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /competition check\s+on\s+request/)
    assert.match(r.stdout, /comment ask\s+on\s+request/)
  })

  test('anything but on or off stops with exit 2', (t) => {
    const dir = tmpProject({}, t)
    for (const k of ['competition', 'commentAsk']) {
      const r = setup(['propose', '--set', `${k}=sometimes`], dir)
      assert.equal(r.code, 2, k)
      assert.match(r.stderr, new RegExp(`${k} must be on or off`))
    }
  })

  test('the competition check notes a missing YouTube key and adds its cost', (t) => {
    const dir = tmpProject({}, t)
    const without = setup(['propose', '--set', 'competition=on', '--json'], dir).json()
    assert.ok(without.notes.some((n) => /competition: no YOUTUBE_API_KEY/.test(n)))
    const withKey = run('setup.mjs', ['propose', '--set', 'competition=on', '--json'], {
      cwd: dir,
      env: { YOUTUBE_API_KEY: 'yt-test' }
    }).json()
    assert.ok(!withKey.notes.some((n) => /competition:/.test(n)))
    assert.ok(
      withKey.estimate.some((l) => /^competition: /.test(l)),
      withKey.estimate
    )
  })

  test('a profile and --last carry them', (t) => {
    const dir = tmpProject(
      {
        [CONFIG]: { profiles: { weekly: { competition: 'on' } } },
        'videos/old/style.json': { preset: 'clean', commentAsk: 'on' }
      },
      t
    )
    const prof = setup(['propose', '--profile', 'weekly', '--json'], dir).json()
    assert.equal(prof.settings.competition, 'on')
    const last = setup(['propose', 'videos/new', '--last', '--json'], dir).json()
    assert.equal(last.settings.commentAsk, 'on')
  })
})

// 0.21.0: playlists in the config ("playlists"), linked to profiles from their side
describe('setup.mjs: playlists', () => {
  const ID = 'PLnews1234567890'
  const NEWS = { key: 'news', id: ID, title: 'Weekly AI news' }
  const project = (t, extra = {}) =>
    tmpProject(
      {
        [CONFIG]: {
          profiles: { news: { level: 1 }, weekly: { level: 3 } },
          playlists: {
            news: {
              id: ID,
              title: 'Weekly AI news',
              profiles: ['news'],
              note: 'the Sunday episode'
            },
            tips: { id: 'PLtips1234567890', title: 'Quick tips' }
          }
        },
        ...extra
      },
      t
    )

  test('a playlist linked to the profile proposes itself and goes into style.json', (t) => {
    const dir = project(t)
    const r = setup(['propose', '--profile', 'news', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const { settings, source } = r.json()
    assert.deepEqual(settings.playlist, NEWS)
    assert.equal(source.playlist, 'profile news via playlist news')
    const w = setup(['write', 'videos/a', '--profile', 'news'], dir)
    assert.equal(w.code, 0, w.stderr)
    assert.deepEqual(readJson(dir, 'videos/a/style.json').playlist, NEWS)
    assert.match(w.stdout, /playlist\s+Weekly AI news \(news\)\s+profile news via playlist news/)
  })

  test('a profile named default links too', (t) => {
    const dir = tmpProject(
      {
        [CONFIG]: {
          profiles: { default: { level: 2 } },
          playlists: { all: { id: ID, profiles: ['default'] } }
        }
      },
      t
    )
    const { settings, source } = setup(['propose', '--json'], dir).json()
    assert.deepEqual(settings.playlist, { key: 'all', id: ID })
    assert.equal(source.playlist, 'profile default via playlist all')
  })

  test('another profile gets none; the row shows only when there are playlists', (t) => {
    const dir = project(t)
    const r = setup(['propose', '--profile', 'weekly'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /playlist\s+none\s+none linked to the profile/)
    assert.equal(
      setup(['propose', '--profile', 'weekly', '--json'], dir).json().settings.playlist,
      undefined
    )
    assert.doesNotMatch(setup(['propose'], tmpProject({ [CONFIG]: {} }, t)).stdout, /^playlist/m)
  })

  test('--set overrides it: another key, a playlist ID, none', (t) => {
    const dir = project(t)
    const key = setup(['propose', '--profile', 'news', '--set', 'playlist=tips', '--json'], dir)
    assert.equal(key.code, 0, key.stderr)
    assert.equal(key.json().settings.playlist.key, 'tips')
    assert.equal(key.json().source.playlist, 'request')
    const raw = setup(['propose', '--set', 'playlist=PLother_12-34567', '--json'], dir).json()
    assert.equal(raw.settings.playlist, 'PLother_12-34567')
    const known = setup(['propose', '--set', 'playlist=PLtips1234567890', '--json'], dir).json()
    assert.equal(
      known.settings.playlist.key,
      'tips',
      "a known ID gets its playlist's key and title"
    )

    const none = setup(['write', 'videos/a', '--profile', 'news', '--set', 'playlist=none'], dir)
    assert.equal(none.code, 0, none.stderr)
    assert.equal(readJson(dir, 'videos/a/style.json').playlist, 'none')
    // this video's own choice beats the profile's playlist on the next run
    const again = setup(['propose', 'videos/a', '--profile', 'news', '--json'], dir).json()
    assert.equal(again.settings.playlist, 'none')
  })

  test('an unknown key, a bad ID or a playlist with no valid ID stops with exit 2', (t) => {
    const dir = project(t)
    const unknown = setup(['propose', '--set', 'playlist=nope'], dir)
    assert.equal(unknown.code, 2)
    assert.match(unknown.stderr, /no playlist "nope" \(have: news, tips/)
    for (const bad of ['PL12', 'PLbad id!!']) {
      const r = setup(['propose', '--set', `playlist=${bad}`], dir)
      assert.equal(r.code, 2, bad)
      assert.match(r.stderr, /isn't a YouTube playlist ID/)
    }
    const broken = tmpProject(
      { [CONFIG]: { playlists: { old: { id: 'not-an-id', title: 'Old' } } } },
      t
    )
    const r = setup(['propose', '--set', 'playlist=old'], broken)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /playlist "old" .* has no valid YouTube playlist ID/)
  })

  test('a Short never carries one', (t) => {
    const dir = project(t, { 'videos/s/style.json': { format: 'short' } })
    const r = setup(['propose', '--profile', 'news', '--set', 'format=short', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.equal(r.json().settings.playlist, undefined)
    assert.ok(r.json().notes.some((n) => /a Short goes in no playlist/.test(n)))
    const w = setup(['write', 'videos/s', '--profile', 'news'], dir)
    assert.equal(w.code, 0, w.stderr)
    const sj = readJson(dir, 'videos/s/style.json')
    assert.equal(sj.playlist, undefined)
    assert.equal(sj.format, 'short')
  })

  test('save and --last leave the playlist out', (t) => {
    const dir = project(t, {
      'videos/old/style.json': { preset: 'clean', level: 1, playlist: NEWS }
    })
    assert.equal(setup(['save', 'copy', 'videos/old'], dir).code, 0)
    assert.deepEqual(readJson(dir, CONFIG).profiles.copy, { preset: 'clean', level: 1 })
    const last = setup(['propose', 'videos/new', '--last', '--json'], dir)
    assert.equal(last.code, 0, last.stderr)
    assert.equal(last.json().settings.playlist, undefined)
  })

  test('playlists lists them with their linked profiles', (t) => {
    const dir = project(t)
    const r = setup(['playlists'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(
      r.stdout,
      /news: Weekly AI news · PLnews1234567890 · profiles news · the Sunday episode/
    )
    assert.match(r.stdout, /tips: Quick tips · PLtips1234567890 · profiles —/)
    assert.deepEqual(Object.keys(setup(['playlists', '--json'], dir).json()), ['news', 'tips'])
    assert.match(setup(['playlists'], tmpProject({ [CONFIG]: {} }, t)).stdout, /no playlists yet/)
  })
})
