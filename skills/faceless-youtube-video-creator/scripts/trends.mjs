#!/usr/bin/env node
// Trend scan (SKILL.md §10): what is over-performing in the niche on YouTube (Shorts and long videos), scored so
// the outliers stand out, compared with the last scan, and turned into topic-bank ideas.
//
//   node trends.mjs watch  [--lang es]                      # the watchlist (keywords, channels, window, budget)
//   node trends.mjs fetch  [--dir T] [--keywords "a,b" | --no-keywords] [--channels "@x,@y" | --no-channels] [--since 30]
//                          [--lang en] [--region US] [--formats short,long] [--dry-run]
//   node trends.mjs import [--dir T] <file.json>… [--query "…"] [--listing]   # a YouTube tool's saved JSON
//   node trends.mjs score  [--dir T] [--min-views N] [--top 15]
//   node trends.mjs diff   [--dir T] [--prev <folder>]
//   node trends.mjs ideas  [--dir T] [--dry-run] [--file <csv>]               # $T/ideas.json → topic bank rows
//                                                           (also a channel review's folder, champions.mjs)
//   node trends.mjs latest                                  # the newest scan folder and its report
//
// T (the scan folder) defaults to today's folder in the trends folder (one folder per scan).
// Two ways to get the data, same rows after:
//   - fetch: the YouTube Data API v3 with YOUTUBE_API_KEY (free quota: 10,000 units a day; a search costs 100,
//     a video, channel or playlist page 1). Gives subscribers and exact dates. No transcripts. YOUTUBE_API_BASE
//     replaces the API's address, for a local stand-in.
//   - import: the JSON a connected YouTube tool (an MCP or connector) returned, saved to a file by the agent: video
//     rows shaped {id, url, text (title), author, author_name, author_url, author_followers, views, likes,
//     comments, created_at, duration_s} (in `rows`, or an array), with --listing for one channel's own uploads,
//     and channel records {kind: "channel", handle, followers}. Search results often lack subscribers and give
//     an approximate date ("3 weeks ago").
// No dependencies; the key is never printed.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { line, readTable } from './csv.mjs'
import { env } from './env.mjs'
import { loadConfig } from './style.mjs'

// ---- where things live: the config's paths (topic sheet, workspace, channel kit) ----
const cfg = loadConfig()
const PLACES = {
  topics: cfg.at(cfg.paths.topics),
  trends: join(cfg.workspace, '.trends'),
  watchlist: join(cfg.kit, 'trends.json'),
  key: () => env('YOUTUBE_API_KEY'),
  keyHint: "YOUTUBE_API_KEY in the environment or the project's .env"
}
// ---------------------------------------------------------------------------------

const WATCH_DEFAULTS = {
  keywords: [],
  channels: [],
  exclude: [],
  language: 'en',
  regionCode: 'US',
  windowDays: 30,
  formats: ['short', 'long'],
  minViews: 5000,
  perKeyword: 25,
  maxCredits: 30
}
const SHORT_MAX = 180 // seconds: YouTube Shorts run up to 3 minutes
const LONG_MAX = 3600 // longer = courses, streams, compilations: counted, not ranked
const DAY = 86400000

const args = process.argv.slice(2)
const cmd = args[0]
const flag = (name, d) => {
  const i = args.indexOf(name)
  return i < 0 ? d : args[i + 1]
}
const has = (name) => args.includes(name)
const today = new Intl.DateTimeFormat('en-CA').format(new Date()) // local date, YYYY-MM-DD
const T = resolve(flag('--dir', join(PLACES.trends, today)))
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const writeJson = (p, v) => (
  mkdirSync(dirname(p), { recursive: true }),
  writeFileSync(p, JSON.stringify(v, null, 2) + '\n')
)
const die = (msg, code = 2) => (console.error(`trends: ${msg}`), process.exit(code))
const slug = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50) || 'x'
const handleKey = (h) =>
  h
    ? String(h)
        .replace(/^.*\/@/, '')
        .replace(/^@/, '')
        .toLowerCase()
    : null
const fmt = (n) =>
  n == null
    ? '–'
    : n >= 1e6
      ? `${(n / 1e6).toFixed(1)}M`
      : n >= 1e3
        ? `${Math.round(n / 1e3)}k`
        : String(Math.round(n))
const mmss = (s) =>
  s == null ? '–' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
const ratio = (x) =>
  x == null ? null : x < 1 ? Math.round(x * 100) / 100 : Math.round(x * 10) / 10
