#!/usr/bin/env node
// Channel review (SKILL.md §11): your own videos' numbers, the champions (the videos that beat your channel's own
// median) and the laggards, joined to the settings each one was made with, and the 30-day columns of the topic sheet.
//
//   node champions.mjs sources [--json]                    # what can feed a review: keys, video folders, the
//                                                          # topic sheet, the latest trend scan (no network)
//   node champions.mjs fetch  [--dir C] [--days 365] [--platforms youtube,tiktok,instagram] [--profile <id>]
//                             [--max-daily 50] [--no-daily] [--dry-run]
//   node champions.mjs import [--dir C] <file>… --kind zernio|manifold|trends|studio [--handle @you]
//   node champions.mjs join   [--dir C]                    # each video → its folder's settings (joined.json)
//   node champions.mjs score  [--dir C] [--min-age 7]      # champions and laggards per platform and format
//   node champions.mjs fill   [--dir C] [--file <csv>] [--overwrite] [--dry-run]   # 30-day columns → topic sheet
//   node champions.mjs latest                              # the newest review folder and its report
//
// C (the review folder) defaults to today's folder in <workspace>/.champions/ (one folder per review).
// Your numbers, three ways, same rows after:
//   - fetch: Zernio with ZERNIO_API_KEY. Post metrics (API v2 /metrics/posts: every post of the profile, also the
//     ones not posted through Zernio) and, for YouTube, each video's first 30 days (/metrics/insights by day: views,
//     average view %, subscribers gained). Needs Zernio's analytics (included in usage plans; an add-on on older ones).
//   - import --kind zernio: the same /metrics/posts JSON, saved from the Zernio MCP. --kind manifold: a YouTube
//     tool's rows for your own channel ({id, url, text, views, likes, comments, created_at, duration_s}).
//     --kind trends: a trend scan's raw file (trends.mjs fetch with YOUTUBE_API_KEY), your channel's rows only.
//     --kind studio: a YouTube Studio export (Analytics › Advanced mode › Export › CSV): the only source of
//     impressions and click-through rate, which no API gives.
// Numbers a source doesn't give stay empty: nothing is estimated. No dependencies; the key is never printed.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readTable, stringify } from './csv.mjs'
import { env } from './env.mjs'
import { hasCuriosity, hasNumber, isDefinitional } from './packaging.mjs'
import { loadConfig } from './style.mjs'

const cfg = loadConfig()
const REVIEW = {
  minAgeDays: 7,
  windowDays: 365,
  maxDaily: 50,
  maxCredits: 25,
  ...(cfg.review || {})
}
const PLACES = {
  topics: cfg.at(cfg.paths.topics),
  reviews: join(cfg.workspace, '.champions'),
  trends: join(cfg.workspace, '.trends')
}
const V2 = 'https://api.zernio.com/v2'
const PLATFORMS = ['youtube', 'tiktok', 'instagram']
const SHORT_MAX = 180 // seconds: YouTube Shorts run up to 3 minutes
const DATA_DELAY = 3 // days: YouTube Analytics lags about 3 days
const DAY = 86400000

const args = process.argv.slice(2)
const cmd = args[0]
const flag = (name, d) => {
  const i = args.indexOf(name)
  return i < 0 ? d : (args[i + 1] ?? d)
}
const has = (name) => args.includes(name)
const VALUE_FLAGS = [
  '--dir',
  '--days',
  '--platforms',
  '--profile',
  '--max-daily',
  '--kind',
  '--handle',
  '--min-age',
  '--file'
]
const positional = args
  .slice(1)
  .filter((a, i, all) => !a.startsWith('--') && !VALUE_FLAGS.includes(all[i - 1]))
const today = new Intl.DateTimeFormat('en-CA').format(new Date())
const C = resolve(flag('--dir', join(PLACES.reviews, today)))
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const writeJson = (p, v) => (
  mkdirSync(dirname(p), { recursive: true }),
  writeFileSync(p, JSON.stringify(v, null, 2) + '\n')
)
const die = (msg, code = 2) => (console.error(`champions: ${msg}`), process.exit(code))
const n = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
const median = (xs) => {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b)
  return v.length
    ? v.length % 2
      ? v[(v.length - 1) / 2]
      : (v[v.length / 2 - 1] + v[v.length / 2]) / 2
    : null
}
const ratio = (x) =>
  x == null ? null : x < 1 ? Math.round(x * 100) / 100 : Math.round(x * 10) / 10
const fmt = (v) =>
  v == null
    ? '–'
    : v >= 1e6
      ? `${(v / 1e6).toFixed(1)}M`
      : v >= 1e3
        ? `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1)}k`
        : String(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10)
const ageDays = (iso) => (iso ? (Date.now() - Date.parse(iso)) / DAY : null)
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10)

/** The platform and the id of a post from its URL (YouTube, TikTok, Instagram), or null. */
function idFromUrl(url) {
  const u = String(url || '')
  let m = u.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/
  )
  if (m) return { platform: 'youtube', id: m[1] }
  m = u.match(/tiktok\.com\/.*\/video\/(\d+)/)
  if (m) return { platform: 'tiktok', id: m[1] }
  m = u.match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p)\/([\w-]+)/)
  if (m) return { platform: 'instagram', id: m[1] }
  return null
}
const keyOf = (r) => `${r.platform}:${r.id}`

