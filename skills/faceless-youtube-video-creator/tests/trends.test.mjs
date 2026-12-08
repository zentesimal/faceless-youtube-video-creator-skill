// scripts/trends.mjs, the offline steps of a trend scan (score, diff, ideas): run as the CLI, in a temp project,
// from hand-written raw data. `fetch` only runs as a dry run, through a stubbed fetch that answers nothing.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { read, readJson, run, tmpProject, write } from './helpers.mjs'

const DAY = 86400000
const ago = (days) => new Date(Date.now() - days * DAY).toISOString()
const trends = (args, cwd, opts = {}) => run('trends.mjs', args, { cwd, ...opts })
const video = (id, o) => ({
  id,
  url: `https://www.youtube.com/watch?v=${id}`,
  title: `Video ${id}`,
  ...o
})

describe('trends.mjs score', () => {
  const project = (t) =>
    tmpProject(
      {
        'faceless-youtube.config.json': {},
        'channel/trends.json': { keywords: ['prompts'], exclude: ['compilation'], minViews: 5000 },
        'scan/raw/a.json': {
          source: 'test',
          channels: {
            '@big': {
              handle: 'big',
              subscribers: 100000,
              medianViews: { all: 20000, short: 10000, long: 40000 }
            },
            '@small': { handle: 'small', subscribers: 500 }
          },
          rows: [
            video('short1', { handle: '@big', views: 50000, publishedAt: ago(10), durationS: 60 }),
            video('long1', { handle: '@small', views: 20000, publishedAt: ago(5), durationS: 600 }),
            video('xl1', { handle: '@big', views: 90000, publishedAt: ago(5), durationS: 4000 }),
            video('low1', { handle: '@big', views: 100, publishedAt: ago(5), durationS: 60 }),
            video('comp1', {
              handle: '@big',
              title: 'Best of: a compilation',
              views: 80000,
              publishedAt: ago(5),
              durationS: 600
            }),
            video('unsized1', {
              handle: '@nobody',
              views: 9000,
              publishedAt: ago(3),
              durationS: 45
            })
          ]
        },
        // the same video from a second source, with an exact count: the higher views win
        'scan/raw/b.json': {
          source: 'other',
          rows: [video('short1', { handle: '@big', views: 60000, durationS: 60 })]
        }
      },
      t
    )

  test('scores views a day and the outlier against the channel median, else subscribers', (t) => {
    const dir = project(t)
    const r = trends(['score', '--dir', 'scan'], dir)
    assert.equal(r.code, 0, r.stderr)
    const c = readJson(dir, 'scan/candidates.json')
    const row = (id) => c.rows.find((x) => x.id === id)

    assert.deepEqual(c.sources, { test: 6, other: 1 })
    assert.equal(row('short1').views, 60000)
    assert.equal(row('short1').format, 'short')
    assert.equal(row('short1').viewsPerDay, 6000)
    assert.equal(row('short1').outlier, 6, '60,000 ÷ the channel short median 10,000')
    assert.equal(row('short1').outlierBasis, 'channel median')

    assert.equal(row('long1').format, 'long')
    assert.equal(row('long1').viewsPerDay, 4000)
    assert.equal(row('long1').outlier, 20, '20,000 ÷ max(500 subscribers, 1,000)')
    assert.equal(row('long1').outlierBasis, 'subscribers')

    assert.equal(row('xl1').format, 'xl')
    assert.equal(row('unsized1').outlier, null)
    assert.equal(row('low1'), undefined, 'under minViews')
    assert.equal(row('comp1'), undefined, 'excluded by the watchlist')
    assert.equal(c.counts.belowMin, 1)
    assert.equal(c.counts.excluded, 1)
    assert.equal(c.counts.xl, 1)

    const sheet = read(dir, 'scan/sheet.md')
    assert.match(sheet, /## Shorts: outliers/)
    assert.match(sheet, /## Long videos: fastest \(views a day\)/)
    assert.match(sheet, /## Channels to size[\s\S]*@nobody/)
  })

  test('--min-views overrides the watchlist', (t) => {
    const dir = project(t)
    assert.equal(trends(['score', '--dir', 'scan', '--min-views', '50'], dir).code, 0)
    const c = readJson(dir, 'scan/candidates.json')
    assert.ok(c.rows.some((x) => x.id === 'low1'))
  })

  test('no raw data: exit 1 with what to do', (t) => {
    const r = trends(['score', '--dir', 'empty'], tmpProject({}, t))
    assert.equal(r.code, 1)
    assert.match(r.stderr, /no raw data/)
  })
})

describe('trends.mjs diff', () => {
  const asOf = (d) => `2026-01-${String(d).padStart(2, '0')}T12:00:00.000Z`
  const row = (id, views, viewsPerDay) =>
    video(id, { format: 'short', outlier: 2, views, viewsPerDay, durationS: 60 })
  const project = (t) =>
    tmpProject(
      {
        'faceless-youtube.config.json': {},
        'videos/.trends/2026-01-01/candidates.json': {
          asOf: asOf(1),
          rows: [row('steady', 5000, 500), row('rising', 10000, 1000), row('faded', 9000, 900)]
        },
        'videos/.trends/2026-01-08/candidates.json': {
          asOf: asOf(8),
          rows: [row('steady', 5700, 500), row('rising', 31000, 1500), row('new1', 20000, 4000)]
        }
      },
      t
    )

  test('fresh, accelerating and dropped since the previous scan', (t) => {
    const dir = project(t)
    const r = trends(['diff', '--dir', 'videos/.trends/2026-01-08'], dir)
    assert.equal(r.code, 0, r.stderr)
    const d = readJson(dir, 'videos/.trends/2026-01-08/diff.json')
    assert.equal(d.days, 7)
    assert.deepEqual(d.fresh, ['new1'])
    // rising: (31,000 − 10,000) ÷ 7 days = 3,000 a day, 3× its 1,000 a day before; steady: 100 a day
    assert.deepEqual(d.accelerating, [{ id: 'rising', recentPerDay: 3000, ratio: 3 }])
    assert.deepEqual(d.gone, ['faded'])
    assert.match(
      read(dir, 'videos/.trends/2026-01-08/sheet.md'),
      /## Since the last scan \(2026-01-01, 7.0 days ago\)/
    )
  })

  test('diffing again replaces the section instead of adding a second one', (t) => {
    const dir = project(t)
    const T = 'videos/.trends/2026-01-08'
    write(dir, `${T}/sheet.md`, '# Trend scan\n\nthe table\n')
    trends(['diff', '--dir', T], dir)
    trends(['diff', '--dir', T], dir)
    const sheet = read(dir, `${T}/sheet.md`)
    assert.equal(sheet.match(/## Since the last scan/g).length, 1)
    assert.match(sheet, /^# Trend scan\n\nthe table\n/)
  })

  test('the first scan has nothing to compare with', (t) => {
    const dir = project(t)
    const r = trends(['diff', '--dir', 'videos/.trends/2026-01-01'], dir)
    assert.equal(r.code, 0)
    assert.match(r.stdout, /first scan: nothing to compare with yet/)
  })
})

describe('trends.mjs ideas', () => {
  const HEADER = 'id,status,format,category,category_slug,topic,title,main_keyword,notes'
  const SHEET = [
    HEADER,
    'yt-001,published,long,Prompting,prompting,Prompt habits,Two prompt habits that double your answers,prompt tips,',
    'yt-007,idea,short,Prompting,prompting,Context windows,Why ChatGPT forgets your chat,context window,'
  ]
  const IDEAS = [
    { format: 'long', title: 'Ten prompt tricks', topic: 'Tricks', main_keyword: 'Prompt Tips' },
    {
      format: 'short',
      title: 'Why ChatGPT forgets your whole chat',
      topic: 'Memory',
      main_keyword: 'memory'
    },
    {
      format: 'long',
      category: 'Prompting',
      title: 'Make AI cite its sources',
      topic: 'Citations',
      main_keyword: 'ai citations',
      evidence: ['v1'],
      notes: 'Strong in two niches'
    },
    { format: 'short', title: 'Tokens in 30 seconds', topic: 'Tokens', main_keyword: 'tokens' },
    { format: 'reel', title: 'Something else', topic: 'Else' }
  ]
  const project = (t, sheet) =>
    tmpProject(
      {
        'faceless-youtube.config.json': {},
        'youtube-topics.csv': sheet,
        'scan/ideas.json': IDEAS,
        'scan/candidates.json': {
          asOf: new Date().toISOString(),
          rows: [video('v1', { views: 120000, outlier: 8, outlierBasis: 'channel median' })]
        }
      },
      t
    )

  test('appends new ideas with the next ids and skips near-duplicates', (t) => {
    const dir = project(t, SHEET.join('\n') + '\n')
    const r = trends(['ideas', '--dir', 'scan'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /skipped "Ten prompt tricks": too close to yt-001/)
    assert.match(r.stdout, /skipped "Why ChatGPT forgets your whole chat": too close to yt-007/)
    assert.match(r.stdout, /skipped "Something else": format must be long or short/)
    assert.match(r.stdout, /2 rows appended/)

    const lines = read(dir, 'youtube-topics.csv').trimEnd().split('\n')
    assert.equal(lines.length, 5)
    assert.match(
      lines[3],
      /^yt-008,idea,long,Prompting,prompting,Citations,Make AI cite its sources,ai citations,/
    )
    assert.match(
      lines[3],
      /trend scan scan: https:\/\/www.youtube.com\/watch\?v=v1 \(120k views, 8× its channel median\)\. Strong in two niches/
    )
    assert.match(lines[4], /^yt-009,idea,short,/)
  })

  test('--dry-run writes nothing', (t) => {
    const text = SHEET.join('\n') + '\n'
    const dir = project(t, text)
    const r = trends(['ideas', '--dir', 'scan', '--dry-run'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /dry run: 2 rows would be appended/)
    assert.equal(read(dir, 'youtube-topics.csv'), text)
  })

  // 0.8.2: rows used to be appended with LF to a sheet saved with CRLF (Excel, Google Sheets), mixing line endings
  test('a CRLF sheet stays CRLF (0.8.2)', (t) => {
    const dir = project(t, SHEET.join('\r\n') + '\r\n')
    assert.equal(trends(['ideas', '--dir', 'scan'], dir).code, 0)
    const out = read(dir, 'youtube-topics.csv')
    assert.doesNotMatch(out, /(?<!\r)\n/, 'every newline is CRLF')
    assert.equal(out.split('\r\n').filter(Boolean).length, 5)
  })

  test('an LF sheet stays LF', (t) => {
    const dir = project(t, SHEET.join('\n') + '\n')
    assert.equal(trends(['ideas', '--dir', 'scan'], dir).code, 0)
    assert.doesNotMatch(read(dir, 'youtube-topics.csv'), /\r/)
  })

  test('a sheet without a final newline gets the new rows on their own lines', (t) => {
    for (const eol of ['\n', '\r\n']) {
      const dir = project(t, SHEET.join(eol))
      assert.equal(trends(['ideas', '--dir', 'scan'], dir).code, 0)
      const out = read(dir, 'youtube-topics.csv')
      assert.ok(out.endsWith(eol))
      const rows = out.split(eol).filter(Boolean)
      assert.equal(rows.length, 5)
      assert.match(rows[2], /^yt-007,/)
      assert.match(rows[3], /^yt-008,/)
    }
  })
})

describe('trends.mjs fetch', () => {
  test('--dry-run lists the requests and never calls the network', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const log = join(dir, 'fetch.log')
    writeFileSync(log, '')
    const r = trends(['fetch', '--keywords', 'ai prompts', '--dry-run'], dir, {
      stub: true,
      env: { FETCH_LOG: log }
    })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /dry run: .*quota units/)
    assert.match(r.stdout, /search\?.*key=\*\*\*/)
    assert.equal(readFileSync(log, 'utf8'), '', 'no request was made')
  })

  test('--no-keywords lists only the channels (a channel review of your own uploads)', (t) => {
    const dir = tmpProject(
      { 'faceless-youtube.config.json': {}, 'channel/trends.json': { keywords: ['ai prompts'] } },
      t
    )
    const r = trends(['fetch', '--channels', '@me', '--no-keywords', '--dry-run'], dir, {
      stub: true
    })
    assert.equal(r.code, 0, r.stderr)
    assert.doesNotMatch(r.stdout, /search\?/)
    assert.match(r.stdout, /channels\?.*forHandle=%40me/)
  })

  test('without a key or a dry run it says how to get data', (t) => {
    const r = trends(['fetch', '--keywords', 'x'], tmpProject({}, t))
    assert.equal(r.code, 1)
    assert.match(r.stderr, /no YouTube API key/)
  })
})