const median = (xs) => {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b)
  return v.length
    ? v.length % 2
      ? v[(v.length - 1) / 2]
      : (v[v.length / 2 - 1] + v[v.length / 2]) / 2
    : null
}
const formatOf = (s) =>
  s == null ? null : s <= SHORT_MAX ? 'short' : s <= LONG_MAX ? 'long' : 'xl'

/** A channel's median views per format, from its own latest uploads; a format needs 3+ videos to count. */
const medians = (rows) => {
  const of = (f) => rows.filter((r) => !f || formatOf(r.durationS) === f).map((r) => r.views)
  const pick = (xs) => (xs.length >= 3 ? median(xs) : null)
  return { all: pick(of(null)), short: pick(of('short')), long: pick(of('long')) }
}
/** The watchlist; with --lang <xx>, its `byLanguage.<xx>` block (keywords, channels, region) replaces the defaults. */
function watchlist() {
  const w = existsSync(PLACES.watchlist) ? readJson(PLACES.watchlist) : null
  const lang = flag('--lang', null)
  const { byLanguage = {}, ...base } = w || {}
  const over = lang && lang !== base.language ? { language: lang, ...(byLanguage[lang] || {}) } : {}
  return { found: !!w, ...WATCH_DEFAULTS, ...base, ...over }
}
const listFlag = (name, d) => {
  const v = flag(name, null)
  return v
    ? v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : d
}

// ---------- watch ----------
if (cmd === 'watch') {
  const w = watchlist()
  if (!w.found) {
    console.log(`no watchlist yet at ${PLACES.watchlist}. Draft one (SKILL.md §10 step 1), e.g.:\n`)
    const { found, ...rest } = {
      ...w,
      keywords: ['<3–8 phrases your viewers search>'],
      channels: ['@<a channel in the niche>']
    }
    console.log(JSON.stringify(rest, null, 2))
    process.exit(1)
  }
  const { found, ...rest } = w
  console.log(`${PLACES.watchlist}\n${JSON.stringify(rest, null, 2)}`)
  const searches = rest.keywords.length * apiDurations(rest.formats).length
  console.log(
    `\nAPI cost of a fetch: ${searches} searches × 100 + ~${rest.channels.length * 3 + Math.ceil(searches / 2)} small calls ≈ ${searches * 100 + rest.channels.length * 3 + Math.ceil(searches / 2)} units (free quota 10,000/day).\n` +
      `YouTube tool cost: ${rest.keywords.length} searches + ${rest.channels.length * 2} channel calls (+1 per transcript or channel size) credits; cap ${rest.maxCredits}.`
  )
  process.exit(0)
}

// ---------- normalise ----------
function apiDurations(formats) {
  const d = []
  if (formats.includes('short')) d.push('short')
  if (formats.includes('long')) d.push('medium', 'long')
  return d
}
const isoSeconds = (iso) => {
  const m = String(iso || '').match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/)
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null
}
const n = (v) => (v == null || v === '' ? null : Number(v))

function fromApiVideo(v, query, channels) {
  const ch = channels[v.snippet.channelId] || {}
  return {
    id: v.id,
    url: `https://www.youtube.com/watch?v=${v.id}`,
    title: v.snippet.title,
    channel: v.snippet.channelTitle,
    handle: ch.handle || null,
    channelId: v.snippet.channelId,
    subscribers: ch.subscribers ?? null,
    views: n(v.statistics?.viewCount),
    likes: n(v.statistics?.likeCount),
    comments: n(v.statistics?.commentCount),
    publishedAt: v.snippet.publishedAt,
    ageApprox: false,
    durationS: isoSeconds(v.contentDetails?.duration),
    lang: v.snippet.defaultAudioLanguage || v.snippet.defaultLanguage || null,
    description: (v.snippet.description || '').slice(0, 600),
    thumbnail:
      v.snippet.thumbnails?.maxres?.url ||
      v.snippet.thumbnails?.high?.url ||
      v.snippet.thumbnails?.medium?.url ||
      null,
    tags: (v.snippet.tags || []).slice(0, 15),
    source: 'youtube-api',
    queries: query ? [query] : []
  }
}

function fromToolRow(r, query) {
  return {
    id: r.id,
    url: r.url || `https://www.youtube.com/watch?v=${r.id}`,
    title: (r.text || '').split('\n')[0].slice(0, 200),
    channel: r.author_name || r.author || null,
    handle: handleKey(r.author_url || r.author),
    channelId: null,
    subscribers: n(r.author_followers),
    views: n(r.views),
    likes: n(r.likes),
    comments: n(r.comments),
    publishedAt: r.created_at || null,
    ageApprox: true,
    durationS: n(r.duration_s),
    lang: r.language || null,
    description: (r.text || '').slice(0, 600),
    thumbnail: null,
    tags: r.hashtags || [],
    source: 'import',
    queries: query ? [query] : []
  }
}

