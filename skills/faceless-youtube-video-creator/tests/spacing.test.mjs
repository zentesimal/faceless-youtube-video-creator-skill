// scripts/spacing.mjs: the spacing rule between posts on one network (a minimum gap and a cap per day), and
// `zernio.mjs shorts` refusing to post a Short that now clashes with the profile's other posts (stubbed fetch).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import * as SP from '../scripts/spacing.mjs'
import { run, tmpProject } from './helpers.mjs'

const TZ = 'Europe/Madrid'
const at = (date, time) => SP.utcMs(date, time, TZ)

describe('spacing.mjs: the rule', () => {
  test('durations', () => {
    assert.equal(SP.parseDuration('20h'), 20 * 3600000)
    assert.equal(SP.parseDuration('90m'), 90 * 60000)
    assert.equal(SP.parseDuration('1d12h'), 36 * 3600000)
    assert.equal(SP.parseDuration('0'), 0)
    assert.equal(SP.parseDuration('soon'), null)
    assert.equal(SP.parseDuration(''), null)
  })

  test('defaults, then the config, then style.json, then the flag; false turns it off', () => {
    const d = SP.resolveSpacing()
    assert.equal(d.tiktok.maxPerDay, SP.DEFAULT_SPACING.tiktok.maxPerDay)
    const r = SP.resolveSpacing(
      { tiktok: { minGap: '8h' } },
      { tiktok: { maxPerDay: 3 } },
      SP.parseSpacingFlag('youtube=12h/2')
    )
    assert.deepEqual([r.tiktok.minGap, r.tiktok.maxPerDay], ['8h', 3])
    assert.deepEqual([r.youtube.minGapMs, r.youtube.maxPerDay], [12 * 3600000, 2])
    assert.equal(SP.resolveSpacing({ tiktok: { minGap: '8h' } }, false), null)
    assert.equal(SP.resolveSpacing({ instagram: false }).instagram.maxPerDay, 0)
    assert.throws(() => SP.resolveSpacing({ threads: { minGap: '1h' } }), /unknown platform/)
    assert.throws(() => SP.resolveSpacing({ tiktok: { minGap: 'soon' } }), /duration/)
    assert.throws(() => SP.parseSpacingFlag('tiktok:6h'), /platform=/)
  })

  test('a post inside the minimum gap clashes; one outside it does not', () => {
    const rule = SP.resolveSpacing({ tiktok: { minGap: '6h', maxPerDay: 0 } })
    const busy = [{ platform: 'tiktok', ms: at('2030-01-12', '15:00'), label: 'Other video' }]
    const c = SP.clashes({
      ms: at('2030-01-12', '18:00'),
      platforms: ['tiktok'],
      busy,
      rule,
      tz: TZ
    })
    assert.equal(c.length, 1)
    assert.equal(c[0].kind, 'gap')
    assert.match(c[0].why, /"Other video" is 3 h away/)
    const ok = SP.clashes({
      ms: at('2030-01-12', '21:00'),
      platforms: ['tiktok'],
      busy,
      rule,
      tz: TZ
    })
    assert.equal(ok.length, 0)
    // other networks don't count
    const yt = SP.clashes({
      ms: at('2030-01-12', '18:00'),
      platforms: ['youtube'],
      busy,
      rule,
      tz: TZ
    })
    assert.equal(yt.length, 0)
  })

  test('the daily cap counts the day in the channel timezone', () => {
    const rule = SP.resolveSpacing({ tiktok: { minGap: '0', maxPerDay: 2 } })
    const busy = [
      { platform: 'tiktok', ms: at('2030-01-12', '00:30'), label: 'a' },
      { platform: 'tiktok', ms: at('2030-01-12', '23:30'), label: 'b' }
    ]
    const c = SP.clashes({
      ms: at('2030-01-12', '12:00'),
      platforms: ['tiktok'],
      busy,
      rule,
      tz: TZ
    })
    assert.equal(c[0]?.kind, 'day')
    const next = SP.clashes({
      ms: at('2030-01-13', '12:00'),
      platforms: ['tiktok'],
      busy,
      rule,
      tz: TZ
    })
    assert.equal(next.length, 0)
  })

  test('place moves a day at a time, same clock time, until every platform is clear', () => {
    const rule = SP.resolveSpacing()
    const busy = [
      { platform: 'instagram', ms: at('2030-01-12', '09:00'), label: 'Reel A' },
      { platform: 'instagram', ms: at('2030-01-13', '20:00'), label: 'Reel B' }
    ]
    const p = SP.place({
      date: '2030-01-12',
      time: '18:00',
      platforms: ['youtube', 'instagram'],
      busy,
      rule,
      tz: TZ
    })
    assert.deepEqual([p.date, p.time, p.days], ['2030-01-14', '18:00', 2])
    assert.equal(p.moved[0].platform, 'instagram')
    const free = SP.place({
      date: '2030-01-20',
      time: '18:00',
      platforms: ['tiktok'],
      busy,
      rule,
      tz: TZ
    })
    assert.equal(free.days, 0)
  })

  test("Zernio's posts become busy slots: own posts, failed and cancelled ones are left out", () => {
    const busy = SP.busyFromPosts(
      [
        {
          _id: 'a',
          status: 'scheduled',
          content: 'Other video\nmore',
          scheduledFor: '2030-01-12T18:00:00',
          timezone: TZ,
          platforms: [{ platform: 'tiktok' }, { platform: 'instagram', status: 'failed' }]
        },
        {
          _id: 'b',
          status: 'cancelled',
          scheduledFor: '2030-01-12T18:00:00Z',
          platforms: [{ platform: 'tiktok' }]
        },
        {
          _id: 'mine',
          status: 'scheduled',
          scheduledFor: '2030-01-12T18:00:00Z',
          platforms: [{ platform: 'tiktok' }]
        },
        {
          _id: 'c',
          status: 'published',
          platforms: [
            { platform: 'youtube', publishedAt: '2030-01-11T10:00:00Z' },
            { platform: 'x' }
          ]
        }
      ],
      { exclude: ['mine'] }
    )
    assert.deepEqual(
      busy.map((b) => [b.postId, b.platform, b.label]),
      [
        ['a', 'tiktok', 'Other video'],
        ['c', 'youtube', 'c']
      ]
    )
    assert.equal(busy[0].ms, at('2030-01-12', '18:00'))
    assert.equal(busy[1].ms, Date.parse('2030-01-11T10:00:00Z'))
  })

  test('describeSpacing', () => {
    assert.equal(SP.describeSpacing(null), 'off')
    assert.match(
      SP.describeSpacing(SP.resolveSpacing()),
      /^YouTube ≥ 20h apart, ≤ 1 a day · TikTok/
    )
  })
})

