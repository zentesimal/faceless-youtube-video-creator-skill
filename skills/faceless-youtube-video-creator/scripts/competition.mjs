#!/usr/bin/env node
// Who owns a topic's search results (SKILL.md §2, style.json "competition": "on").
//
//   node competition.mjs check "phrase" ["phrase" …] [--top 5] [--lang en] [--region US] [--big 100000] [--json] [--dry-run]
//   node competition.mjs import <file.json> --query "phrase" [--top 5] [--big 100000] [--json]
//
// check uses YOUTUBE_API_KEY (≈ 102 of the free 10,000 daily units per phrase); import reads a YouTube tool's saved
// search JSON. A result is strong when its channel has ≥ --big subscribers or the video is ≥ 1 year old with ≥ 100k
// views. Verdict per phrase: owned (4+ strong), contested (2–3), open (0–1), unknown (< 3 results with data).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { env } from './env.mjs'
import { loadConfig } from './style.mjs'

export const BIG = 100000
export const ENTRENCHED = { days: 365, views: 100000 }
const DAY = 86400000

const n = (v) => (v == null || v === '' ? null : Number(v))

/** Is one result strong (a big channel, or an old video with lots of views)? null when nothing is known. */
export function strength(row, { big = BIG, now = Date.now() } = {}) {
  const age = row.publishedAt ? (now - Date.parse(row.publishedAt)) / DAY : null
  const bigChannel = row.subscribers == null ? null : row.subscribers >= big
  const entrenched =
    age == null || row.views == null
      ? null
      : age >= ENTRENCHED.days && row.views >= ENTRENCHED.views
  if (bigChannel == null && entrenched == null) return null
  return Boolean(bigChannel || entrenched)
}

/** The verdict for one phrase from its top results. */
export function verdict(rows, opts = {}) {
  const marks = rows.map((r) => strength(r, opts))
  const known = marks.filter((m) => m !== null).length
  const strong = marks.filter(Boolean).length
  const v = known < 3 ? 'unknown' : strong >= 4 ? 'owned' : strong >= 2 ? 'contested' : 'open'
  return { verdict: v, strong, known, of: rows.length }
}

const WHY = {
  owned:
    'big or long-standing channels hold the top results: pick a narrower question this viewer asks',
  contested: 'some room: win it with a sharper angle or a narrower question',
  open: 'few strong results: a good video can rank here',
  unknown: 'too little data on the channels to say: look at the results yourself'
}

const fmt = (v) =>
  v == null
    ? '–'
    : v >= 1e6
      ? `${(v / 1e6).toFixed(1)}M`
      : v >= 1e3
        ? `${Math.round(v / 1e3)}k`
        : String(Math.round(v))
const years = (iso, now) => {
  if (!iso) return '–'
  const d = (now - Date.parse(iso)) / DAY
  return d >= 365 ? `${(d / 365).toFixed(1)} y` : `${Math.round(d)} d`
}

function report(query, rows, opts) {
  const now = opts.now ?? Date.now()
  const v = verdict(rows, opts)
  return {
    query,
    ...v,
    why: WHY[v.verdict],
    results: rows.map((r) => ({ ...r, strong: strength(r, opts) })),
    lines: [
      `"${query}": ${v.verdict.toUpperCase()} (${v.strong} of ${v.of} strong) · ${WHY[v.verdict]}`,
      ...rows.map(
        (r, i) =>
          `  ${i + 1}. ${strength(r, opts) ? '●' : '○'} ${String(r.channel || '?')
            .slice(0, 28)
            .padEnd(
              28
            )} ${fmt(r.subscribers).padStart(6)} subs · ${fmt(r.views).padStart(6)} views · ${years(r.publishedAt, now).padStart(6)} · ${String(r.title || '').slice(0, 60)}`
      )
    ]
  }
}

function fromToolRow(r) {
  return {
    title: (r.text || r.title || '').split('\n')[0].slice(0, 200),
    channel: r.author_name || r.author || r.channel || null,
    subscribers: n(r.author_followers ?? r.subscribers),
    views: n(r.views),
    publishedAt: r.created_at || r.publishedAt || null,
    url: r.url || (r.id ? `https://www.youtube.com/watch?v=${r.id}` : null)
  }
}

