import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { describe, test } from 'node:test'
import { read, readJson, run, tmpProject, write } from './helpers.mjs'

const CONFIG = 'faceless-youtube.config.json'
const setup = (args, cwd) => run('setup.mjs', args, { cwd })

const FULL = [
  '--set',
  'identity.name=Cooking Lab',
  '--set',
  'identity.handle=@cookinglab',
  '--set',
  'identity.promise=Weeknight recipes, tested twice.',
  '--set',
  'identity.audience=People who cook after work',
  '--set',
  'identity.pillars=["Basics","Fast dinners","Kitchen myths"]',
  '--set',
  'identity.languages=en-US,es-ES',
  '--set',
  'look.preset=editorial',
  '--set',
  'look.colors.main=#AA3300',
  '--set',
  'video.voice=af_bella',
  '--set',
  'video.titles=default',
  '--set',
  'credit=false',
  '--set',
  'links=[{"name":"Newsletter","url":"https://example.com/n","when":"every video"}]'
]

describe('setup.mjs init', () => {
  test('writes the config, the channel kit and .gitignore from what was given', (t) => {
    const dir = tmpProject({}, t)
    const r = setup(['init', ...FULL, '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(r.json().wrote, [CONFIG, 'channel/channel.md', 'channel/youtube-settings.md'])
    const cfg = readJson(dir, CONFIG)
    assert.equal(cfg.identity.name, 'Cooking Lab')
    assert.equal(cfg.identity.handle, 'cookinglab')
    assert.deepEqual(cfg.identity.pillars, ['Basics', 'Fast dinners', 'Kitchen myths'])
    assert.deepEqual(cfg.identity.languages, ['en-US', 'es-ES'])
    assert.equal(cfg.identity.language, 'en', 'the first language, as the base tag videos use')
    assert.equal(cfg.look.preset, 'editorial')
    assert.deepEqual(cfg.look.colors, { main: '#aa3300' })
    assert.deepEqual(cfg.video, { voice: 'af_bella', titles: 'default' })
    assert.equal(cfg.credit, false)
    assert.equal(cfg.links, undefined, 'links go to channel.md, not the config')
    assert.equal(read(dir, '.gitignore'), 'videos/\n.env\n')
  })

  test('channel.md is filled from the template and reads like the skill expects', (t) => {
    const dir = tmpProject({}, t)
    assert.equal(setup(['init', ...FULL], dir).code, 0)
    const md = read(dir, 'channel/channel.md')
    assert.doesNotMatch(md, /\*\*Example\.\*\*/)
    assert.match(md, /^\| Channel name +\| Cooking Lab +\|$/m)
    assert.match(md, /^\| Handle +\| `cookinglab` +\|$/m)
    assert.match(md, /^\| YouTube languages +\| en-US, es-ES +\|$/m)
    assert.match(md, /^\| Language +\| English \(default\) or Spanish +\|$/m)
    assert.match(md, /^\| \*\*Fast dinners\*\* +\| - +\| - +\|$/m)
    assert.match(md, /^\| Newsletter +\| https:\/\/example\.com\/n +\| every video +\|$/m)
    assert.match(md, /`af_bella` by default/)
    const reminder = md.match(/## Channel reminder lines[\s\S]*?\n- "(.+?)"/)
    assert.equal(reminder?.[1], 'Weeknight recipes, tested twice.')
    assert.doesNotMatch(md, /\bAI\b.*subscribe|next test/i)
    assert.match(md, /About this channel: Weeknight recipes, tested twice\./)
    assert.match(md, /youtube\.com\/@cookinglab\?sub_confirmation=1/)
    assert.doesNotMatch(md, /Replace `<handle>`/)
    const studio = read(dir, 'channel/youtube-settings.md')
    assert.match(studio, /^# Cooking Lab: YouTube Studio settings/)
    assert.match(studio, /\*\*Handle:\*\* @cookinglab/)
    assert.match(
      studio,
      /For people who cook after work\.\n\nEvery video is one of these:\n• Basics/
    )
    assert.doesNotMatch(studio, /<footer from channel\.md>/)
  })

  test('a folder with a config is refused; --force updates it and keeps the kit and profiles', (t) => {
    const dir = tmpProject(
      {
        [CONFIG]: { identity: { name: 'Old' }, profiles: { weekly: { level: 3 } } },
        'channel/channel.md': '# mine\n'
      },
      t
    )
    const again = setup(['init', '--set', 'identity.name=New'], dir)
    assert.equal(again.code, 2)
    assert.match(again.stderr, /already here/)
    const r = setup(['init', '--force', '--set', 'identity.name=New', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(r.json().kept, ['channel/channel.md'])
    const cfg = readJson(dir, CONFIG)
    assert.equal(cfg.identity.name, 'New')
    assert.deepEqual(cfg.profiles, { weekly: { level: 3 } })
    assert.equal(cfg.credit, true, 'the credit default is written so the answer is on record')
    assert.equal(read(dir, 'channel/channel.md'), '# mine\n')
  })

  test('.gitignore entries are added once', (t) => {
    const dir = tmpProject({ '.gitignore': 'node_modules\n/.env\n' }, t)
    assert.equal(setup(['init', '--set', 'identity.name=A'], dir).code, 0)
    assert.equal(read(dir, '.gitignore'), 'node_modules\n/.env\nvideos/\n')
  })

  test('a value it cannot take stops with exit 2 and writes nothing', (t) => {
    for (const [set, message] of [
      ['identity.handle=no spaces', /identity.handle/],
      ['identity.languages=fr', /English or Spanish/],
      ['identity.languages=english', /not a language tag/],
      ['look.preset=nope', /not in styles/],
      ['look.colors.main=red', /colour/],
      ['credit=maybe', /true or false/],
      ['identity.promise=a | b', /can't contain/],
      ['links=[{"name":"x","url":"ftp://x"}]', /http/],
      ['video.minutes=10', /init doesn't take video.minutes/]
    ]) {
      const dir = tmpProject({}, t)
      const r = setup(['init', '--set', set], dir)
      assert.equal(r.code, 2, set)
      assert.match(r.stderr, message, set)
      assert.equal(existsSync(`${dir}/${CONFIG}`), false, set)
    }
  })
})

describe('setup.mjs defaults', () => {
  test("writes the config's video defaults, and propose reads them", (t) => {
    const dir = tmpProject({ [CONFIG]: { identity: { name: 'Kept' } } }, t)
    const r = setup(
      ['defaults', '--set', 'preset=editorial', '--set', 'pace=4', '--set', 'minutes=10', '--json'],
      dir
    )
    assert.equal(r.code, 0, r.stderr)
    const cfg = readJson(dir, CONFIG)
    assert.deepEqual(cfg.video, { pace: 4, minutes: 10 })
    assert.equal(cfg.look.preset, 'editorial')
    assert.equal(cfg.identity.name, 'Kept')
    const { settings, source } = setup(['propose', '--json'], dir).json()
    assert.equal(settings.preset, 'editorial')
    assert.equal(settings.pace, 4)
    assert.equal(source.minutes, 'config')
  })

  test('a bad value, a per-video key or no config stops with exit 2', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    assert.match(setup(['defaults', '--set', 'pace=9'], dir).stderr, /pace must be 1–6/)
    assert.match(setup(['defaults', '--set', 'topic=x'], dir).stderr, /not a video default: topic/)
    assert.equal(readJson(dir, CONFIG).video, undefined)
    const none = setup(['defaults', '--set', 'pace=3'], tmpProject({}, t))
    assert.equal(none.code, 2)
    assert.match(none.stderr, /run setup.mjs init first/)
  })
})

describe('setup.mjs profiles without a video', () => {
  test('save --set makes a profile that propose --profile applies; remove deletes it', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    const r = setup(
      [
        'save',
        'quick',
        '--set',
        'minutes=8',
        '--set',
        'level=1',
        '--set',
        'research=false',
        '--json'
      ],
      dir
    )
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(readJson(dir, CONFIG).profiles.quick, { minutes: 8, level: 1 })
    const { settings, source } = setup(['propose', '--profile', 'quick', '--json'], dir).json()
    assert.equal(settings.minutes, 8)
    assert.equal(source.minutes, 'profile quick')
    assert.equal(setup(['remove', 'quick'], dir).code, 0)
    assert.deepEqual(readJson(dir, CONFIG).profiles, {})
    assert.equal(setup(['remove', 'quick'], dir).code, 2)
  })

  test('save --set refuses a value the settings would refuse, or a per-video key', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    assert.equal(setup(['save', 'bad', '--set', 'minutes=40'], dir).code, 2)
    assert.equal(setup(['save', 'bad', '--set', 'topic=x'], dir).code, 2)
    assert.equal(readJson(dir, CONFIG).profiles, undefined)
  })

  test('save with a video folder still works as before', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    write(dir, 'videos/a/style.json', { level: 4, topic: 'x' })
    assert.equal(setup(['save', 'weekly', 'videos/a'], dir).code, 0)
    assert.deepEqual(readJson(dir, CONFIG).profiles.weekly, { level: 4 })
  })
})