/** A planned video whose Short goes to TikTok two days after the long video (2030-01-12 18:00, Madrid). */
function planned() {
  return {
    'faceless-youtube.config.json': {},
    'video/style.json': { voice: 'af_heart' },
    'video/out/video.mp4': 'not a real video',
    'video/youtube.json': { title: 'Long', description: 'd' },
    'video/shorts/1-tokens/out/short.mp4': 'not a real video',
    'video/shorts/1-tokens/youtube.json': {
      title: 'Tokens',
      description: 'd',
      tiktok: { caption: 'c', aiLabel: true }
    },
    'video/publish.json': {
      version: 1,
      via: 'zernio',
      profileId: 'p1',
      timezone: TZ,
      long: {
        folder: '.',
        mode: 'at',
        date: '2030-01-10',
        time: '18:00',
        visibility: 'public',
        title: 'Long',
        accounts: { youtube: 'yt1' },
        postId: 'post-long',
        urls: { youtube: 'https://www.youtube.com/watch?v=long' }
      },
      shorts: [
        {
          n: 1,
          folder: 'shorts/1-tokens',
          title: 'Tokens',
          days: 2,
          time: null,
          cover: null,
          subtitles: null,
          accounts: { tiktok: 'tt1' },
          skipped: [],
          postId: null
        }
      ],
      spacing: SP.resolveSpacing(),
      uploads: {}
    }
  }
}
const otherTikTok = (time) => [
  '/posts?',
  200,
  {
    posts: [
      {
        _id: 'other',
        status: 'scheduled',
        content: 'Another video',
        scheduledFor: `2030-01-12T${time}:00`,
        timezone: TZ,
        platforms: [{ platform: 'tiktok' }]
      }
    ]
  }
]