/** long | short: TikTok and Instagram are short; YouTube by length, else by a /shorts/ URL or the folder it came from. */
function formatOf(r) {
  if (r.platform !== 'youtube') return 'short'
  if (r.durationS != null) return r.durationS <= SHORT_MAX ? 'short' : 'long'
  if (/\/shorts\//.test(r.url || '')) return 'short'
  return r.made?.kind || 'long'
}

// ---------- rows: one shape for every source ----------
const EMPTY = {
  platform: null,
  id: null,
  url: null,
  title: null,
  publishedAt: null,
  durationS: null,
  views: null,
  likes: null,
  comments: null,
  shares: null,
  saves: null,
  impressions: null,
  ctr: null,
  engagementRate: null,
  watchSeconds: null,
  completionRate: null,
  avgViewPct: null,
  views30d: null,
  avgViewPct30d: null,
  subsGained30d: null,
  external: null,
  accountId: null,
  sources: []
}
const row = (o, source) => ({ ...EMPTY, ...o, sources: [source] })

/** A Zernio v2 /metrics/posts row (PostMetricRow) → a row. Metric names follow Zernio's catalog; unknown = empty. */
function fromZernio(r) {
  const m = r.metrics || {}
  const post = r.post || {}
  const sample = Array.isArray(r.samples) ? r.samples.at(-1) : r.samples || {}
  const platform = String(r.platform || '').toLowerCase()
  const id = r.platformPostId || idFromUrl(r.platformPostUrl)?.id
  const pick = (...ks) => ks.map((k) => n(m[k])).find((v) => v != null) ?? null
  return row(
    {
      platform,
      id,
      url: r.platformPostUrl || null,
      title:
        String(post.content || '')
          .split('\n')[0]
          .slice(0, 200) || null,
      publishedAt: r.publishedAt || null,
      durationS: n(post.videoDurationSeconds),
      views: pick('views', 'videoViews', 'totalViews', 'plays'),
      likes: pick('likes', 'totalLikes'),
      comments: pick('comments', 'totalComments'),
      shares: pick('shares'),
      saves: pick('saves'),
      impressions: pick('impressions'),
      engagementRate: pick('engagementRate'),
      watchSeconds: n(sample?.watchSeconds) ?? pick('averageViewDuration', 'avgWatchTime'),
      completionRate: n(sample?.completionRate) ?? pick('completionRate'),
      avgViewPct: pick('averageViewPercentage'),
      external: r.postId == null,
      accountId: r.accountId || null
    },
    'zernio'
  )
}

/** A YouTube tool's row (Manifold and the like, trends.mjs's import shape) → a row. */
function fromToolRow(r) {
  return row(
    {
      platform: 'youtube',
      id: r.id,
      url: r.url || `https://www.youtube.com/watch?v=${r.id}`,
      title:
        String(r.text || r.title || '')
          .split('\n')[0]
          .slice(0, 200) || null,
      publishedAt: r.created_at || r.publishedAt || null,
      durationS: n(r.duration_s ?? r.durationS),
      views: n(r.views),
      likes: n(r.likes),
      comments: n(r.comments)
    },
    'youtube tool'
  )
}

const isoOrNull = (s) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : null)
const MMSS = (s) => {
  const parts = String(s).split(':').map(Number)
  return parts.some(Number.isNaN) ? n(s) : parts.reduce((a, b) => a * 60 + b, 0)
}
/** A YouTube Studio export (Table data.csv) → rows. Columns are matched by name; the Total row is skipped. */
function fromStudio(text) {
  const { header, rows } = readTable(text.replace(/^﻿/, ''))
  const col = (...needles) =>
    header.find((h) => needles.every((x) => h.toLowerCase().includes(x))) || null
  const c = {
    id: col('content') || col('video id'),
    title: col('video title') || col('title'),
    published: col('publish time') || col('published'),
    duration: col('duration'),
    views: header.find((h) => h.toLowerCase() === 'views') || null,
    impressions: header.find((h) => h.toLowerCase() === 'impressions') || null,
    ctr: col('click-through') || col('ctr'),
    avd: col('average view duration'),
    pct: col('average percentage viewed')
  }
  if (!c.id) die('not a YouTube Studio export: no "Content" (video id) column', 1)
  return rows
    .filter((r) => r[c.id] && !/^total$/i.test(r[c.id]))
    .map((r) =>
      row(
        {
          platform: 'youtube',
          id: r[c.id],
          url: `https://www.youtube.com/watch?v=${r[c.id]}`,
          title: c.title ? r[c.title] : null,
          publishedAt: c.published ? isoOrNull(r[c.published]) : null,
          durationS: c.duration ? n(r[c.duration]) : null,
          views: c.views ? n(r[c.views]) : null,
          impressions: c.impressions ? n(r[c.impressions]) : null,
          ctr: c.ctr ? n(String(r[c.ctr]).replace('%', '')) : null,
          watchSeconds: c.avd ? MMSS(r[c.avd]) : null,
          avgViewPct: c.pct ? n(String(r[c.pct]).replace('%', '')) : null
        },
        'studio'
      )
    )
}