// ---------- fetch (YouTube Data API v3) ----------
const apiBase = () =>
  (env('YOUTUBE_API_BASE') || 'https://www.googleapis.com/youtube/v3').replace(/\/+$/, '')

async function api(path, params, key, log) {
  const qs = new URLSearchParams({ ...params, key })
  log.units += path === 'search' ? 100 : 1
  log.calls.push(`${path}?${new URLSearchParams(params)}&key=***`)
  if (log.dry) return { items: [] }
  const res = await fetch(`${apiBase()}/${path}?${qs}`)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const reason = body.error?.errors?.[0]?.reason || res.status
    const hint =
      reason === 'quotaExceeded'
        ? 'the daily quota is used up (resets at midnight Pacific); use a YouTube tool and `import`, or wait'
        : reason === 'keyInvalid' || res.status === 400
          ? `the key was rejected: check ${PLACES.keyHint}`
          : reason === 'accessNotConfigured' || reason === 'forbidden'
            ? 'enable "YouTube Data API v3" for the key\'s Google Cloud project'
            : body.error?.message || ''
    die(`YouTube API ${path}: ${reason}. ${hint}`)
  }
  return body
}

if (cmd === 'fetch') {
  const w = watchlist()
  const key = PLACES.key()
  const dry = has('--dry-run')
  if (!key && !dry)
    die(
      `no YouTube API key: set ${PLACES.keyHint}, or use a connected YouTube tool and \`import\``,
      1
    )
  const keywords = has('--no-keywords') ? [] : listFlag('--keywords', w.keywords)
  const handles = has('--no-channels') ? [] : listFlag('--channels', w.channels)
  if (!keywords.length && !handles.length)
    die('nothing to fetch: no keywords or channels (watchlist or --keywords)')
  const since = Number(flag('--since', w.windowDays))
  const lang = flag('--lang', w.language)
  const formats = listFlag('--formats', w.formats)
  const regionCode = flag('--region', w.regionCode)
  const per = Math.min(50, Number(flag('--max', w.perKeyword)))
  const after = new Date(Date.now() - since * DAY).toISOString()
  const log = { units: 0, calls: [], dry }
  const channels = {} // channelId → {handle, name, subscribers, medianViews}
  const out = [] // {query, ids}

  for (const q of keywords)
    for (const dur of apiDurations(formats)) {
      const r = await api(
        'search',
        {
          part: 'snippet',
          type: 'video',
          q,
          order: 'viewCount',
          publishedAfter: after,
          maxResults: String(per),
          videoDuration: dur,
          relevanceLanguage: lang,
          ...(regionCode ? { regionCode } : {})
        },
        key,
        log
      )
      out.push({ query: q, ids: r.items.map((i) => i.id.videoId).filter(Boolean) })
    }

  // competitor channels: their latest 50 uploads give the channel's median, the bar an outlier is measured against
  const listings = []
  for (const h of handles) {
    const r = await api(
      'channels',
      { part: 'snippet,statistics,contentDetails', forHandle: '@' + handleKey(h) },
      key,
      log
    )
    const c = r.items?.[0]
    if (!c) {
      if (!dry) console.warn(`trends: no channel ${h}`)
      continue
    }
    channels[c.id] = {
      handle: handleKey(c.snippet.customUrl || h),
      name: c.snippet.title,
      subscribers: n(c.statistics.hiddenSubscriberCount ? null : c.statistics.subscriberCount)
    }
    const p = await api(
      'playlistItems',
      {
        part: 'contentDetails',
        playlistId: c.contentDetails.relatedPlaylists.uploads,
        maxResults: '50'
      },
      key,
      log
    )
    listings.push({ channelId: c.id, ids: p.items.map((i) => i.contentDetails.videoId) })
  }

  // details for every video, 50 a call
  const allIds = [...new Set([...out.flatMap((o) => o.ids), ...listings.flatMap((l) => l.ids)])]
  const videos = {}
  for (let i = 0; i < allIds.length || (dry && i === 0); i += 50) {
    const r = await api(
      'videos',
      {
        part: 'snippet,statistics,contentDetails',
        id: allIds.slice(i, i + 50).join(',') || '<ids>'
      },
      key,
      log
    )
    for (const v of r.items) videos[v.id] = v
  }
  // subscribers for the channels behind them
  const missing = [...new Set(Object.values(videos).map((v) => v.snippet.channelId))].filter(
    (c) => !channels[c]
  )
  for (let i = 0; i < missing.length || (dry && i === 0); i += 50) {
    const r = await api(
      'channels',
      { part: 'snippet,statistics', id: missing.slice(i, i + 50).join(',') || '<ids>' },
      key,
      log
    )
    for (const c of r.items)
      channels[c.id] = {
        handle: handleKey(c.snippet.customUrl),
        name: c.snippet.title,
        subscribers: n(c.statistics.hiddenSubscriberCount ? null : c.statistics.subscriberCount)
      }
  }

  if (dry) {
    console.log(
      `dry run: ${log.calls.length}+ calls, ≈ ${log.units} quota units (of 10,000 a day). Requests:`
    )
    for (const c of log.calls) console.log('  ' + c)
    process.exit(0)
  }

  for (const l of listings) {
    const ch = channels[l.channelId]
    const rows = l.ids.map((id) => videos[id]).filter(Boolean)
    ch.medianViews = medians(
      rows.map((v) => ({
        views: n(v.statistics?.viewCount),
        durationS: isoSeconds(v.contentDetails?.duration)
      }))
    )
    ch.listed = rows.length
  }

  mkdirSync(join(T, 'raw'), { recursive: true })
  for (const o of out) {
    const rows = o.ids
      .map((id) => videos[id])
      .filter(Boolean)
      .map((v) => fromApiVideo(v, o.query, channels))
    const f = join(T, 'raw', `api-${slug(o.query)}.json`)
    const prev = existsSync(f) ? readJson(f).rows : []
    writeJson(f, {
      source: 'youtube-api',
      query: o.query,
      fetchedAt: new Date().toISOString(),
      rows: [...prev, ...rows]
    })
  }
  const cutoff = Date.now() - since * DAY
  for (const l of listings) {
    const ch = channels[l.channelId]
    const rows = l.ids
      .map((id) => videos[id])
      .filter((v) => v && Date.parse(v.snippet.publishedAt) >= cutoff)
      .map((v) => fromApiVideo(v, null, channels))
    writeJson(join(T, 'raw', `api-channel-${slug(ch.handle || l.channelId)}.json`), {
      source: 'youtube-api',
      channel: ch.handle,
      fetchedAt: new Date().toISOString(),
      rows
    })
  }
  const chMap = Object.fromEntries(
    Object.entries(channels).map(([id, c]) => [c.handle || id, { ...c, channelId: id }])
  )
  writeJson(join(T, 'raw', 'api-channels.json'), { source: 'youtube-api', channels: chMap })
  console.log(
    `${T}\nfetched ${Object.keys(videos).length} videos from ${keywords.length} keywords and ${listings.length} channels; ` +
      `${Object.keys(channels).length} channels sized; ≈ ${log.units} quota units used. Next: trends.mjs score`
  )
  process.exit(0)
}