describe('zernio.mjs shorts: the spacing rule saved with the plan', () => {
  test('a Short that now clashes on TikTok stops, and says to plan again', (t) => {
    const dir = tmpProject(planned(), t)
    const r = run('zernio.mjs', ['shorts', 'video', '--dry-run'], {
      cwd: dir,
      stub: true,
      env: { ZERNIO_API_KEY: 'test', FETCH_STUB: JSON.stringify([otherTikTok('16:00')]) }
    })
    assert.equal(r.code, 2, r.stdout)
    assert.match(
      r.stderr,
      /spacing: Short 1 at 2030-01-12 18:00 .* on tiktok: "Another video" is 2 h away/
    )
    assert.match(r.stderr, /run `zernio.mjs plan` again/)
  })

  test('far enough apart, it goes ahead; --no-spacing posts anyway', (t) => {
    const far = tmpProject(planned(), t)
    const ok = run('zernio.mjs', ['shorts', 'video', '--dry-run'], {
      cwd: far,
      stub: true,
      env: { ZERNIO_API_KEY: 'test', FETCH_STUB: JSON.stringify([otherTikTok('09:00')]) }
    })
    assert.equal(ok.code, 0, ok.stderr)
    const near = tmpProject(planned(), t)
    const forced = run('zernio.mjs', ['shorts', 'video', '--dry-run', '--no-spacing'], {
      cwd: near,
      stub: true,
      env: { ZERNIO_API_KEY: 'test', FETCH_STUB: JSON.stringify([otherTikTok('16:00')]) }
    })
    assert.equal(forced.code, 0, forced.stderr)
  })
})

describe('zernio.mjs plan: the spacing rule moves a Short and says why', () => {
  const stubs = (posts) => [
    ['/posts?', 200, { posts }],
    ['/profiles', 200, { profiles: [{ _id: 'p1', name: 'My channel', timezone: TZ }] }],
    [
      '/accounts',
      200,
      {
        accounts: [
          { _id: 'yt1', platform: 'youtube', username: 'me' },
          { _id: 'tt1', platform: 'tiktok', username: 'me' }
        ]
      }
    ]
  ]
  function video() {
    const files = planned()
    delete files['video/publish.json']
    files['video/youtube.json'] = {
      title: 'Cut your API bill in half with one setting',
      description: 'd',
      pinnedComment: 'Which of the three prompts will you cache first?'
    }
    files['video/shorts/1-tokens/youtube.json'] = {
      title: 'The one setting that halves your bill',
      description: 'Full video: [URL of the long video] #Shorts',
      longVideo: '[URL of the long video]',
      pinnedComment: 'Did you know this?',
      tiktok: { caption: 'c', aiLabel: true }
    }
    return files
  }

  test('a Short two days after the long video moves past a TikTok post 2 h away', (t) => {
    const dir = tmpProject(video(), t)
    const r = run('zernio.mjs', ['plan', 'video', '--at', '2030-01-10 18:00'], {
      cwd: dir,
      stub: true,
      env: {
        ZERNIO_API_KEY: 'test',
        FETCH_STUB: JSON.stringify(
          stubs([
            {
              _id: 'other',
              status: 'scheduled',
              content: 'Another video',
              scheduledFor: '2030-01-12T16:00:00',
              timezone: TZ,
              platforms: [{ platform: 'tiktok' }]
            }
          ])
        )
      }
    })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /spacing {9}YouTube ≥ 20h apart/)
    assert.match(
      r.stdout,
      /Short 1 +\+3d after the long video \(moved from \+2d by the spacing rule\)/
    )
    assert.match(r.stdout, /spacing: tiktok: "Another video" is 2 h away/)
    const pub = JSON.parse(readFileSync(join(dir, 'video/publish.json'), 'utf8'))
    assert.equal(pub.shorts[0].days, 3)
    assert.equal(pub.shorts[0].plannedOffset, '+2d')
    assert.equal(pub.spacing.tiktok.minGap, '8h')
  })

  test('--no-spacing keeps the offsets; a clash on the long video is only a warning', (t) => {
    const dir = tmpProject(video(), t)
    const posts = [
      {
        _id: 'other',
        status: 'scheduled',
        content: 'Another long video',
        scheduledFor: '2030-01-10T12:00:00',
        timezone: TZ,
        platforms: [{ platform: 'youtube' }]
      }
    ]
    const env = { ZERNIO_API_KEY: 'test', FETCH_STUB: JSON.stringify(stubs(posts)) }
    const warned = run('zernio.mjs', ['plan', 'video', '--at', '2030-01-10 18:00'], {
      cwd: dir,
      stub: true,
      env
    })
    assert.equal(warned.code, 0, warned.stderr)
    assert.match(
      warned.stderr,
      /spacing: the long video on YouTube: "Another long video" is 6 h away/
    )
    const off = run('zernio.mjs', ['plan', 'video', '--at', '2030-01-10 18:00', '--no-spacing'], {
      cwd: dir,
      stub: true,
      env
    })
    assert.equal(off.code, 0, off.stderr)
    assert.match(off.stdout, /spacing {9}off/)
    assert.doesNotMatch(off.stderr, /spacing:/)
  })
})
