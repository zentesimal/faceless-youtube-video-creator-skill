// scripts/champions.mjs, the channel review (SKILL.md §11): run as the CLI in a temp project. Numbers come from
// hand-written Zernio / tool / Studio files, or from a stubbed fetch; nothing leaves the machine.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { read, readJson, run, tmpProject, write } from './helpers.mjs'

const DAY = 86400000
const ago = (days) => new Date(Date.now() - days * DAY).toISOString()
const champions = (args, cwd, opts = {}) => run('champions.mjs', args, { cwd, ...opts })
const C = 'review'

/** A Zernio v2 /metrics/posts row for a YouTube video. */
const zrow = (id, views, days, o = {}) => ({
  postId: o.external ? null : `post-${id}`,
  accountId: 'acc-yt',
  platform: 'youtube',
  platformPostId: id,
  platformPostUrl: `https://www.youtube.com/watch?v=${id}`,
  publishedAt: ago(days),
  metrics: { views, likes: Math.round(views / 20), comments: 3, engagementRate: 4.2 },
  post: { content: `Title of ${id}\nmore text`, videoDurationSeconds: o.duration ?? 600 }
})
const ID = (i) => `vid${String(i).padStart(8, '0')}` // 11 characters, like a YouTube id

const TOPICS_HEADER =
  'id,format,category,status,topic,title,main_keyword,video_folder,youtube_url,thumbnail_winner,views_30d,ctr_30d,avg_view_pct_30d,subs_gained_30d,notes'

/** A project with a config, two video folders made with this skill and a topic sheet linking them. */
function project(t, { topics } = {}) {
  const dir = tmpProject(
    {
      'faceless-youtube.config.json': {
        identity: { handle: 'mychannel' },
        paths: { workspace: './videos', topics: './youtube-topics.csv' }
      },
      'videos/2026-01-01-fast/style.json': {
        preset: 'kinetic-type',
        pace: 5,
        voice: 'af_heart',
        minutes: 8
      },
      'videos/2026-01-01-fast/youtube.json': { title: '7 prompts that cut my bill in half' },
      'videos/2026-01-01-fast/thumbs/spec.json': {
        variants: {
          A: { angle: 'proof', layout: 'number', text: 'HALF THE BILL' },
          B: { angle: 'curiosity', layout: 'question', text: 'WHY?' }
        }
      },
      'videos/2026-01-01-fast/out/timeline.json': {
        total: 480,
        slides: Array.from({ length: 96 }, (_, i) => ({ id: i }))
      },
      'videos/2026-01-01-fast/publish.json': {
        long: { urls: { youtube: `https://www.youtube.com/watch?v=${ID(1)}` } },
        shorts: []
      },
      'videos/2026-01-02-also-fast/style.json': {
        preset: 'kinetic-type',
        pace: 5,
        voice: 'am_michael',
        minutes: 10
      },
      'videos/2026-01-02-also-fast/youtube.json': { title: 'What is prompt caching?' },
      'videos/2026-01-03-slow/style.json': {
        preset: 'clean',
        pace: 2,
        voice: 'af_heart',
        minutes: 15
      },
      'videos/2026-01-03-slow/youtube.json': { title: 'Prompt caching: an overview' },
      'youtube-topics.csv':
        topics ??
        [
          TOPICS_HEADER,
          `yt-001,long,Hacks,published,Prompt bills,7 prompts,prompt cost,videos/2026-01-01-fast,https://www.youtube.com/watch?v=${ID(1)},A,,,,,`,
          `yt-002,long,How it works,published,Caching,What is caching,prompt caching,videos/2026-01-02-also-fast,https://youtu.be/${ID(2)},,,,,,`,
          `yt-003,long,How it works,published,Caching 2,Overview,caching overview,videos/2026-01-03-slow,https://www.youtube.com/watch?v=${ID(8)},,123,,,,keep me`
        ].join('\n') + '\n'
    },
    t
  )
  return dir
}