// ---------- import (a connected YouTube tool's saved JSON) ----------
if (cmd === 'import') {
  const files = args
    .slice(1)
    .filter((a, i, all) => !a.startsWith('--') && !['--dir', '--query'].includes(all[i - 1]))
  if (!files.length) die('import: give the saved JSON file(s)')
  const listing = has('--listing')
  mkdirSync(join(T, 'raw'), { recursive: true })
  for (const f of files) {
    const body = readJson(f)
    const items = Array.isArray(body) ? body : body.rows || (body.id || body.handle ? [body] : [])
    const isChannel = (o) => o.kind === 'channel' || ('followers' in o && 'posts_count' in o)
    const chans = {}
    for (const o of items.filter(isChannel))
      chans[handleKey(o.handle || o.url)] = {
        handle: handleKey(o.handle || o.url),
        name: o.name || null,
        subscribers: n(o.followers)
      }
    const query = flag('--query', null) || (listing ? null : basename(f).replace(/\.json$/, ''))
    const rows = items
      .filter((o) => !isChannel(o) && o.id && 'views' in o)
      .map((o) => fromToolRow(o, listing ? null : query))
    if (listing && rows.length) {
      const h = rows[0].handle
      const c = (chans[h] ||= {
        handle: h,
        name: rows[0].channel,
        subscribers: rows[0].subscribers
      })
      c.medianViews = medians(rows)
      c.listed = rows.length
    }
    const out = join(
      T,
      'raw',
      `import-${slug(
        basename(f)
          .replace(/\.json$/, '')
          .replace(/^import-/, '')
      )}.json`
    )
    writeJson(out, {
      source: 'import',
      query,
      listing,
      importedAt: new Date().toISOString(),
      rows,
      channels: chans
    })
    console.log(
      `${basename(f)} → ${out}: ${rows.length} videos, ${Object.keys(chans).length} channels${listing ? ' (channel listing: median set)' : ''}`
    )
  }
  process.exit(0)
}