async function api(path, params, key, log) {
  log.units += path === 'search' ? 100 : 1
  log.calls.push(`${path}?${new URLSearchParams(params)}&key=***`)
  if (log.dry) return { items: [] }
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key })}`
  )
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const reason = body.error?.errors?.[0]?.reason || res.status
    throw new Error(
      reason === 'quotaExceeded'
        ? 'the YouTube quota for today is used up (it resets at midnight Pacific): use a YouTube tool and `import`, or wait'
        : `YouTube API ${path} failed (${reason})`
    )
  }
  return body
}

async function search(query, { top, lang, region, key, log }) {
  const found = await api(
    'search',
    {
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: String(top),
      order: 'relevance',
      ...(lang && { relevanceLanguage: lang }),
      ...(region && { regionCode: region })
    },
    key,
    log
  )
  const ids = (found.items || []).map((i) => i.id?.videoId).filter(Boolean)
  if (!ids.length) return []
  const videos = await api('videos', { part: 'snippet,statistics', id: ids.join(',') }, key, log)
  const chIds = [...new Set((videos.items || []).map((v) => v.snippet.channelId))]
  const channels = await api('channels', { part: 'statistics', id: chIds.join(',') }, key, log)
  const subs = Object.fromEntries(
    (channels.items || []).map((c) => [
      c.id,
      c.statistics?.hiddenSubscriberCount ? null : n(c.statistics?.subscriberCount)
    ])
  )
  const byId = Object.fromEntries((videos.items || []).map((v) => [v.id, v]))
  return ids
    .map((id) => byId[id])
    .filter(Boolean)
    .map((v) => ({
      title: v.snippet.title,
      channel: v.snippet.channelTitle,
      subscribers: subs[v.snippet.channelId] ?? null,
      views: n(v.statistics?.viewCount),
      publishedAt: v.snippet.publishedAt,
      url: `https://www.youtube.com/watch?v=${v.id}`
    }))
}

async function main() {
  const args = process.argv.slice(2)
  const cmd = args[0]
  const VALUE = ['--top', '--lang', '--region', '--big', '--query']
  const flag = (name, d) => {
    const i = args.indexOf(name)
    return i < 0 ? d : args[i + 1]
  }
  const die = (msg, code = 2) => (console.error(`competition: ${msg}`), process.exit(code))
  const positional = args
    .slice(1)
    .filter((a, i, all) => !a.startsWith('--') && !VALUE.includes(all[i - 1]))
  const top = Number(flag('--top', 5))
  const big = Number(flag('--big', BIG))
  if (!Number.isInteger(top) || top < 3 || top > 10) die(`--top is 3–10, got ${flag('--top')}`)
  if (!(big > 0)) die(`--big is a subscriber count, got ${flag('--big')}`)
  const json = args.includes('--json')
  const out = []

  if (cmd === 'check') {
    if (!positional.length) die('check wants one or more phrases in quotes')
    const cfg = loadConfig()
    const lang = flag('--lang', cfg.identity?.language || 'en')
    const region = flag('--region', null)
    const log = { units: 0, calls: [], dry: args.includes('--dry-run') }
    const key = env('YOUTUBE_API_KEY')
    if (!key && !log.dry)
      die(
        "no YOUTUBE_API_KEY (set it in the environment or the project's .env): or search with a YouTube tool, save its JSON and run `import`"
      )
    for (const q of positional) {
      try {
        const rows = await search(q, { top, lang, region, key, log })
        if (!log.dry) out.push(report(q, rows, { big }))
      } catch (e) {
        die(e.message)
      }
    }
    if (log.dry) {
      console.log(log.calls.map((c) => '  ' + c).join('\n'))
      console.log(
        `≈ ${log.units + positional.length * 2} quota units for ${positional.length} phrase${positional.length === 1 ? '' : 's'} (free: 10,000 a day)`
      )
      return
    }
    if (!json) console.error(`(${log.units} quota units)`)
  } else if (cmd === 'import') {
    const file = positional[0]
    const query = flag('--query', null)
    if (!file || !query) die('import wants <file.json> --query "the phrase searched"')
    let data
    try {
      data = JSON.parse(readFileSync(resolve(file), 'utf8'))
    } catch (e) {
      die(`${file}: ${e.message}`)
    }
    const rows = (Array.isArray(data) ? data : data.rows || data.results || []).slice(0, top)
    if (!rows.length) die(`${file} has no result rows`)
    out.push(report(query, rows.map(fromToolRow), { big }))
  } else {
    console.error(
      'usage: competition.mjs check "phrase" […] [--top 5] [--lang en] [--region US] [--big 100000] [--json] [--dry-run]\n       competition.mjs import <file.json> --query "phrase" [--top 5] [--big 100000] [--json]'
    )
    process.exit(1)
  }

  if (json)
    console.log(
      JSON.stringify(
        out.map(({ lines, ...r }) => r),
        null,
        2
      )
    )
  else console.log(out.map((r) => r.lines.join('\n')).join('\n\n'))
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await main()