/** Eight long YouTube videos: 1 and 2 far above the median, 8 far below. */
const EIGHT = [
  zrow(ID(1), 90000, 60),
  zrow(ID(2), 60000, 50),
  zrow(ID(3), 12000, 40),
  zrow(ID(4), 11000, 45),
  zrow(ID(5), 10000, 50),
  zrow(ID(6), 9000, 40),
  zrow(ID(7), 9000, 45, { external: true }),
  zrow(ID(8), 1000, 50)
]

describe('champions.mjs import, join, score', () => {
  test('ranks against the channel median, joins settings, and lists what 2+ champions share', (t) => {
    const dir = project(t)
    write(dir, 'in/metrics.json', { data: EIGHT, pagination: { nextCursor: null } })
    let r = champions(['import', 'in/metrics.json', '--kind', 'zernio', '--dir', C], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /8 rows/)
    r = champions(['join', '--dir', C], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /3 matched/)
    const joined = readJson(dir, `${C}/joined.json`)
    const fast = joined.rows.find((x) => x.id === ID(1))
    assert.equal(fast.made.settings.pace, 5)
    assert.equal(fast.made.title.number, true)
    assert.equal(fast.made.thumbs.winner, 'A')
    assert.equal(fast.made.timeline.slidesPerMin, 12)
    assert.equal(fast.topic.main_keyword, 'prompt cost')
    assert.equal(joined.rows.find((x) => x.id === ID(7)).external, true)

    r = champions(['score', '--dir', C], dir)
    assert.equal(r.code, 0, r.stderr)
    const g = readJson(dir, `${C}/scored.json`).groups[0]
    assert.equal(g.platform, 'youtube')
    assert.equal(g.format, 'long')
    assert.equal(g.basis, 'views a day')
    assert.equal(g.early, false)
    const label = (id) => g.rows.find((x) => x.id === id).label
    assert.equal(label(ID(1)), 'champion')
    assert.equal(label(ID(2)), 'champion')
    assert.equal(label(ID(5)), null)
    assert.equal(label(ID(8)), 'laggard')
    const shared = g.contrast.map((c) => `${c.setting}=${c.value} ${c.champions} ${c.laggards}`)
    assert.ok(shared.includes('preset=kinetic-type 2/2 0/1'), shared.join('; '))
    assert.ok(shared.includes('pace=5 2/2 0/1'), shared.join('; '))
    assert.ok(!shared.some((s) => s.startsWith('voice=')), 'the champions used different voices')
    const sheet = read(dir, `${C}/sheet.md`)
    assert.match(sheet, /★/)
    assert.match(sheet, /a correlation to test, not a cause/)
    assert.ok(existsSync(join(dir, C, 'candidates.json')))
  })

  test('fewer than 6 videos is an early read: no conclusions about settings', (t) => {
    const dir = project(t)
    write(dir, 'in/m.json', [zrow(ID(1), 90000, 60), zrow(ID(2), 60000, 50), zrow(ID(8), 1000, 50)])
    champions(['import', 'in/m.json', '--kind', 'zernio', '--dir', C], dir)
    champions(['join', '--dir', C], dir)
    const r = champions(['score', '--dir', C], dir)
    assert.match(r.stdout, /early read/)
    const g = readJson(dir, `${C}/scored.json`).groups[0]
    assert.equal(g.early, true)
    assert.deepEqual(g.contrast, [])
  })

  test('leaves out videos younger than minAgeDays, and ranks Shorts apart from long videos', (t) => {
    const dir = project(t)
    write(dir, 'in/m.json', [
      ...EIGHT,
      zrow('short000001', 5000, 20, { duration: 45 }),
      zrow('young000001', 5000, 2)
    ])
    champions(['import', 'in/m.json', '--kind', 'zernio', '--dir', C], dir)
    champions(['join', '--dir', C], dir)
    champions(['score', '--dir', C], dir)
    const groups = readJson(dir, `${C}/scored.json`).groups
    assert.deepEqual(
      groups.map((x) => `${x.platform}/${x.format}/${x.n}`),
      ['youtube/long/8', 'youtube/short/1']
    )
    assert.equal(groups[0].young, 1)
  })

  test('imports a trend scan file, keeping only your channel', (t) => {
    const dir = project(t)
    write(dir, 'in/raw.json', {
      rows: [
        {
          id: ID(1),
          handle: '@mychannel',
          title: 'Mine',
          views: 100,
          publishedAt: ago(30),
          durationS: 600
        },
        { id: 'other000001', handle: '@someone', title: 'Theirs', views: 9, publishedAt: ago(30) }
      ]
    })
    const r = champions(['import', 'in/raw.json', '--kind', 'trends', '--dir', C], dir)
    assert.equal(r.code, 0, r.stderr)
    const rows = readJson(dir, `${C}/raw/trends-raw.json`).rows
    assert.deepEqual(
      rows.map((x) => x.id),
      [ID(1)]
    )
  })

  test('merges sources: a value one lacks is taken from another', (t) => {
    const dir = project(t)
    write(dir, 'in/m.json', [zrow(ID(1), 90000, 60)])
    write(
      dir,
      'in/studio.csv',
      [
        'Content,Video title,Video publish time,Duration,Views,Impressions,Impressions click-through rate (%),Average view duration,Average percentage viewed (%)',
        'Total,,,,95000,1000000,5.1,,',
        `${ID(1)},Title,Jan 1 2026,600,95000,800000,6.4,4:05,41.2`
      ].join('\n')
    )
    champions(['import', 'in/m.json', '--kind', 'zernio', '--dir', C], dir)
    const r = champions(['import', 'in/studio.csv', '--kind', 'studio', '--dir', C], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /1 rows/)
    champions(['join', '--dir', C], dir)
    const v = readJson(dir, `${C}/joined.json`).rows[0]
    assert.equal(v.views, 90000, 'the first source wins')
    assert.equal(v.ctr, 6.4)
    assert.equal(v.watchSeconds, 245)
    assert.equal(v.avgViewPct, 41.2)
    assert.deepEqual(v.sources, ['zernio', 'studio'])
  })

  test('an unknown --kind and a missing file stop with a message', (t) => {
    const dir = project(t)
    assert.equal(champions(['import', 'x.json', '--kind', 'nope'], dir).code, 2)
    assert.equal(champions(['import', 'missing.json', '--kind', 'zernio'], dir).code, 1)
    assert.equal(champions(['join', '--dir', C], dir).code, 1)
  })
})