// ---------- score ----------
function loadRaw(dir) {
  const rawDir = join(dir, 'raw')
  if (!existsSync(rawDir)) die(`no raw data in ${dir}: run fetch or import first`, 1)
  const videos = new Map()
  const channels = {}
  const sources = {}
  for (const f of readdirSync(rawDir)
    .filter((x) => x.endsWith('.json'))
    .sort()) {
    const body = readJson(join(rawDir, f))
    sources[body.source] = (sources[body.source] || 0) + (body.rows?.length || 0)
    for (const [k, c] of Object.entries(body.channels || {})) {
      const key = handleKey(k) || k
      const prev = channels[key] || {}
      channels[key] = {
        ...prev,
        ...Object.fromEntries(Object.entries(c).filter(([, v]) => v != null))
      }
      if (c.channelId) channels[c.channelId] = channels[key]
    }
    for (const r of body.rows || []) {
      const prev = videos.get(r.id)
      if (!prev) videos.set(r.id, { ...r, queries: [...(r.queries || [])] })
      else {
        // merge: keep any field the other source knows; exact (API) dates beat approximate ones
        for (const [k, v] of Object.entries(r)) if (prev[k] == null && v != null) prev[k] = v
        if (!r.ageApprox && prev.ageApprox)
          ((prev.publishedAt = r.publishedAt), (prev.ageApprox = false))
        for (const k of ['views', 'likes', 'comments'])
          if (r[k] != null) prev[k] = Math.max(prev[k] ?? 0, r[k])
        prev.queries = [...new Set([...(prev.queries || []), ...(r.queries || [])])]
      }
    }
  }
  return { videos: [...videos.values()], channels, sources }
}

function score(dir, opts = {}) {
  const w = watchlist()
  const { videos, channels, sources } = loadRaw(dir)
  const asOf = Date.now()
  const minViews = Number(opts.minViews ?? w.minViews)
  const exclude = (w.exclude || []).map((x) => new RegExp(x, 'i'))
  const counts = {
    total: videos.length,
    short: 0,
    long: 0,
    xl: 0,
    unknownLength: 0,
    belowMin: 0,
    excluded: 0
  }
  const rows = []
  for (const v of videos) {
    const ch = channels[handleKey(v.handle)] || channels[v.channelId] || {}
    const subscribers = v.subscribers ?? ch.subscribers ?? null
    const format = formatOf(v.durationS)
    if (!format) counts.unknownLength++
    else counts[format]++
    if (exclude.some((re) => re.test(v.title))) {
      counts.excluded++
      continue
    }
    if ((v.views ?? 0) < minViews) {
      counts.belowMin++
      continue
    }
    const ageDays = v.publishedAt ? Math.max(1, (asOf - Date.parse(v.publishedAt)) / DAY) : null
    const med = ch.medianViews?.[format] ?? ch.medianViews?.all ?? null
    const vsChannel = med ? v.views / med : null
    const vsSubs = subscribers ? v.views / Math.max(subscribers, 1000) : null
    rows.push({
      ...v,
      handle: v.handle || ch.handle || null,
      subscribers,
      format,
      ageDays: ageDays && Math.round(ageDays * 10) / 10,
      viewsPerDay: ageDays ? Math.round(v.views / ageDays) : null,
      vsChannel: ratio(vsChannel),
      vsSubs: ratio(vsSubs),
      outlier: vsChannel != null ? ratio(vsChannel) : ratio(vsSubs),
      outlierBasis: vsChannel != null ? 'channel median' : vsSubs != null ? 'subscribers' : null
    })
  }
  return { asOf: new Date(asOf).toISOString(), dir, sources, counts, minViews, rows }
}

function table(rows) {
  const head =
    '| # | Title | Channel | Subs | Views | Age (d) | Views/day | Outlier × | Length |\n|---|---|---|---|---|---|---|---|---|'
  return [
    head,
    ...rows.map(
      (r, i) =>
        `| ${i + 1} | [${r.title.replace(/\|/g, '/')}](${r.url}) | ${(r.channel || r.handle || '–').replace(/\|/g, '/')} | ${fmt(r.subscribers)} | ${fmt(r.views)} | ${r.ageDays == null ? '–' : (r.ageApprox ? '~' : '') + Math.round(r.ageDays)} | ${fmt(r.viewsPerDay)} | ${r.outlier == null ? '–' : r.outlier + (r.outlierBasis === 'channel median' ? ' (ch)' : '')} | ${mmss(r.durationS)} |`
    )
  ].join('\n')
}