// when two sources give the same number, the first in this order wins (Zernio reads the platforms' own analytics)
const SOURCE_ORDER = ['zernio', 'studio', 'trends', 'manifold']

/** Rows from every raw file in C/raw/, merged per platform and id: a value one source lacks is taken from another. */
function loadRows(dir) {
  const raw = join(dir, 'raw')
  const rank = (j) => {
    const i = SOURCE_ORDER.indexOf(j.source)
    return i < 0 ? SOURCE_ORDER.length : i
  }
  const files = (existsSync(raw) ? readdirSync(raw).filter((f) => f.endsWith('.json')) : [])
    .map((f) => ({ f, j: readJson(join(raw, f)) }))
    .sort((a, b) => rank(a.j) - rank(b.j) || a.f.localeCompare(b.f))
  const by = new Map()
  for (const { j } of files)
    for (const r of j.rows || []) {
      if (!r.platform || !r.id) continue
      const k = keyOf(r)
      const prev = by.get(k)
      if (!prev) {
        by.set(k, { ...EMPTY, ...r, sources: [...(r.sources || [])] })
        continue
      }
      for (const [field, v] of Object.entries(r))
        if (field === 'sources') prev.sources = [...new Set([...prev.sources, ...(v || [])])]
        else if (v != null && prev[field] == null) prev[field] = v
    }
  return { files: files.map((x) => x.f), rows: [...by.values()] }
}
const saveRaw = (name, source, rows, extra = {}) => {
  const p = join(C, 'raw', `${name}.json`)
  writeJson(p, { source, at: new Date().toISOString(), ...extra, rows })
  return p
}

// ---------- sources ----------
function videoFolders() {
  const ws = cfg.workspace
  if (!existsSync(ws)) return []
  return readdirSync(ws)
    .filter((d) => !d.startsWith('.') && existsSync(join(ws, d, 'style.json')))
    .map((d) => join(ws, d))
}
function latestTrendScan() {
  if (!existsSync(PLACES.trends)) return null
  const scans = readdirSync(PLACES.trends)
    .filter((d) => existsSync(join(PLACES.trends, d, 'candidates.json')))
    .sort()
  if (!scans.length) return null
  const dir = join(PLACES.trends, scans.at(-1))
  return {
    dir,
    ageDays: Math.floor(ageDays(statSync(join(dir, 'candidates.json')).mtime.toISOString()))
  }
}

if (cmd === 'sources') {
  const folders = videoFolders()
  const published = folders.filter((d) => existsSync(join(d, 'publish.json'))).length
  let topics = null
  if (existsSync(PLACES.topics)) {
    const { rows } = readTable(readFileSync(PLACES.topics, 'utf8'))
    topics = {
      file: PLACES.topics,
      rows: rows.length,
      withUrl: rows.filter((r) => r.youtube_url).length
    }
  }
  const trend = latestTrendScan()
  const out = {
    zernio: !!env('ZERNIO_API_KEY'),
    youtubeKey: !!env('YOUTUBE_API_KEY'),
    handle: cfg.identity.handle || null,
    videoFolders: folders.length,
    withPublishJson: published,
    topics,
    trendScan: trend,
    review: REVIEW,
    reviews: PLACES.reviews
  }
  if (has('--json')) {
    console.log(JSON.stringify(out, null, 2))
    process.exit(0)
  }
  const yes = (b) => (b ? 'yes' : 'no')
  console.log(
    [
      `Your numbers`,
      `  Zernio key (ZERNIO_API_KEY): ${yes(out.zernio)}${out.zernio ? ' → champions.mjs fetch' : ''}`,
      `  YouTube API key (YOUTUBE_API_KEY): ${yes(out.youtubeKey)}${out.youtubeKey ? ` → trends.mjs fetch --channels @${out.handle || '<your handle>'}, then import --kind trends` : ''}`,
      `  A Zernio or YouTube connector in the session: the agent checks its own tools (import --kind zernio | manifold)`,
      `  YouTube Studio export (impressions, CTR): only if the user exports it (import --kind studio)`,
      `Your settings`,
      `  video folders: ${out.videoFolders} (${out.withPublishJson} with publish.json)`,
      `  topic sheet: ${topics ? `${topics.rows} rows, ${topics.withUrl} with youtube_url (${topics.file})` : `none at ${PLACES.topics}`}`,
      `The niche`,
      `  latest trend scan: ${trend ? `${trend.dir} (${trend.ageDays} days old${trend.ageDays <= 7 ? ', reusable for free' : ', stale: a fresh one costs quota or credits'})` : 'none (the niche comparison then needs a YouTube connector, or uses the benchmark ranges only)'}`,
      `Limits: videos younger than ${REVIEW.minAgeDays} days are left out; paid calls stop at ${REVIEW.maxCredits} credits (config "review")`
    ].join('\n')
  )
  process.exit(0)
}