describe('champions.mjs fetch (stubbed Zernio)', () => {
  // v2 /metrics/insights by day: one row per day, the numbers under `metrics`
  const daily = Array.from({ length: 30 }, (_, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, '0')}`,
    metrics: { views: 100, averageViewPercentage: i < 15 ? 40 : 50, subscribersGained: 1 }
  }))
  const STUB = (metrics, dailyStatus = 200) =>
    JSON.stringify([
      ['/profiles', 200, { data: [{ id: 'p1', name: 'Main', isDefault: true }] }],
      ['/metrics/posts', 200, metrics],
      [
        '/metrics/insights',
        dailyStatus,
        dailyStatus === 200
          ? { data: daily, pagination: { nextCursor: null, hasMore: false }, meta: {} }
          : { error: { code: 'payment_required', type: 'payment_error', message: 'x' } }
      ]
    ])

  test('reads post metrics, then each old-enough YouTube video’s first 30 days', (t) => {
    const dir = project(t)
    const log = join(dir, 'fetch.log')
    const r = champions(['fetch', '--dir', C, '--platforms', 'youtube'], dir, {
      stub: true,
      env: {
        ZERNIO_API_KEY: 'test-key',
        FETCH_LOG: log,
        FETCH_STUB: STUB({
          data: [zrow(ID(1), 90000, 60), zrow(ID(2), 500, 10)],
          pagination: { nextCursor: null }
        })
      }
    })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /2 posts \(youtube 2\), 1 with their first 30 days/)
    const rows = readJson(dir, `${C}/raw/zernio.json`).rows
    const old = rows.find((x) => x.id === ID(1))
    assert.equal(old.views30d, 3000)
    assert.equal(old.avgViewPct30d, 45)
    assert.equal(old.subsGained30d, 30)
    assert.equal(rows.find((x) => x.id === ID(2)).views30d, null, 'too young for 30 days')
    const calls = read(dir, 'fetch.log')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    assert.ok(
      calls.some(
        (c) => c.url.includes('api.zernio.com/v2/metrics/posts') && c.url.includes('profileId=p1')
      )
    )
    const day = calls.find((c) => c.url.includes('/metrics/insights'))
    assert.match(
      day.url,
      /api\.zernio\.com\/v2\/metrics\/insights\?accountId=acc-yt&platformPostId=vid00000001&granularity=day/
    )
    assert.ok(
      calls.every((c) => !c.url.includes('/api/v1')),
      'nothing on v1'
    )
    assert.ok(calls.every((c) => c.headers.authorization === 'Bearer test-key'))
    assert.ok(!r.stdout.includes('test-key'), 'the key is never printed')
  })

  test('a metric name Zernio refuses: asks again with its default metrics', (t) => {
    const dir = project(t)
    const r = champions(['fetch', '--dir', C, '--platforms', 'youtube'], dir, {
      stub: true,
      env: {
        ZERNIO_API_KEY: 'k',
        FETCH_STUB: JSON.stringify([
          ['/profiles', 200, { data: [{ id: 'p1', name: 'Main' }] }],
          [
            '/metrics/posts',
            200,
            { data: [zrow(ID(1), 90000, 60)], pagination: { nextCursor: null } }
          ],
          [
            'metrics=views%2C',
            400,
            { error: { code: 'invalid_parameter', message: 'unknown metric' } }
          ],
          [
            '/metrics/insights',
            200,
            { data: daily.map((d) => ({ date: d.date, metrics: { views: 100 } })) }
          ]
        ])
      }
    })
    assert.equal(r.code, 0, r.stderr)
    const v = readJson(dir, `${C}/raw/zernio.json`).rows[0]
    assert.equal(v.views30d, 3000)
    assert.equal(v.avgViewPct30d, null, 'not given, not guessed')
  })

  test('a 402 on daily views keeps the post metrics and says why the 30-day columns stay empty', (t) => {
    const dir = project(t)
    const r = champions(['fetch', '--dir', C, '--platforms', 'youtube'], dir, {
      stub: true,
      env: {
        ZERNIO_API_KEY: 'k',
        FETCH_STUB: STUB({ data: [zrow(ID(1), 90000, 60)], pagination: { nextCursor: null } }, 402)
      }
    })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /daily views stopped after 0 videos: HTTP 402/)
    assert.equal(readJson(dir, `${C}/raw/zernio.json`).rows.length, 1)
  })

  test('a 402 on post metrics stops with the analytics hint', (t) => {
    const dir = project(t)
    const r = champions(['fetch', '--dir', C, '--platforms', 'youtube'], dir, {
      stub: true,
      env: {
        ZERNIO_API_KEY: 'k',
        FETCH_STUB: JSON.stringify([
          ['/profiles', 200, { data: [{ id: 'p1', name: 'Main' }] }],
          ['/metrics/posts', 402, { error: { code: 'payment_required', message: 'x' } }]
        ])
      }
    })
    assert.equal(r.code, 2)
    assert.match(r.stderr, /HTTP 402 \(payment_required\).*analytics/)
  })

  test('no key: says what else works, and a dry run calls nothing', (t) => {
    const dir = project(t)
    const r = champions(['fetch', '--dir', C], dir, { stub: true })
    assert.equal(r.code, 1)
    assert.match(r.stderr, /no ZERNIO_API_KEY.*YOUTUBE_API_KEY/)
    const log = join(dir, 'fetch.log')
    const d = champions(['fetch', '--dry-run'], dir, { stub: true, env: { FETCH_LOG: log } })
    assert.equal(d.code, 0)
    assert.match(d.stdout, /key: missing/)
    assert.ok(!existsSync(log), 'no request in a dry run')
  })
})

describe('champions.mjs fill', () => {
  const numbers = (dir) =>
    write(dir, `${C}/raw/zernio.json`, {
      rows: [
        {
          platform: 'youtube',
          id: ID(1),
          publishedAt: ago(60),
          views: 90000,
          views30d: 3000,
          avgViewPct30d: 45,
          subsGained30d: 30,
          sources: ['zernio']
        },
        {
          platform: 'youtube',
          id: ID(2),
          publishedAt: ago(20),
          views: 500,
          views30d: 400,
          sources: ['zernio']
        },
        {
          platform: 'youtube',
          id: ID(8),
          publishedAt: ago(60),
          views: 1000,
          views30d: 999,
          ctr: 3.2,
          sources: ['zernio']
        }
      ]
    })

  test('a dry run lists the cells; fill writes only what a source gave, never over a filled cell', (t) => {
    const dir = project(t)
    numbers(dir)
    const before = read(dir, 'youtube-topics.csv')
    let r = champions(['fill', '--dir', C, '--dry-run'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /yt-001 views_30d: \(empty\) → 3000/)
    assert.equal(read(dir, 'youtube-topics.csv'), before)

    r = champions(['fill', '--dir', C], dir)
    assert.equal(r.code, 0, r.stderr)
    const csv = read(dir, 'youtube-topics.csv')
    assert.match(csv, /,3000,,45,30,/)
    assert.ok(!/yt-002.*,400,/.test(csv), 'a video younger than 33 days gets no 30-day numbers')
    assert.match(csv, /yt-003.*,123,3\.2,,,keep me/, 'a filled cell is kept; ctr is added')
  })

  test('--overwrite replaces filled cells; CRLF sheets keep CRLF', (t) => {
    const crlf =
      [
        TOPICS_HEADER,
        `yt-003,long,How it works,published,Caching 2,Overview,caching overview,,https://www.youtube.com/watch?v=${ID(8)},,123,,,,`
      ].join('\r\n') + '\r\n'
    const dir = project(t, { topics: crlf })
    numbers(dir)
    const r = champions(['fill', '--dir', C, '--overwrite'], dir)
    assert.equal(r.code, 0, r.stderr)
    const csv = read(dir, 'youtube-topics.csv')
    assert.match(csv, /,999,3\.2,/)
    assert.ok(csv.includes('\r\n') && !/[^\r]\n/.test(csv))
  })
})

describe('trends.mjs ideas from a channel review', () => {
  test('notes say "channel review" with the champion behind each idea', (t) => {
    const dir = project(t)
    write(dir, 'videos/.champions/2026-12-08/candidates.json', {
      rows: [
        {
          id: ID(1),
          url: `https://www.youtube.com/watch?v=${ID(1)}`,
          views: 90000,
          outlier: 4.1,
          outlierBasis: 'channel median'
        }
      ]
    })
    write(dir, 'videos/.champions/2026-12-08/ideas.json', [
      {
        format: 'long',
        category: 'Hacks',
        topic: 'Batch API savings',
        title: '5 batch tricks that halve the bill',
        main_keyword: 'batch api',
        evidence: [ID(1)]
      }
    ])
    const r = run('trends.mjs', ['ideas', '--dir', 'videos/.champions/2026-12-08'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    assert.match(
      read(dir, 'youtube-topics.csv'),
      /channel review 2026-12-08: https:\/\/www\.youtube\.com\/watch\?v=vid00000001 \(90k views, 4\.1× its channel median\)/
    )
  })
})
