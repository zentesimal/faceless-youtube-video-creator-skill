// scripts/competition.mjs: who owns a topic's search results (SKILL.md §2, style.json competition: on).
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { strength, verdict } from '../scripts/competition.mjs'
import { run, tmpProject } from './helpers.mjs'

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
})