// ---------- fetch (Zernio) ----------
const HINTS = {
  401: 'the key was rejected (wrong, revoked or expired): create a new one in Zernio and replace ZERNIO_API_KEY',
  402: "Zernio's analytics aren't on for this account (older plans need the Analytics add-on), or a payment didn't go through: Zernio › Billing",
  403: "this key can't read analytics (or the plan doesn't include them)",
  412: 'Zernio has no YouTube Analytics permission for this channel: reconnect the YouTube account in Zernio',
  429: 'rate-limited by Zernio (or the shared YouTube quota ran out): wait and run fetch again'
}
async function zget(url, key) {
  let r
  try {
    r = await fetch(url, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(60000)
    })
  } catch (e) {
    die(
      `can't reach ${new URL(url).host} (${e.cause?.code || e.message}): offline, or blocked by a firewall`
    )
  }
  const text = await r.text()
  let data = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {}
  return { status: r.status, ok: r.ok, data, retryAfter: r.headers.get('retry-after') }
}
const zfail = (what, res) => {
  const e = res.data?.error
  const code = typeof e === 'object' ? e?.code : res.data?.code
  const msg = typeof e === 'object' ? e?.message : e || res.data?.message
  die(
    `Zernio ${what}: HTTP ${res.status}${code ? ` (${code})` : ''}. ${HINTS[res.status] || msg || ''}${res.retryAfter ? ` Retry after ${res.retryAfter} s.` : ''}`
  )
}
async function profileId(key) {
  const want =
    flag('--profile', null) ||
    env('ZERNIO_PROFILE_ID') ||
    cfg.integrations?.zernio?.profileId ||
    null
  const res = await zget(`${V2}/profiles?limit=100`, key)
  if (!res.ok) zfail('list profiles', res)
  const profiles = (res.data.data || res.data.profiles || []).map((x) => ({
    ...x,
    _id: x._id || x.id
  }))
  if (want) {
    const p = profiles.find((x) => x._id === want || x.name === want)
    if (!p)
      die(
        `no Zernio profile "${want}" (have: ${profiles.map((x) => `${x.name} ${x._id}`).join(', ') || 'none'})`
      )
    return p._id
  }
  if (profiles.length === 1) return profiles[0]._id
  const def = profiles.find((x) => x.isDefault)
  if (def) return def._id
  die(
    profiles.length
      ? `several Zernio profiles and none is the default: pass --profile <id> or set ZERNIO_PROFILE_ID`
      : 'no Zernio profile yet: create one and connect the channel in Zernio first'
  )
}

const DAILY_METRICS = 'views,averageViewPercentage,subscribersGained'
/** A video's first 30 days, day by day: views, average view % (weighted by views), subscribers gained. */
function firstMonth(daily = []) {
  const days = daily.filter((d) => d && d.date)
  if (!days.length) return {}
  const views = sum(days.map((d) => n(d.views) || 0))
  const weighted = days.filter((d) => n(d.averageViewPercentage) != null && n(d.views))
  const pct = weighted.length
    ? sum(weighted.map((d) => n(d.averageViewPercentage) * n(d.views))) /
      sum(weighted.map((d) => n(d.views)))
    : null
  const subs = days.some((d) => d.subscribersGained != null)
    ? sum(days.map((d) => n(d.subscribersGained) || 0))
    : null
  return {
    views30d: views,
    avgViewPct30d: pct == null ? null : Math.round(pct * 10) / 10,
    subsGained30d: subs
  }
}

