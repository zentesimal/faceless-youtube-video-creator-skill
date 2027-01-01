#!/usr/bin/env node
// Who owns a topic's search results (SKILL.md §2, style.json "competition": "on").
//
//   node competition.mjs check "phrase" ["phrase" …] [--top 5] [--lang en] [--region US] [--big 100000] [--json] [--dry-run] [--save <$W>]
//   node competition.mjs import <file.json> --query "phrase" [--top 5] [--big 100000] [--json] [--save <$W>]
//   node competition.mjs brief <$W>
//
// check uses YOUTUBE_API_KEY (≈ 102 of the free 10,000 daily units per phrase); import reads a YouTube tool's saved
// search JSON. --save keeps the verdicts in $W/competition.json (a phrase checked again replaces its old verdict)
// and writes them under ## Competition in $W/brief.md when there is one; brief writes that section again from
// competition.json (after brief.md was rewritten). YOUTUBE_API_BASE replaces the API's address, for a local stand-in.
// A result is strong when its channel has ≥ --big subscribers or the video is ≥ 1 year old with ≥ 100k
// views. Verdict per phrase: owned (4+ strong), contested (2–3), open (0–1), unknown (< 3 results with data).
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { env } from './env.mjs'
import { loadConfig } from './style.mjs'

export const BIG = 100000
export const ENTRENCHED = { days: 365, views: 100000 }
const DAY = 86400000

const n = (v) => (v == null || v === '' ? null : Number(v))
const apiBase = () =>
  (env('YOUTUBE_API_BASE') || 'https://www.googleapis.com/youtube/v3').replace(/\/+$/, '')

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

const SECTION = /^## Competition[ \t]*\n[\s\S]*?(?=^## |(?![\s\S]))/m

const sentence = (text) =>
  text ? `${text[0].toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}` : ''

export function competitionSection(data) {
  const day = String(data?.checkedAt ?? '').slice(0, 10)
  const big = Number(data?.big ?? BIG).toLocaleString('en')
  const lines = (data?.phrases ?? []).map(
    (p) =>
      `- "${p.query}": ${p.verdict} (${p.strong} of ${p.of} strong). ${sentence(p.why ?? WHY[p.verdict] ?? '')}`
  )
  return [
    '## Competition',
    '',
    `Who holds YouTube's top results for each phrase${day ? ` (checked ${day})` : ''}. Strong: a channel with ${big}+ subscribers, or a video a year old with 100k+ views.`,
    '',
    ...lines,
    ''
  ].join('\n')
}

export function withCompetition(md, data) {
  const block = competitionSection(data)
  const text = String(md ?? '')
  if (SECTION.test(text)) return text.replace(SECTION, `${block}\n`)
  return `${text.trimEnd()}\n\n${block}`
}

export function mergeReports(prev, reports, { big = BIG, at = new Date().toISOString() } = {}) {
  const fresh = reports.map((r) => ({ ...r, checkedAt: at }))
  const kept = (prev?.phrases ?? []).filter((p) => !fresh.some((r) => r.query === p.query))
  return { checkedAt: at, big, phrases: [...kept, ...fresh] }
}

function writeAtomic(path, text) {
  const tmp = `${path}.tmp-${process.pid}`
  writeFileSync(tmp, text)
  renameSync(tmp, path)
}

function saveTo(W, reports, big) {
  const file = join(W, 'competition.json')
  const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
  const data = mergeReports(prev, reports, { big })
  writeAtomic(file, JSON.stringify(data, null, 2) + '\n')
  const brief = join(W, 'brief.md')
  if (existsSync(brief)) writeAtomic(brief, withCompetition(readFileSync(brief, 'utf8'), data))
  return data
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
  const res = await fetch(`${apiBase()}/${path}?${new URLSearchParams({ ...params, key })}`)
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
  const VALUE = ['--top', '--lang', '--region', '--big', '--query', '--save']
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
  const saveDir = flag('--save', null)
  if (saveDir !== null && !existsSync(resolve(saveDir))) die(`--save: no folder ${saveDir}`)
  const out = []

  if (cmd === 'brief') {
    const W = positional[0] ? resolve(positional[0]) : null
    if (!W || !existsSync(W)) die('brief wants the video folder')
    const file = join(W, 'competition.json')
    if (!existsSync(file)) die(`no ${file}: run check with --save first`, 1)
    const brief = join(W, 'brief.md')
    if (!existsSync(brief)) die(`no ${brief} yet`, 1)
    const data = JSON.parse(readFileSync(file, 'utf8'))
    writeAtomic(brief, withCompetition(readFileSync(brief, 'utf8'), data))
    console.log(`wrote ## Competition in ${brief} (${data.phrases?.length ?? 0} phrases)`)
    return
  }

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
      'usage: competition.mjs check "phrase" […] [--top 5] [--lang en] [--region US] [--big 100000] [--json] [--dry-run] [--save <$W>]\n       competition.mjs import <file.json> --query "phrase" [--top 5] [--big 100000] [--json] [--save <$W>]\n       competition.mjs brief <$W>'
    )
    process.exit(1)
  }

  const reports = out.map(({ lines, ...r }) => r)
  if (saveDir !== null) saveTo(resolve(saveDir), reports, big)
  if (json) console.log(JSON.stringify(reports, null, 2))
  else console.log(out.map((r) => r.lines.join('\n')).join('\n\n'))
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await main()
