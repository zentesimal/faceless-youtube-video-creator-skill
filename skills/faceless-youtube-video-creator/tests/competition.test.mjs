// scripts/competition.mjs: who owns a topic's search results (SKILL.md §2, style.json competition: on).
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import {
  competitionSection,
  mergeReports,
  strength,
  verdict,
  withCompetition
} from '../scripts/competition.mjs'
import { read, readJson, run, tmpProject, write } from './helpers.mjs'

const NOW = Date.parse('2026-12-01T00:00:00Z')
const row = (subscribers, views, publishedAt) => ({ subscribers, views, publishedAt })
const RECENT = '2026-10-01T00:00:00Z'
const OLD = '2023-01-01T00:00:00Z'

describe('competition.mjs: the verdict', () => {
  test('a big channel or an old video with many views is strong', () => {
    assert.equal(strength(row(250000, 900, RECENT), { now: NOW }), true)
    assert.equal(strength(row(3000, 400000, OLD), { now: NOW }), true)
    assert.equal(strength(row(3000, 400000, RECENT), { now: NOW }), false)
    assert.equal(strength(row(null, null, null), { now: NOW }), null)
  })

  test('owned, contested, open and unknown', () => {
    const big = row(500000, 1000, RECENT)
    const small = row(2000, 5000, RECENT)
    const opts = { now: NOW }
    assert.equal(verdict([big, big, big, big, small], opts).verdict, 'owned')
    assert.equal(verdict([big, big, small, small, small], opts).verdict, 'contested')
    assert.equal(verdict([big, small, small, small, small], opts).verdict, 'open')
    const none = row(null, null, null)
    assert.equal(verdict([big, none, none, none, none], opts).verdict, 'unknown')
  })

  test('--big moves the line', () => {
    const mid = row(50000, 1000, RECENT)
    assert.equal(verdict([mid, mid, mid, mid, mid], { now: NOW }).verdict, 'open')
    assert.equal(verdict([mid, mid, mid, mid, mid], { now: NOW, big: 40000 }).verdict, 'owned')
  })
})