if (cmd === 'fetch') {
  const key = env('ZERNIO_API_KEY')
  const days = Math.min(366, Number(flag('--days', REVIEW.windowDays)))
  const platforms = String(flag('--platforms', PLATFORMS.join(',')))
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  const maxDaily = has('--no-daily') ? 0 : Number(flag('--max-daily', REVIEW.maxDaily))
  const from = isoDay(Date.now() - days * DAY)
  const to = isoDay(Date.now())
  if (has('--dry-run')) {
    console.log(
      [
        `key: ${key ? 'found' : "missing (ZERNIO_API_KEY in the environment or the project's .env)"}`,
        `would read: ${V2}/metrics/posts?profileId=…&platform=<each of ${platforms.join(', ')}>&fromDate=${from}&toDate=${to}&include=post,samples (100 a page)`,
        maxDaily
          ? `then, for up to ${maxDaily} YouTube videos at least ${30 + DATA_DELAY} days old: ${V2}/metrics/insights?platformPostId=…&granularity=day (their first 30 days)`
          : 'no daily views (--no-daily)',
        `cost: Zernio analytics reads, no credits (rate limits apply). Writes ${join(C, 'raw', 'zernio.json')}`
      ].join('\n')
    )
    process.exit(0)
  }
  if (!key)
    die(
      "no ZERNIO_API_KEY: create one in Zernio (Settings › API keys) and set it in the environment or the project's .env. Without it: a Zernio or YouTube connector (import), or YOUTUBE_API_KEY (trends.mjs fetch, then import --kind trends)",
      1
    )
  const pid = await profileId(key)
  const rows = []
  const notes = []
  for (const platform of platforms) {
    let cursor = null
    for (let page = 0; page < 50; page++) {
      const qs = new URLSearchParams({
        profileId: pid,
        platform,
        fromDate: from,
        toDate: to,
        include: 'post,samples',
        limit: '100',
        ...(cursor ? { cursor } : {})
      })
      const res = await zget(`${V2}/metrics/posts?${qs}`, key)
      if (!res.ok) zfail(`post metrics (${platform})`, res)
      for (const r of res.data.data || []) {
        const x = fromZernio(r)
        if (x.id && PLATFORMS.includes(x.platform)) rows.push(x)
      }
      if (res.data.meta?.syncRequestedAccountIds?.length)
        notes.push(
          `${platform}: Zernio is refreshing numbers older than 90 minutes; run fetch again later for the newest`
        )
      cursor = res.data.pagination?.nextCursor || null
      if (!cursor) break
    }
  }
  // YouTube: the first 30 days of each video old enough (the newest first, up to --max-daily)
  const due = rows
    .filter(
      (r) => r.platform === 'youtube' && r.accountId && ageDays(r.publishedAt) >= 30 + DATA_DELAY
    )
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, maxDaily)
  let daily = 0
  // the names YouTube Analytics uses; if Zernio refuses the list (a name it doesn't know), its default metrics
  let metrics = DAILY_METRICS
  for (const r of due) {
    const start = Date.parse(r.publishedAt)
    const query = () =>
      new URLSearchParams({
        accountId: r.accountId,
        platformPostId: r.id,
        granularity: 'day',
        fromDate: isoDay(start),
        toDate: isoDay(start + 29 * DAY),
        ...(metrics ? { metrics } : {})
      })
    let res = await zget(`${V2}/metrics/insights?${query()}`, key)
    if (res.status === 400 && metrics) {
      metrics = null
      res = await zget(`${V2}/metrics/insights?${query()}`, key)
    }
    if (res.status === 404) continue
    if (!res.ok) {
      notes.push(
        `daily views stopped after ${daily} videos: HTTP ${res.status}. ${HINTS[res.status] || ''} The 30-day columns stay empty for the rest`
      )
      break
    }
    const days = (res.data.data || []).map((d) => ({ date: d.date, ...(d.metrics || {}) }))
    Object.assign(r, firstMonth(days))
    daily++
  }
  const p = saveRaw('zernio', 'zernio', rows, { profileId: pid, fromDate: from, toDate: to, notes })
  const per = Object.fromEntries(
    platforms.map((pf) => [pf, rows.filter((r) => r.platform === pf).length])
  )
  console.log(
    `${rows.length} posts (${Object.entries(per)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}), ${daily} with their first 30 days → ${p}`
  )
  for (const x of notes) console.log(`! ${x}`)
  process.exit(0)
}

// ---------- import ----------
if (cmd === 'import') {
  const kind = flag('--kind', null)
  if (!['zernio', 'manifold', 'trends', 'studio'].includes(kind))
    die('--kind zernio | manifold | trends | studio')
  if (!positional.length) die('import <file>… --kind …')
  const handle = String(flag('--handle', cfg.identity.handle || ''))
    .replace(/^.*\/@/, '')
    .replace(/^@/, '')
    .toLowerCase()
  for (const file of positional) {
    if (!existsSync(file)) die(`no file ${file}`, 1)
    const text = readFileSync(file, 'utf8')
    let rows
    if (kind === 'studio') rows = fromStudio(text)
    else {
      const j = JSON.parse(text)
      const list = Array.isArray(j) ? j : j.data || j.rows || j.videos || j.results || []
      if (kind === 'zernio') rows = list.map(fromZernio)
      else if (kind === 'manifold') rows = list.map(fromToolRow)
      else {
        if (!handle)
          die('--kind trends needs your channel: --handle @you, or identity.handle in the config')
        rows = list
          .filter(
            (r) =>
              String(r.handle || '')
                .replace(/^@/, '')
                .toLowerCase() === handle
          )
          .map((r) => fromToolRow({ ...r, created_at: r.publishedAt, duration_s: r.durationS }))
      }
    }
    rows = rows.filter((r) => r.id && PLATFORMS.includes(r.platform))
    const name = `${kind}-${basename(file).replace(/\.[^.]+$/, '')}`
    const p = saveRaw(name, kind, rows)
    console.log(`${rows.length} rows from ${file} → ${p}`)
    if (!rows.length && kind === 'trends')
      console.log(`! none of its rows are from @${handle}: is that your handle?`)
  }
  process.exit(0)
}

// ---------- join: each video → the folder it was made in ----------
const SETTING_KEYS = [
  'level',
  'minutes',
  'clickbait',
  'titles',
  'language',
  'mode',
  'illustrations',
  'preset',
  'pace',
  'voice',
  'animate',
  'captions',
  'sfx',
  'music',
  'imageMode',
  'generatedThumbs',
  'expressive',
  'camera'
]
const safeJson = (p) => {
  try {
    return existsSync(p) ? readJson(p) : null
  } catch {
    return null
  }
}
const words = (s) =>
  String(s || '')
    .split(/\s+/)
    .filter(Boolean).length