if (cmd === 'score') {
  const top = Number(flag('--top', 15))
  const s = score(T, { minViews: flag('--min-views', undefined) })
  writeJson(join(T, 'candidates.json'), s)
  const parts = [
    `# Trend scan ${basename(T)}`,
    '',
    `Sources: ${Object.entries(s.sources)
      .map(([k, v]) => `${k} ${v} rows`)
      .join(', ')}. ${s.counts.total} unique videos: ` +
      `${s.counts.short} Shorts, ${s.counts.long} long, ${s.counts.xl} over an hour (not ranked), ` +
      `${s.counts.unknownLength} without a length; ${s.counts.belowMin} under ${fmt(s.minViews)} views and ${s.counts.excluded} excluded by the watchlist left out.`,
    '',
    'Outlier × = views ÷ the channel’s median for that format "(ch)", else views ÷ subscribers (min 1,000). ' +
      'Above 1 = the video beat its channel; above 3 = a real outlier. `~` = an approximate age (the tool only gave "3 weeks ago").'
  ]
  for (const f of ['short', 'long']) {
    const rows = s.rows.filter((r) => r.format === f)
    if (!rows.length) continue
    const label = f === 'short' ? 'Shorts' : 'Long videos'
    const out = rows
      .filter((r) => r.outlier != null)
      .sort((a, b) => b.outlier - a.outlier || (b.viewsPerDay ?? 0) - (a.viewsPerDay ?? 0))
    const fast = [...rows].sort((a, b) => (b.viewsPerDay ?? 0) - (a.viewsPerDay ?? 0))
    parts.push('', `## ${label}: outliers`, '')
    parts.push(
      out.length
        ? table(out.slice(0, top))
        : '_No subscriber or channel data yet: size the channels below, then score again._'
    )
    parts.push('', `## ${label}: fastest (views a day)`, '', table(fast.slice(0, top)))
  }
  // channels worth sizing: behind the fastest rows, no subscribers known yet
  const unsized = [
    ...new Set(
      [...s.rows]
        .filter((r) => r.outlier == null && r.format !== 'xl')
        .sort((a, b) => (b.viewsPerDay ?? 0) - (a.viewsPerDay ?? 0))
        .map((r) => r.handle)
        .filter(Boolean)
    )
  ].slice(0, 10)
  if (unsized.length)
    parts.push(
      '',
      '## Channels to size',
      '',
      `No subscribers known for the channels behind the fastest videos: ${unsized.map((h) => '@' + h).join(', ')}. ` +
        "Size them (a YouTube tool's channel lookup, then `import`; or `fetch --channels`), then score again."
    )
  writeFileSync(join(T, 'sheet.md'), parts.join('\n') + '\n')
  console.log(parts.join('\n'))
  console.log(`\n→ ${join(T, 'sheet.md')} and candidates.json`)
  process.exit(0)
}

// ---------- diff ----------
function previousScan(dir) {
  const parent = dirname(dir)
  const name = basename(dir)
  const prev = existsSync(parent)
    ? readdirSync(parent)
        .filter((d) => d < name && existsSync(join(parent, d, 'candidates.json')))
        .sort()
    : []
  return prev.length ? join(parent, prev.at(-1)) : null
}