describe('competition.mjs: the CLI', () => {
  test('check: searches, reads the videos and channels, and says who owns it', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const ids = ['a', 'b', 'c', 'd', 'e']
    const stub = [
      ['youtube/v3/search', 200, { items: ids.map((id) => ({ id: { videoId: id } })) }],
      [
        'youtube/v3/videos',
        200,
        {
          items: ids.map((id, i) => ({
            id,
            snippet: {
              channelId: `ch${i}`,
              channelTitle: `Channel ${i}`,
              title: `Video ${id}`,
              publishedAt: RECENT
            },
            statistics: { viewCount: '1000' }
          }))
        }
      ],
      [
        'youtube/v3/channels',
        200,
        {
          items: ids.map((_, i) => ({
            id: `ch${i}`,
            statistics: { subscriberCount: i < 4 ? '900000' : '1200' }
          }))
        }
      ]
    ]
    const r = run('competition.mjs', ['check', 'prompt caching', '--json'], {
      cwd: dir,
      stub: true,
      env: { YOUTUBE_API_KEY: 'yt-test', FETCH_STUB: JSON.stringify(stub) }
    })
    assert.equal(r.code, 0, r.stderr)
    const [res] = r.json()
    assert.equal(res.query, 'prompt caching')
    assert.equal(res.verdict, 'owned')
    assert.equal(res.strong, 4)
    assert.equal(res.results[0].channel, 'Channel 0')
  })

  test('check without a key points at import; --dry-run needs none and costs nothing', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const r = run('competition.mjs', ['check', 'prompt caching'], { cwd: dir })
    assert.equal(r.code, 2)
    assert.match(r.stderr, /no YOUTUBE_API_KEY.*import/)
    const dry = run('competition.mjs', ['check', 'a', 'b', '--dry-run'], { cwd: dir })
    assert.equal(dry.code, 0, dry.stderr)
    assert.match(dry.stdout, /≈ 204 quota units for 2 phrases/)
    assert.doesNotMatch(dry.stdout, /yt-test/)
  })

  test("import: a YouTube tool's saved search", (t) => {
    const rows = [
      { text: 'A', author_name: 'Small', author_followers: 900, views: 300, created_at: RECENT },
      { text: 'B', author_name: 'Small 2', author_followers: 1500, views: 800, created_at: RECENT },
      { text: 'C', author_name: 'Big', author_followers: 2000000, views: 9000, created_at: RECENT },
      { text: 'D', author_name: 'Tiny', author_followers: 40, views: 90, created_at: RECENT }
    ]
    const dir = tmpProject({ 'faceless-youtube.config.json': {}, 'search.json': { rows } }, t)
    const r = run('competition.mjs', ['import', 'search.json', '--query', 'prompt caching'], {
      cwd: dir
    })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /"prompt caching": OPEN \(1 of 4 strong\)/)
    const noQuery = run('competition.mjs', ['import', 'search.json'], { cwd: dir })
    assert.equal(noQuery.code, 2)
  })

  test('--save keeps the verdicts per phrase and writes them in brief.md; brief writes them again', (t) => {
    const W = 'videos/2026-12-27-stale-bread'
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'search.json': {
          rows: [
            {
              text: 'A',
              author_name: 'Small',
              author_followers: 900,
              views: 300,
              created_at: RECENT
            },
            {
              text: 'B',
              author_name: 'Big',
              author_followers: 2000000,
              views: 9000,
              created_at: RECENT
            },
            { text: 'C', author_name: 'Tiny', author_followers: 40, views: 90, created_at: RECENT }
          ]
        },
        [`${W}/style.json`]: {}
      },
      t
    )
    let r = run(
      'competition.mjs',
      ['import', 'search.json', '--query', 'stale bread', '--save', W],
      {
        cwd: dir
      }
    )
    assert.equal(r.code, 0, r.stderr)
    let data = readJson(dir, `${W}/competition.json`)
    assert.deepEqual(
      data.phrases.map((p) => [p.query, p.verdict]),
      [['stale bread', 'open']]
    )
    r = run('competition.mjs', ['import', 'search.json', '--query', 'bread', '--save', W], {
      cwd: dir
    })
    assert.equal(r.code, 0, r.stderr)
    r = run('competition.mjs', ['import', 'search.json', '--query', 'stale bread', '--save', W], {
      cwd: dir
    })
    data = readJson(dir, `${W}/competition.json`)
    assert.deepEqual(
      data.phrases.map((p) => p.query),
      ['bread', 'stale bread'],
      'a phrase checked again replaces its old verdict'
    )

    r = run('competition.mjs', ['brief', W], { cwd: dir })
    assert.equal(r.code, 1, 'no brief.md yet')
    const brief = '## Outline\n\n- **Promise:** x\n\n## Topic\n\nStale bread.\n'
    write(dir, `${W}/brief.md`, brief)
    r = run('competition.mjs', ['brief', W], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    let md = read(dir, `${W}/brief.md`)
    assert.ok(md.startsWith(brief.trimEnd()))
    assert.match(md, /## Competition\n\nWho holds YouTube's top results/)
    assert.match(md, /- "stale bread": open \(1 of 3 strong\)\. Few strong results/)
    run('competition.mjs', ['brief', W], { cwd: dir })
    md = read(dir, `${W}/brief.md`)
    assert.equal(md.match(/## Competition/g).length, 1, 'written once')

    r = run('competition.mjs', ['import', 'search.json', '--query', 'x', '--save', 'videos/nope'], {
      cwd: dir
    })
    assert.equal(r.code, 2)
  })

  test('YOUTUBE_API_BASE sends the calls to a stand-in, and the key stays out of the output', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const log = join(mkdtempSync(join(tmpdir(), 'comp-log-')), 'fetch.log')
    const stub = [['127.0.0.1:9/yt/search', 200, { items: [] }]]
    const r = run('competition.mjs', ['check', 'bread', '--json'], {
      cwd: dir,
      stub: true,
      env: {
        YOUTUBE_API_KEY: 'yt-secret',
        YOUTUBE_API_BASE: 'http://127.0.0.1:9/yt/',
        FETCH_STUB: JSON.stringify(stub),
        FETCH_LOG: log
      }
    })
    assert.equal(r.code, 0, r.stderr)
    const calls = readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    assert.match(calls[0].url, /^http:\/\/127\.0\.0\.1:9\/yt\/search\?/)
    assert.equal(r.json()[0].verdict, 'unknown')
    assert.ok(!r.stdout.includes('yt-secret') && !r.stderr.includes('yt-secret'))
  })
})

describe('competition.mjs: the brief section', () => {
  const report = (query, v, strong, of) => ({ query, verdict: v, strong, known: of, of, why: null })

  test('merges by phrase and writes one line per phrase', () => {
    const first = mergeReports(null, [report('a', 'owned', 4, 5)], { at: '2026-12-01T00:00:00Z' })
    const next = mergeReports(first, [report('b', 'open', 0, 5), report('a', 'contested', 2, 5)], {
      at: '2026-12-02T00:00:00Z'
    })
    assert.deepEqual(
      next.phrases.map((p) => [p.query, p.verdict]),
      [
        ['b', 'open'],
        ['a', 'contested']
      ]
    )
    const section = competitionSection(next)
    assert.match(section, /checked 2026-12-02/)
    assert.match(section, /- "a": contested \(2 of 5 strong\)\. Some room/)
  })

  test('replaces an earlier section in place, or adds one at the end', () => {
    const data = mergeReports(null, [report('a', 'open', 1, 5)])
    const md = '## Outline\n\nx\n\n## Competition\n\nold\n\n## Facts to verify\n\ny\n'
    const out = withCompetition(md, data)
    assert.ok(out.indexOf('## Competition') < out.indexOf('## Facts to verify'))
    assert.doesNotMatch(out, /\nold\n/)
    assert.match(withCompetition('## Outline\n\nx\n', data), /x\n\n## Competition\n/)
  })
})