/** What a video folder (or a Short's folder inside it) says about how it was made. */
function made(folder, kind, parentStyle = {}, winner = null) {
  const style = { ...parentStyle, ...(safeJson(join(folder, 'style.json')) || {}) }
  const settings = Object.fromEntries(
    SETTING_KEYS.filter((k) => style[k] != null).map((k) => [
      k,
      k === 'music' ? (style.music && style.music !== 'off' ? 'on' : 'off') : style[k]
    ])
  )
  if (style.style === 'story' && !settings.preset) settings.preset = 'story'
  const yt = safeJson(join(folder, 'youtube.json')) || {}
  const title = yt.title || null
  const spec =
    safeJson(join(folder, 'thumbs', 'spec.json')) ||
    safeJson(join(folder, 'cover', 'spec.json')) ||
    {}
  const variants = Object.fromEntries(
    Object.entries(spec.variants || {}).map(([v, x]) => [
      v,
      { angle: x.angle || null, layout: x.layout || null, words: words(x.text) || null }
    ])
  )
  const tl =
    safeJson(join(folder, 'out', kind === 'short' ? 'short-timeline.json' : 'timeline.json')) ||
    null
  const durationS = tl?.total ?? null
  const slides = tl?.slides?.length ?? null
  return {
    folder,
    kind,
    settings,
    title: title
      ? {
          text: title,
          chars: title.length,
          number: hasNumber(title),
          curiosity: hasCuriosity(title),
          definitional: isDefinitional(title),
          question: /\?\s*$/.test(title)
        }
      : null,
    thumbs: Object.keys(variants).length ? { variants, winner } : null,
    timeline: durationS
      ? {
          durationS: Math.round(durationS),
          slides,
          slidesPerMin: slides ? Math.round((slides / durationS) * 600) / 10 : null
        }
      : null
  }
}

/** platform:id → {folder, kind, topic row}, from every publish.json and the topic sheet's youtube_url / video_folder. */
function folderIndex() {
  const index = new Map()
  const topicRows = existsSync(PLACES.topics)
    ? readTable(readFileSync(PLACES.topics, 'utf8')).rows
    : []
  const topicByFolder = new Map()
  for (const t of topicRows)
    if (t.video_folder) topicByFolder.set(basename(t.video_folder.replace(/\/$/, '')), t)
  const add = (url, entry) => {
    const id = idFromUrl(url)
    if (id && !index.has(keyOf(id))) index.set(keyOf(id), entry)
  }
  for (const W of videoFolders()) {
    const topic = topicByFolder.get(basename(W)) || null
    const pub = safeJson(join(W, 'publish.json'))
    const long = () => made(W, 'long', {}, topic?.thumbnail_winner || null)
    const parentStyle = safeJson(join(W, 'style.json')) || {}
    if (pub?.long?.urls)
      for (const url of Object.values(pub.long.urls)) add(url, { W, topic, make: long })
    for (const s of pub?.shorts || []) {
      const dir = s.folder ? resolve(W, s.folder) : W
      for (const url of Object.values(s.urls || {}))
        add(url, { W, topic, make: () => made(dir, 'short', parentStyle) })
    }
    if (topic?.youtube_url) add(topic.youtube_url, { W, topic, make: long })
  }
  for (const t of topicRows)
    if (t.youtube_url) add(t.youtube_url, { W: null, topic: t, make: null })
  return index
}

if (cmd === 'join') {
  const { files, rows } = loadRows(C)
  if (!files.length) die(`no numbers in ${join(C, 'raw')}: run fetch or import first`, 1)
  const index = folderIndex()
  let matched = 0
  for (const r of rows) {
    const hit = index.get(keyOf(r))
    if (!hit) continue
    r.made = hit.make ? hit.make() : null
    r.topic = hit.topic
      ? {
          id: hit.topic.id,
          category: hit.topic.category || null,
          main_keyword: hit.topic.main_keyword || null,
          us_monthly_volume: n(hit.topic.us_monthly_volume)
        }
      : null
    if (r.made || r.topic) matched++
  }
  writeJson(join(C, 'joined.json'), { at: new Date().toISOString(), sources: files, rows })
  const withSettings = rows.filter((r) => r.made).length
  console.log(
    `${rows.length} videos, ${matched} matched to the topic sheet or a video folder (${withSettings} with their settings), ${rows.length - matched} made elsewhere → ${join(C, 'joined.json')}`
  )
  process.exit(0)
}

// ---------- score: champions and laggards ----------
const CHAMPION = 1.5
const LAGGARD = 0.67
const EARLY = 6

/**
 * Ranks rows of one platform and format against their own median. The basis is 30-day views when every video has
 * them, else views a day over its life. Champion: ≥ 1.5× the median and in the top quarter; laggard: ≤ 0.67×.
 */