if (cmd === 'diff') {
  if (!existsSync(join(T, 'candidates.json')))
    die(`run score first (no candidates.json in ${T})`, 1)
  const prevDir = flag('--prev', null) ? resolve(flag('--prev')) : previousScan(T)
  if (!prevDir) {
    console.log('first scan: nothing to compare with yet.')
    process.exit(0)
  }
  const now = readJson(join(T, 'candidates.json'))
  const before = readJson(join(prevDir, 'candidates.json'))
  const was = new Map(before.rows.map((r) => [r.id, r]))
  const days = Math.max(0.5, (Date.parse(now.asOf) - Date.parse(before.asOf)) / DAY)
  const topIds = (s) => {
    const ids = new Set()
    for (const f of ['short', 'long']) {
      const rows = s.rows.filter((r) => r.format === f)
      rows
        .filter((r) => r.outlier != null)
        .sort((a, b) => b.outlier - a.outlier)
        .slice(0, 15)
        .forEach((r) => ids.add(r.id))
      ;[...rows]
        .sort((a, b) => (b.viewsPerDay ?? 0) - (a.viewsPerDay ?? 0))
        .slice(0, 15)
        .forEach((r) => ids.add(r.id))
    }
    return ids
  }
  const topNow = topIds(now)
  const topBefore = topIds(before)
  const fresh = now.rows.filter((r) => topNow.has(r.id) && !was.has(r.id))
  const accel = now.rows
    .filter((r) => was.has(r.id) && r.views != null && was.get(r.id).views != null)
    .map((r) => {
      const p = was.get(r.id)
      const recent = Math.round((r.views - p.views) / days)
      return { ...r, recentPerDay: recent, ratio: p.viewsPerDay ? recent / p.viewsPerDay : null }
    })
    .filter((r) => r.ratio != null && r.ratio >= 1.5 && r.recentPerDay >= 1000)
    .sort((a, b) => b.recentPerDay - a.recentPerDay)
  const gone = before.rows.filter((r) => topBefore.has(r.id) && !topNow.has(r.id))
  const md = [
    '',
    `## Since the last scan (${basename(prevDir)}, ${days.toFixed(1)} days ago)`,
    '',
    `**New in the top lists (${fresh.length})**`,
    '',
    fresh.length ? table(fresh.slice(0, 15)) : '_none_',
    '',
    `**Accelerating (${accel.length})**: views a day since the last scan at least 1.5× its average before`,
    '',
    accel.length
      ? accel
          .slice(0, 15)
          .map(
            (r) =>
              `- [${r.title}](${r.url}) · ${r.channel || r.handle}: ${fmt(r.recentPerDay)}/day now vs ${fmt(was.get(r.id).viewsPerDay)}/day before (${r.ratio.toFixed(1)}×)`
          )
          .join('\n')
      : '_none_',
    '',
    `**Dropped out of the top lists (${gone.length})**`,
    '',
    gone.length
      ? gone
          .slice(0, 15)
          .map((r) => `- [${r.title}](${r.url}) · ${r.channel || r.handle}`)
          .join('\n')
      : '_none_'
  ].join('\n')
  const sheetPath = join(T, 'sheet.md')
  const sheet = existsSync(sheetPath)
    ? readFileSync(sheetPath, 'utf8').replace(/\n## Since the last scan[\s\S]*$/, '\n')
    : ''
  writeFileSync(sheetPath, sheet.trimEnd() + '\n' + md + '\n')
  writeJson(join(T, 'diff.json'), {
    prev: prevDir,
    days,
    fresh: fresh.map((r) => r.id),
    accelerating: accel.map((r) => ({ id: r.id, recentPerDay: r.recentPerDay, ratio: r.ratio })),
    gone: gone.map((r) => r.id)
  })
  console.log(md)
  process.exit(0)
}

// ---------- ideas → topic bank ----------
const STOP = new Set(
  'a an the and or of to for in on with how what why is are your you my i it this that vs from by at be do does can'.split(
    ' '
  )
)
const words = (s) =>
  new Set(
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^a-z0-9]+/)
      .filter((x) => x && !STOP.has(x))
  )
const jaccard = (a, b) => {
  if (!a.size || !b.size) return 0
  let i = 0
  for (const x of a) if (b.has(x)) i++
  return i / (a.size + b.size - i)
}