function rank(rows, { minAgeDays = 7 } = {}) {
  const eligible = rows.filter((r) => r.views != null && ageDays(r.publishedAt) >= minAgeDays)
  const all30 = eligible.length > 0 && eligible.every((r) => r.views30d != null)
  const basis = all30 ? '30-day views' : 'views a day'
  const value = (r) => (all30 ? r.views30d : r.views / Math.max(1, ageDays(r.publishedAt)))
  const med = median(eligible.map(value))
  const sorted = eligible
    .map((r) => ({ ...r, ageDays: Math.floor(ageDays(r.publishedAt)), basisValue: value(r) }))
    .sort((a, b) => b.basisValue - a.basisValue)
  const top = Math.max(1, Math.ceil(sorted.length / 4))
  for (const [i, r] of sorted.entries()) {
    r.outlier = med ? ratio(r.basisValue / med) : null
    r.label =
      r.outlier != null && r.outlier >= CHAMPION && i < top
        ? 'champion'
        : r.outlier != null && r.outlier <= LAGGARD
          ? 'laggard'
          : null
  }
  return {
    basis,
    median: med,
    n: sorted.length,
    early: sorted.length < EARLY,
    young: rows.length - eligible.length,
    rows: sorted
  }
}

/** For each setting: the values at least 2 champions share, with how often the laggards and the rest have them. */
function contrast(rows) {
  const champs = rows.filter((r) => r.label === 'champion' && r.made)
  const lags = rows.filter((r) => r.label === 'laggard' && r.made)
  const rest = rows.filter((r) => !r.label && r.made)
  const facts = (r) => ({
    ...Object.fromEntries(Object.entries(r.made.settings || {}).map(([k, v]) => [k, String(v)])),
    ...(r.made.thumbs
      ? {
          'thumbnail angle': [
            ...new Set(
              Object.values(r.made.thumbs.variants)
                .map((v) => v.angle)
                .filter(Boolean)
            )
          ].join('+')
        }
      : {}),
    ...(r.made.thumbs?.winner && r.made.thumbs.variants[r.made.thumbs.winner]
      ? { 'winning thumbnail angle': r.made.thumbs.variants[r.made.thumbs.winner].angle }
      : {}),
    ...(r.made.title
      ? {
          'title has a number': String(r.made.title.number),
          'title has a curiosity gap': String(r.made.title.curiosity),
          'title only names the topic': String(r.made.title.definitional)
        }
      : {}),
    ...(r.topic?.category ? { pillar: r.topic.category } : {})
  })
  const share = (group, k, v) => group.filter((r) => facts(r)[k] === v).length
  const out = []
  const keys = new Set(champs.flatMap((r) => Object.keys(facts(r))))
  for (const k of keys) {
    const values = new Map()
    for (const r of champs) {
      const v = facts(r)[k]
      if (v != null && v !== '') values.set(v, (values.get(v) || 0) + 1)
    }
    for (const [v, c] of values)
      if (c >= 2)
        out.push({
          setting: k,
          value: v,
          champions: `${c}/${champs.length}`,
          laggards: `${share(lags, k, v)}/${lags.length}`,
          rest: `${share(rest, k, v)}/${rest.length}`
        })
  }
  return out
}

const completion = (r) =>
  r.completionRate == null
    ? null
    : r.completionRate <= 1
      ? r.completionRate * 100
      : r.completionRate
const pct = (v) => (v == null ? '–' : `${Math.round(v)}%`)
const madeWith = (r) => {
  if (!r.made) return r.topic ? `topic ${r.topic.id}` : 'made elsewhere'
  const s = r.made.settings || {}
  return [
    s.preset,
    s.pace != null ? `pace ${s.pace}` : null,
    s.voice,
    s.minutes ? `${s.minutes} min` : null
  ]
    .filter(Boolean)
    .join(', ')
}

if (cmd === 'score') {
  const jp = join(C, 'joined.json')
  const src = existsSync(jp) ? readJson(jp) : null
  if (!src) die(`no ${jp}: run join first`, 1)
  const minAgeDays = Number(flag('--min-age', REVIEW.minAgeDays))
  const groups = []
  for (const platform of PLATFORMS)
    for (const format of ['long', 'short']) {
      const rows = src.rows.filter((r) => r.platform === platform && formatOf(r) === format)
      if (!rows.length) continue
      groups.push({ platform, format, ...rank(rows, { minAgeDays }) })
    }
  for (const g of groups) g.contrast = g.early ? [] : contrast(g.rows)
  writeJson(join(C, 'scored.json'), { at: new Date().toISOString(), minAgeDays, groups })
  // the shape trends.mjs ideas reads for its evidence (ideas --dir C)
  writeJson(join(C, 'candidates.json'), {
    rows: groups.flatMap((g) =>
      g.rows.map((r) => ({
        id: r.id,
        url: r.url,
        views: r.views,
        outlier: r.outlier,
        outlierBasis: 'channel median'
      }))
    )
  })
  const lines = [`# Channel review ${basename(C)}`, '']
  for (const g of groups) {
    lines.push(
      `## ${g.platform} · ${g.format === 'long' ? 'long videos' : 'Shorts'} (${g.n} ${g.n === 1 ? 'video' : 'videos'}${g.young ? `, ${g.young} younger than ${minAgeDays} days left out` : ''})`,
      '',
      `Basis: ${g.basis}; channel median ${fmt(g.median)}.${g.early ? ` **Early read**: fewer than ${EARLY} videos, so notes per video only, no conclusions about settings.` : ''}`,
      '',
      '| # | | Video | Age | Views | Basis | × median | Avg view % | Engagement | Made with |',
      '| -: | - | - | -: | -: | -: | -: | -: | -: | - |'
    )
    for (const [i, r] of g.rows.entries())
      lines.push(
        `| ${i + 1} | ${r.label === 'champion' ? '★' : r.label === 'laggard' ? '▽' : ''} | [${String(
          r.title || r.id
        )
          .replace(/\|/g, '/')
          .slice(
            0,
            70
          )}](${r.url}) | ${r.ageDays} d | ${fmt(r.views)} | ${fmt(r.basisValue)} | ${r.outlier ?? '–'}× | ${pct(r.avgViewPct30d ?? r.avgViewPct ?? completion(r))} | ${r.engagementRate != null ? `${Math.round(r.engagementRate * 10) / 10}%` : '–'} | ${madeWith(r)} |`
      )
    lines.push('')
    if (g.contrast.length) {
      lines.push(
        'What 2+ champions share (a correlation to test, not a cause). Every column counts only the videos made with this skill:',
        '',
        '| Setting | Value | Champions | Laggards | The rest |',
        '| - | - | -: | -: | -: |',
        ...g.contrast.map(
          (c) => `| ${c.setting} | ${c.value} | ${c.champions} | ${c.laggards} | ${c.rest} |`
        ),
        ''
      )
    } else if (!g.early)
      lines.push('No setting is shared by 2+ champions made with this skill.', '')
  }
  writeFileSync(join(C, 'sheet.md'), lines.join('\n'))
  for (const g of groups) {
    const champs = g.rows.filter((r) => r.label === 'champion')
    console.log(
      `${g.platform} ${g.format}: ${g.n} videos, ${champs.length} champions, ${g.rows.filter((r) => r.label === 'laggard').length} laggards${g.early ? ' (early read)' : ''}${champs.length ? `; top: ${champs[0].title || champs[0].id} (${champs[0].outlier}×)` : ''}`
    )
  }
  console.log(`→ ${join(C, 'sheet.md')}`)
  process.exit(0)
}

// ---------- fill: the topic sheet's 30-day columns ----------
const FILL = [
  ['views_30d', 'views30d'],
  ['avg_view_pct_30d', 'avgViewPct30d'],
  ['subs_gained_30d', 'subsGained30d'],
  ['ctr_30d', 'ctr']
]
if (cmd === 'fill') {
  const file = resolve(flag('--file', PLACES.topics))
  if (!existsSync(file)) die(`no topic sheet at ${file}`, 1)
  const { rows: videos } = loadRows(C)
  if (!videos.length) die(`no numbers in ${join(C, 'raw')}: run fetch or import first`, 1)
  const by = new Map(videos.map((r) => [keyOf(r), r]))
  const text = readFileSync(file, 'utf8')
  const { header, rows } = readTable(text)
  const missing = FILL.map(([col]) => col).filter((c) => !header.includes(c))
  if (missing.length) die(`the topic sheet has no ${missing.join(', ')} column`, 1)
  const changes = []
  for (const t of rows) {
    const id = idFromUrl(t.youtube_url)
    const v = id && by.get(keyOf(id))
    if (!v) continue
    for (const [col, field] of FILL) {
      // ctr comes from a Studio export over the range the user picked; the others need the full first 30 days
      if (v[field] == null) continue
      if (field !== 'ctr' && ageDays(v.publishedAt) < 30 + DATA_DELAY) continue
      if (t[col] !== '' && !has('--overwrite')) continue
      const value = String(Math.round(v[field] * 10) / 10)
      if (t[col] === value) continue
      changes.push(`${t.id} ${col}: ${t[col] || '(empty)'} → ${value}`)
      t[col] = value
    }
  }
  for (const c of changes) console.log(c)
  if (!changes.length) {
    console.log(
      'nothing to fill (no 30-day numbers for the sheet’s videos yet, or the cells are already set)'
    )
    process.exit(0)
  }
  if (has('--dry-run')) {
    console.log(`\ndry run: ${changes.length} cells would change in ${file}`)
    process.exit(0)
  }
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  writeFileSync(file, stringify(header, rows).replace(/\n/g, eol))
  console.log(`\n${changes.length} cells written to ${file}`)
  process.exit(0)
}

// ---------- latest ----------
if (cmd === 'latest') {
  const reviews = existsSync(PLACES.reviews)
    ? readdirSync(PLACES.reviews)
        .filter((d) => existsSync(join(PLACES.reviews, d, 'scored.json')))
        .sort()
    : []
  if (!reviews.length) {
    console.log(`no channel review yet in ${PLACES.reviews}: run one (SKILL.md §11)`)
    process.exit(1)
  }
  const d = join(PLACES.reviews, reviews.at(-1))
  console.log(`${d} (${reviews.length} reviews)`)
  const rep = join(d, 'report.md')
  console.log(
    existsSync(rep) ? readFileSync(rep, 'utf8') : readFileSync(join(d, 'sheet.md'), 'utf8')
  )
  process.exit(0)
}

console.error(
  readFileSync(fileURLToPath(import.meta.url), 'utf8')
    .split('\n')
    .slice(1, 13)
    .map((l) => l.replace(/^\/\/ ?/, ''))
    .join('\n')
)
process.exit(cmd ? 2 : 0)