if (cmd === 'ideas') {
  const file = resolve(flag('--file', PLACES.topics))
  const ideasPath = join(T, 'ideas.json')
  if (!existsSync(ideasPath))
    die(
      `no ${ideasPath}: write the picked ideas there first (SKILL.md §10 step 6), an array of {format, category, topic, title, target, excerpt, main_keyword, supporting_keywords, real_proof, evidence: [video ids or URLs], notes}`,
      1
    )
  if (!existsSync(file)) die(`no topic bank at ${file}`, 1)
  const ideas = readJson(ideasPath)
  if (!Array.isArray(ideas)) die('ideas.json must be an array')
  // a channel review (champions.mjs, SKILL.md §11) writes the same ideas.json in its own folder: --dir <review>
  const FROM = basename(dirname(T)) === '.champions' ? 'channel review' : 'trend scan'
  const text = readFileSync(file, 'utf8')
  const { header, rows } = readTable(text)
  const cands = existsSync(join(T, 'candidates.json'))
    ? readJson(join(T, 'candidates.json')).rows
    : []
  const byKey = new Map(
    cands.flatMap((r) => [
      [r.id, r],
      [r.url, r]
    ])
  )
  const categories = new Set(rows.map((r) => r.category).filter(Boolean))
  let next = Math.max(0, ...rows.map((r) => Number((r.id.match(/^yt-(\d+)$/) || [])[1] || 0))) + 1
  const existing = rows.map((r) => ({
    id: r.id,
    t: words(r.title),
    p: words(r.topic),
    k: (r.main_keyword || '').toLowerCase().trim()
  }))
  const added = []
  const problems = []
  for (const idea of ideas) {
    const label = idea.title || idea.topic || JSON.stringify(idea).slice(0, 60)
    if (!idea.title || !idea.topic) {
      problems.push(`skipped "${label}": needs title and topic`)
      continue
    }
    if (!['long', 'short'].includes(idea.format)) {
      problems.push(`skipped "${label}": format must be long or short`)
      continue
    }
    const t = words(idea.title)
    const p = words(idea.topic)
    const k = (idea.main_keyword || '').toLowerCase().trim()
    const dup = [
      ...existing,
      ...added.map((a) => ({
        id: a.id,
        t: words(a.title),
        p: words(a.topic),
        k: (a.main_keyword || '').toLowerCase()
      }))
    ].find((e) => (k && e.k === k) || jaccard(t, e.t) >= 0.6 || jaccard(p, e.p) >= 0.6)
    if (dup) {
      problems.push(`skipped "${label}": too close to ${dup.id}`)
      continue
    }
    if (idea.category && categories.size && !categories.has(idea.category))
      problems.push(
        `"${label}": category "${idea.category}" is not one of the bank's (${[...categories].join(', ')}); kept as given`
      )
    const ev = (idea.evidence || []).map((e) => byKey.get(e) || { url: String(e) }).slice(0, 3)
    const evText = ev
      .map(
        (r) =>
          `${r.url}${r.views != null ? ` (${fmt(r.views)} views${r.outlier != null ? `, ${r.outlier}× ${r.outlierBasis === 'channel median' ? 'its channel median' : 'subscribers'}` : ''})` : ''}`
      )
      .join('; ')
    const row = {
      ...Object.fromEntries(header.map((h) => [h, ''])),
      ...Object.fromEntries(
        Object.entries(idea).filter(([k2]) => header.includes(k2) && k2 !== 'notes')
      ),
      id: `yt-${String(next++).padStart(3, '0')}`,
      status: 'idea',
      category_slug: idea.category_slug || (idea.category ? slug(idea.category) : ''),
      notes: [`${FROM} ${basename(T)}${evText ? `: ${evText}` : ''}`, idea.notes]
        .filter(Boolean)
        .join('. ')
    }
    added.push(row)
  }
  for (const p of problems) console.log(`! ${p}`)
  for (const r of added)
    console.log(`+ ${r.id} · ${r.format} · ${r.category} · ${r.title}\n    ${r.notes}`)
  if (!added.length) {
    console.log('nothing to add.')
    process.exit(0)
  }
  if (has('--dry-run')) {
    console.log(`\ndry run: ${added.length} rows would be appended to ${file}`)
    process.exit(0)
  }
  // keep the sheet's own line endings: a CRLF sheet (saved by Excel or Sheets) gets CRLF rows
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const out =
    (text.endsWith('\n') ? text : text + eol) + added.map((r) => line(header, r)).join(eol) + eol
  writeFileSync(file, out)
  console.log(`\n${added.length} rows appended to ${file} with status "idea"`)
  process.exit(0)
}

// ---------- latest ----------
if (cmd === 'latest') {
  const scans = existsSync(PLACES.trends)
    ? readdirSync(PLACES.trends)
        .filter((d) => existsSync(join(PLACES.trends, d, 'candidates.json')))
        .sort()
    : []
  if (!scans.length) {
    console.log(`no trend scan yet in ${PLACES.trends}: run one (SKILL.md §10)`)
    process.exit(1)
  }
  const d = join(PLACES.trends, scans.at(-1))
  console.log(`${d} (${scans.length} scans)`)
  const rep = join(d, 'report.md')
  console.log(existsSync(rep) ? readFileSync(rep, 'utf8') : '(no report.md yet: only sheet.md)')
  process.exit(0)
}

console.error(
  readFileSync(fileURLToPath(import.meta.url), 'utf8')
    .split('\n')
    .slice(1, 14)
    .map((l) => l.replace(/^\/\/ ?/, ''))
    .join('\n')
)
process.exit(cmd ? 2 : 0)
