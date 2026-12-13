#!/usr/bin/env node
// Schedules the finished long video and its Shorts with Zernio (zernio.com, a social scheduling API), optional:
// only when style.json says "publish": "zernio" and ZERNIO_API_KEY is set (SKILL.md §8b, §9b). Nothing is posted
// without --confirm, which the agent passes only after the user said yes to that exact plan.
//
//   node zernio.mjs status [<$W>] [--json]
//        the key (found or not, never printed), the Zernio profile, the connected YouTube / TikTok / Instagram
//        accounts and the next queue slot. Read-only.
//   node zernio.mjs plan <$W> (--at "YYYY-MM-DD HH:mm" | --queue | --now) [--tz <IANA>] [--shorts "+2d,+4d,+6d"]
//        [--shorts-time HH:mm] [--thumb A|B|C] [--visibility public|private|unlisted] [--playlist <id>|none]
//        [--no-first-comment] [--subtitles | --no-subtitles] [--account youtube=<id> …]
//        [--spacing tiktok=8h/2,… | --no-spacing] [--json]
//        writes $W/publish.json: the long-video post and one post per Short (times, platforms, what is skipped
//        and why), after checking the files, youtube.json (youtube-meta.mjs) and Zernio's limits. The long video
//        goes in the video's own playlist (style.json's `playlist` from setup.mjs, else youtube.json's) unless
//        --playlist names another or none; a Short never goes in one, and nothing sets a default playlist. Reads the
//        accounts and the profile's other posts; posts nothing. The spacing rule (spacing.mjs: a minimum gap and a
//        cap per day on each network) moves a Short that clashes to the next day that clears it, and says so. With style.json "uploadSubtitles": true (or --subtitles), each video's subtitle file
//        (out/video.srt, a Short's out/short.srt) goes with it as a caption track in youtube.json's language.
//   node zernio.mjs long <$W> --confirm [--dry-run] [--force] [--wait 90]
//        uploads out/video.mp4 + the thumbnail and creates the scheduled YouTube post; waits up to --wait seconds
//        for YouTube's URL (Zernio uploads a scheduled video early, as private until its time).
//   node zernio.mjs shorts <$W> --confirm [--after <youtube url>] [--dry-run] [--force] [--no-spacing]
//        uploads each Short + its cover and creates one post per Short (YouTube Shorts, TikTok, Instagram Reels:
//        the connected ones) at the long video's time + each offset. --after = the long video went up by hand
//        (it's live at that URL): the offsets count from now. Writes the long video's URL into each Short's
//        youtube.json when it's known; when it isn't yet, `check` adds it to the Shorts' YouTube descriptions later.
//   node zernio.mjs check <$W> [--json]
//        refreshes every post's status and URLs in publish.json; once the long video's URL exists, links it from
//        the Shorts (youtube.json, and the YouTube description of a Short already published). Prints the topic
//        bank values (status, youtube_url, related_links).
//   node zernio.mjs summary <$W> [--json]
//        the publish summary, from publish.json only (no Zernio call): a table of every resource (the long video,
//        each Short on each platform) with when it goes out, its status and its link, then the manual checks left
//        (problems first: Studio steps Zernio can't do, comments to pin, the Shorts' Related video, the topic bank).
//        `long`, `shorts` and `check` print it at the end too, and each run saves it as $W/publish-summary.md.
//   node zernio.mjs cancel <$W> --confirm [--long | --short <n>]
//        deletes posts that haven't gone out yet (all of them by default) and clears them from publish.json.
//
// API: Zernio v2 (api.zernio.com/v2). A post that carries a subtitle track goes through v1 instead, because v2 can't
// attach one; publish.json remembers which (`api` on each post, 1 for posts planned before v2) and reads, edits and
// deletes it through the same version.
// Key: ZERNIO_API_KEY (the environment, then the project's / repo's .env; never printed). Profile: --profile,
// ZERNIO_PROFILE_ID, the config's integrations.zernio.profileId (open-source copy), else the only (or default)
// profile. Exit code 2 = a problem the agent must fix or tell the user about (PROBLEM: lines say what).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as SP from './spacing.mjs'
import * as S from './style.mjs'

const { partsIn, utcMs, addDays } = SP

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const cmd = args[0]
const has = (f) => args.includes(f)
const flag = (name, d) => {
  const i = args.indexOf(name)
  return i < 0 ? d : (args[i + 1] ?? d)
}
const flags = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []))
const VALUE_FLAGS = [
  '--at',
  '--tz',
  '--shorts',
  '--shorts-time',
  '--thumb',
  '--visibility',
  '--playlist',
  '--account',
  '--wait',
  '--after',
  '--short',
  '--profile',
  '--spacing'
]
const positional = args
  .slice(1)
  .filter((a, i, all) => !a.startsWith('--') && !VALUE_FLAGS.includes(all[i - 1]))
const W = positional[0] ? resolve(positional[0]) : null
const JSON_OUT = has('--json')
const DRY = has('--dry-run')

const stop = (m) => {
  console.error('PROBLEM: ' + m)
  process.exit(2)
}
const warnings = []
const warn = (m) => warnings.push(m)
const readJson = (p, d) => {
  if (!existsSync(p)) return d
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch (e) {
    stop(`${p} is not valid JSON (${e.message})`)
  }
}
const writeJson = (p, o) => writeFileSync(p, JSON.stringify(o, null, 2) + '\n')

// ---------- the key and the profile (open-source copy: env.mjs + the config; internal copy: tts-setup.mjs) ----------
let envGet = (n) => process.env[n] || null
let envHint = 'the environment or the .env file'
try {
  const E = await import('./env.mjs')
  envGet = (n) => E.env(n, W || undefined) || null
  envHint = "the environment or the project's .env (next to faceless-youtube.config.json)"
} catch {
  try {
    const T = await import('./tts-setup.mjs')
    envGet = (n) => T.envKey(n)
    envHint = "the environment or the repo's .env"
  } catch {}
}
const config = S.loadConfig ? S.loadConfig(W || undefined) : null
const API1 = (envGet('ZERNIO_API_URL') || 'https://zernio.com/api/v1').replace(/\/$/, '')
const API2 = 'https://api.zernio.com/v2'
const KEY = envGet('ZERNIO_API_KEY')
const needKey = () => {
  if (!KEY)
    stop(
      `no ZERNIO_API_KEY: create one in Zernio (zernio.com › Settings › API keys) and set it in ${envHint}. Without it, publish by hand (SKILL.md §8).`
    )
}

// ---------- HTTP ----------
const HINTS = {
  401: 'the key was rejected (wrong, revoked or expired): create a new one in Zernio and replace ZERNIO_API_KEY',
  402: 'the Zernio account is paused or has no balance left, or a payment failed: Zernio › Billing',
  403: "this key isn't allowed to do that (or the account's plan doesn't include it)",
  404: 'not found: the post, profile or account id is wrong or was deleted',
  429: 'rate-limited or the account is in a publishing cooldown: wait a few minutes and try again'
}
/** The Idempotency-Key v2 wants on writes: the same call with the same body replays Zernio's first answer. */
const idemKey = (path, body) =>
  'faceless-' +
  createHash('sha256')
    .update(`${path}\n${JSON.stringify(body || {})}`)
    .digest('hex')
    .slice(0, 40)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
/**
 * One Zernio call, v2 unless `v: 1`. GETs and DELETEs retry once on a 5xx or a network blip; creating a post never
 * retries. v2 writes carry an Idempotency-Key made from the call, so sending the same post twice can't post twice.
 */
async function api(
  method,
  path,
  body,
  {
    retry = method === 'GET' || method === 'DELETE',
    v = 2,
    idem = v === 2 && method === 'POST'
  } = {}
) {
  needKey()
  const API = v === 1 ? API1 : API2
  for (let attempt = 0; ; attempt++) {
    let r
    try {
      r = await fetch(API + path, {
        method,
        headers: {
          Authorization: `Bearer ${KEY}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(idem ? { 'Idempotency-Key': idemKey(path, body) } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(120000)
      })
    } catch (e) {
      if (retry && attempt === 0) {
        await sleep(2000)
        continue
      }
      stop(
        `can't reach ${new URL(API).host} (${e.cause?.code || e.message}): offline, or blocked by a firewall`
      )
    }
    const text = await r.text()
    let data = {}
    try {
      data = text ? JSON.parse(text) : {}
    } catch {}
    if (r.status >= 500 && retry && attempt === 0) {
      await sleep(2000)
      continue
    }
    return { status: r.status, ok: r.ok, data }
  }
}
/** Zernio's error code and message: v2 nests them in `error`, v1 puts a string there (or a top-level `code`). */
const errorOf = (data = {}) =>
  typeof data.error === 'object' && data.error
    ? { code: data.error.code, message: data.error.message }
    : { code: data.code, message: data.error || data.message }
const fail = (what, res) => {
  const e = errorOf(res.data)
  stop(
    `Zernio ${what}: HTTP ${res.status}${e.code ? ` (${e.code})` : ''}. ${HINTS[res.status] || e.message || ''}${
      res.data.funding_url ? ` ${res.data.funding_url}` : ''
    }`
  )
}
/** A list answer's items: v2 `data`, v1 under its own name. */
const itemsOf = (data, v1key) => data?.data || data?.[v1key] || []
const withId = (x) => ({ ...x, _id: x._id || x.id })
/** A post in the shape this script reads (v1's): `_id`, and each platform's failure in `errorMessage`. */
function postOf(data) {
  const p = data?.post || data || {}
  return {
    ...p,
    _id: p._id || p.id,
    platforms: (p.platforms || []).map((x) => ({
      ...x,
      errorMessage:
        x.errorMessage || (typeof x.error === 'object' ? x.error?.message : x.error) || null
    }))
  }
}
/** The API version a post was made with: v2 unless publish.json says otherwise; a post from before v2 is v1. */
const apiOf = (item) => item.api || (item.postId ? 1 : 2)
async function get(path, what) {
  const res = await api('GET', path)
  if (!res.ok) fail(what, res)
  return res.data
}

// ---------- profile and accounts ----------
const PLATFORMS = ['youtube', 'tiktok', 'instagram']
async function profile(saved) {
  const want =
    flag('--profile', null) ||
    saved ||
    envGet('ZERNIO_PROFILE_ID') ||
    config?.integrations?.zernio?.profileId ||
    null
  const profiles = itemsOf(await get('/profiles?limit=100', 'list profiles'), 'profiles').map(
    withId
  )
  if (want) {
    const p = profiles.find((x) => x._id === want || x.name === want)
    if (!p)
      stop(
        `no Zernio profile "${want}" (have: ${profiles.map((x) => `${x.name} ${x._id}`).join(', ') || 'none'})`
      )
    return p
  }
  if (profiles.length === 1) return profiles[0]
  const def = profiles.find((x) => x.isDefault)
  if (def) {
    warn(
      `several Zernio profiles: using the default one, "${def.name}" (--profile or ZERNIO_PROFILE_ID picks another)`
    )
    return def
  }
  stop(
    profiles.length
      ? `several Zernio profiles and none is the default: pass --profile <id> or set ZERNIO_PROFILE_ID (${profiles.map((x) => `${x.name} ${x._id}`).join(', ')})`
      : 'no Zernio profile yet: create one and connect the YouTube channel in Zernio first'
  )
}
async function accounts(profileId) {
  const list = itemsOf(
    await get(`/accounts?profileId=${encodeURIComponent(profileId)}&limit=100`, 'list accounts'),
    'accounts'
  ).map((a) => ({
    ...withId(a),
    isActive: a.isActive ?? a.status !== 'disconnected',
    needsReconnection: a.needsReconnection ?? a.status === 'disconnected'
  }))
  const pid = (a) => (typeof a.profileId === 'object' ? a.profileId?._id : a.profileId)
  return list.filter(
    (a) => PLATFORMS.includes(a.platform) && (!a.profileId || pid(a) === profileId)
  )
}
/** The next free slot of the profile's default queue, {at (ISO), timezone}, or null when it has none. */
async function nextSlot(profileId) {
  const q = await api('GET', `/profiles/${encodeURIComponent(profileId)}/queues?limit=100`)
  if (!q.ok) return null
  const queues = itemsOf(q.data, 'queues').map(withId)
  const queue =
    queues.find((x) => x.isDefault && x.active !== false) || queues.find((x) => x.active !== false)
  if (!queue) return null
  const r = await api(
    'GET',
    `/profiles/${encodeURIComponent(profileId)}/queues/${encodeURIComponent(queue._id)}/slots/next`
  )
  const at = r.ok ? r.data.slot || r.data.nextSlot : null
  return at ? { at, timezone: r.data.timezone || queue.timezone || null } : null
}
/** {youtube: account, tiktok: account, …}: the one connected account per platform, or the --account pick. */
function pickAccounts(list) {
  const chosen = Object.fromEntries(
    flags('--account').map((kv) => {
      const [p, id] = kv.split('=')
      if (!PLATFORMS.includes(p) || !id) stop(`--account wants platform=<accountId>, got "${kv}"`)
      return [p, id]
    })
  )
  const out = {}
  for (const p of PLATFORMS) {
    const ofP = list.filter((a) => a.platform === p)
    const live = ofP.filter((a) => a.isActive !== false && !a.needsReconnection)
    if (chosen[p]) {
      const a = ofP.find((x) => x._id === chosen[p])
      if (!a) stop(`--account ${p}=${chosen[p]} isn't one of this profile's ${p} accounts`)
      out[p] = a
    } else if (live.length === 1) out[p] = live[0]
    else if (live.length > 1)
      stop(
        `${live.length} ${p} accounts in this profile: pick one with --account ${p}=<id> (${live.map((a) => `${a.username || a.displayName} ${a._id}`).join(', ')})`
      )
    else if (ofP.length) warn(`the ${p} account needs reconnecting in Zernio: skipped until then`)
  }
  return out
}
const who = (a) => (a ? `${a.displayName || a.username || a._id}` : '—')

// ---------- time (wall-clock times in the channel's timezone) ----------
const validTz = (tz) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}
const parseOffsets = (s) =>
  String(s)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const m = x.match(/^\+(\d{1,2})d(?:@(\d{2}:\d{2}))?$/)
      if (!m) stop(`a Shorts offset is "+<days>d" or "+<days>d@HH:mm", got "${x}"`)
      return { days: Number(m[1]), time: m[2] || null, label: x }
    })
const human = (date, time, tz) => `${date} ${time} (${tz})`

// ---------- spacing between posts on one network (spacing.mjs, references/zernio.md › Spacing) ----------
/** The rule for this video, or null when it's off: the config's publish.spacing, style.json, --spacing / --no-spacing. */
function spacingRule(style) {
  const once = has('--no-spacing')
    ? false
    : flag('--spacing', null)
      ? SP.parseSpacingFlag(flag('--spacing', ''))
      : undefined
  try {
    return SP.resolveSpacing(config?.publish?.spacing, style.spacing, once)
  } catch (e) {
    stop(e.message)
  }
}
/** The profile's posts around [fromMs, toMs] as busy slots, minus this video's own; null when they can't be read. */
async function busySlots(profileId, fromMs, toMs, exclude, tz) {
  if (!KEY) {
    warn("no ZERNIO_API_KEY: the spacing rule can't see the profile's other posts")
    return null
  }
  const posts = []
  let cursor = null
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({
      profileId,
      fromDate: new Date(fromMs).toISOString(),
      toDate: new Date(toMs).toISOString(),
      sort: 'scheduled-asc',
      limit: '100',
      ...(cursor ? { cursor } : {})
    })
    const r = await api('GET', `/posts?${q}`)
    if (!r.ok) {
      warn(
        `couldn't list the profile's posts (HTTP ${r.status}): the spacing rule only counts this video's own posts`
      )
      return null
    }
    posts.push(...itemsOf(r.data, 'posts').map(postOf))
    cursor = r.data.pagination?.nextCursor || null
    if (!cursor) break
  }
  return SP.busyFromPosts(posts, { exclude, fallbackTz: tz })
}
const ownPostIds = (pub) =>
  [pub?.long?.postId, ...(pub?.shorts || []).map((x) => x.postId)].filter(Boolean)

// ---------- files ----------
const ytUrl = (u) => /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(String(u || ''))
const MIME = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.srt': 'application/x-subrip',
  '.vtt': 'text/vtt'
}
/**
 * The subtitle track to send with a video ({file, language}), or a problem: Zernio takes SRT or WebVTT, ≤ 1 MB, with
 * a BCP-47 language (en, es, pt-BR), and passes every track to YouTube (TikTok and Instagram ignore it).
 */
function subtitleTrack(dir, file, language, label, problems) {
  const p = join(dir, file)
  if (!existsSync(p)) {
    problems.push(
      `${label}: no ${file} to upload as subtitles (render it first, or --no-subtitles)`
    )
    return null
  }
  if (!/\.(srt|vtt)$/i.test(file)) {
    problems.push(`${label}: ${file} isn't an .srt or .vtt file`)
    return null
  }
  if (statSync(p).size > 1048576) {
    problems.push(`${label}: ${file} is over Zernio's 1 MB subtitle limit`)
    return null
  }
  if (!readFileSync(p, 'utf8').includes('-->')) {
    problems.push(`${label}: ${file} has no timed cues (not valid SRT or WebVTT)`)
    return null
  }
  if (!/^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(String(language || ''))) {
    problems.push(
      `${label}: the subtitle language "${language}" isn't a code like en, es or pt-BR (youtube.json › language)`
    )
    return null
  }
  return { file, language }
}
/**
 * YouTube's AI disclosure (containsSyntheticMedia) for the video in `dir`: youtube.json's answer, else true when it
 * uses AI (an AI voiceover, i.e. any video but a presenter's, or generated illustrations), as youtube-meta.mjs reads it.
 */
function aiDisclosure(dir, yt) {
  if (typeof yt.containsSyntheticMedia === 'boolean') return yt.containsSyntheticMedia
  const st = readJson(join(dir, 'style.json'), {})
  return (
    Boolean(st.voice && st.format !== 'presenter') ||
    st.illustrations === true ||
    st.mode === 'storyteller'
  )
}
// the channel's languages as YouTube language tags (style.mjs: the config's identity.languages, or channel.md)
const CHANNEL_LANGS = S.channelLanguages ? S.channelLanguages(W || undefined) : []
/**
 * YouTube's language fields for the video in `dir`: `defaultLanguage` (its title and description) and
 * `defaultAudioLanguage` (what's spoken). youtube.json's own fields win; otherwise both are the channel's tag for
 * the video's language (youtube.json › language, else style.json's). TikTok and Instagram take no language.
 */
function languageFields(dir, yt) {
  const st = readJson(join(dir, 'style.json'), null) || readJson(join(W, 'style.json'), {})
  const lang = yt.language || st.language
  const tag = S.youtubeLanguage ? S.youtubeLanguage(lang, CHANNEL_LANGS) : lang || null
  const out = {}
  if (yt.defaultLanguage || tag) out.defaultLanguage = yt.defaultLanguage || tag
  if (yt.defaultAudioLanguage || tag) out.defaultAudioLanguage = yt.defaultAudioLanguage || tag
  return out
}
/** The language fields' problems (not a tag YouTube takes) and warnings (a language the channel doesn't list). */
function checkLanguage(fields, label, problems) {
  const tagRe = S.LANGUAGE_TAG || /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/
  for (const [k, v] of Object.entries(fields))
    if (!tagRe.test(v))
      problems.push(
        `${label}: ${k} "${v}" isn't a language tag YouTube takes (en, es, pt-BR, es-419)`
      )
  const base = (t) => String(t).split('-')[0].toLowerCase()
  if (
    fields.defaultAudioLanguage &&
    CHANNEL_LANGS.length &&
    !CHANNEL_LANGS.some((t) => base(t) === base(fields.defaultAudioLanguage))
  )
    warn(
      `${label} is in "${fields.defaultAudioLanguage}", which isn't one of the channel's languages (${CHANNEL_LANGS.join(', ')}): right channel? Add it to the channel's languages if it is`
    )
}
const languageLine = (f) =>
  !f.defaultLanguage && !f.defaultAudioLanguage
    ? 'language: not set (youtube.json has no language)'
    : f.defaultLanguage === f.defaultAudioLanguage
      ? `language: ${f.defaultLanguage} (YouTube's video language and title and description language)`
      : `language: video ${f.defaultAudioLanguage || '—'} · title and description ${f.defaultLanguage || '—'}`
const withSubs = (item, url) =>
  url ? { subtitles: [{ url, language: item.subtitles.language }] } : {}
function duration(file) {
  try {
    return Number(
      execFileSync(
        'ffprobe',
        ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
        {
          encoding: 'utf8'
        }
      ).trim()
    )
  } catch {
    return null
  }
}
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`
const shortDirs = (w) => {
  const root = join(w, 'shorts')
  if (!existsSync(root)) return []
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'youtube.json')))
    .map((d) => join(root, d.name))
    .sort()
}
/** youtube-meta.mjs's verdict on a folder; for a Short whose long video isn't public yet, the placeholder link passes. */
function metaProblems(dir, longPending) {
  try {
    execFileSync(process.execPath, [join(here, 'youtube-meta.mjs'), dir], { stdio: 'pipe' })
    return []
  } catch (e) {
    const lines = String(e.stderr || '')
      .split('\n')
      .filter((l) => l.startsWith('PROBLEM: '))
      .map((l) => l.slice(9))
    return lines.filter((l) => !(longPending && /longVideo|does not link the long video/.test(l)))
  }
}

/**
 * The long video's playlist, {id, title, from}: --playlist <id> (or none) wins, then style.json's `playlist`
 * (setup.mjs: {key, id, title}, an ID, or "none"), then youtube.json's {id, title}. id null = no playlist.
 */
function playlistFor(style, yt) {
  const want = flag('--playlist', null)
  if (want && /^(none|off)$/i.test(want)) return { id: null, from: '--playlist none' }
  if (want) {
    if (!S.PLAYLIST_ID.test(want))
      stop(`--playlist wants a YouTube playlist ID (PL…) or none, got ${want}`)
    const title = [S.stylePlaylist(style), yt.playlist].find((p) => p?.id === want)?.title
    return { id: want, title: title || null, from: '--playlist' }
  }
  const own = S.stylePlaylist(style)
  const ytPl = yt.playlist?.id && S.PLAYLIST_ID.test(yt.playlist.id) ? yt.playlist : null
  if (own && ytPl && ytPl.id !== own.id)
    warn(
      `youtube.json's playlist (${ytPl.id}) isn't style.json's (${own.id}): style.json's goes; fix youtube.json (§6)`
    )
  if (own)
    return {
      id: own.id,
      title: own.title || null,
      from: `style.json${own.key ? `: playlist ${own.key}` : ''}`
    }
  if (style.playlist === 'none' || style.format === 'short')
    return { id: null, from: style.format === 'short' ? 'a Short' : 'style.json says none' }
  if (ytPl) return { id: ytPl.id, title: ytPl.title || null, from: 'youtube.json' }
  return { id: null, from: 'none set' }
}

// ---------- publish.json ----------
const PUB = () => join(W, 'publish.json')
const loadPub = () => readJson(PUB(), null)
const savePub = (p) => {
  p.updatedAt = new Date().toISOString()
  writeJson(PUB(), p)
}
const needW = () => {
  if (!W || !existsSync(W)) stop(`${cmd} needs the video folder: zernio.mjs ${cmd} <$W> …`)
}
const needConfirm = () => {
  if (!has('--confirm') && !DRY)
    stop(
      `${cmd} posts to the user's channels: show them the plan (zernio.mjs plan) and pass --confirm only after they said yes to it (--dry-run prints what would be sent)`
    )
}

// ---------- uploads (reused for 6 days: Zernio drops unused uploads after 7) ----------
async function upload(pub, file, v = 2) {
  const st = statSync(file)
  const keyOf = `${v === 1 ? 'v1:' : ''}${relative(W, file)}:${st.size}:${Math.round(st.mtimeMs)}`
  pub.uploads ||= {}
  const prev = pub.uploads[keyOf]
  if (prev && Date.now() - Date.parse(prev.at) < 6 * 86400000) return prev.url
  const contentType = MIME[extname(file).toLowerCase()]
  if (!contentType) stop(`can't upload ${file}: Zernio takes MP4/MOV videos and PNG/JPEG pictures`)
  if (st.size > 5 * 1073741824) stop(`${file} is over Zernio's 5 GB upload limit`)
  if (DRY) return `<upload ${basename(file)}>`
  // shorts/1-x/out/short.mp4 → shorts-1-x-out-short.mp4: every Short's file has its own name
  const meta = { filename: relative(W, file).replace(/[\\/]+/g, '-'), contentType, size: st.size }
  const res =
    v === 1
      ? await api('POST', '/media/presign', meta, { v: 1 })
      : await api('POST', '/media/uploads', meta)
  if (!res.ok) fail(`upload ${basename(file)}`, res)
  process.stdout.write(`uploading ${relative(W, file)} (${mb(st.size)})… `)
  const put = await fetch(res.data.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: readFileSync(file)
  }).catch((e) => stop(`upload of ${basename(file)} failed: ${e.cause?.code || e.message}`))
  if (!put.ok) stop(`upload of ${basename(file)} failed: HTTP ${put.status} from the storage`)
  let url = res.data.publicUrl
  if (v === 2) {
    // v2: the upload is confirmed before its url can go in a post
    const done = await api(
      'POST',
      `/media/uploads/${encodeURIComponent(res.data.id)}/complete`,
      null,
      {
        idem: false
      }
    )
    if (!done.ok) fail(`confirm the upload of ${basename(file)}`, done)
    url = done.data.url || res.data.url
  }
  console.log('done')
  pub.uploads[keyOf] = { url, at: new Date().toISOString() }
  savePub(pub)
  return url
}

// ---------- post bodies ----------
function longBody(pub, yt, videoUrl, thumbUrl, subsUrl) {
  const L = pub.long
  const psd = {
    title: yt.title,
    visibility: L.visibility,
    categoryId: String(yt.categoryId || '28'),
    madeForKids: !!yt.madeForKids,
    containsSyntheticMedia: aiDisclosure(W, yt),
    ...languageFields(W, yt)
  }
  if (L.playlistId) psd.playlistId = L.playlistId
  if (L.firstComment && yt.pinnedComment) psd.firstComment = yt.pinnedComment
  return {
    content: yt.description,
    mediaItems: [
      {
        type: 'video',
        url: videoUrl,
        ...(thumbUrl ? { thumbnail: thumbUrl } : {}),
        ...withSubs(L, subsUrl)
      }
    ],
    platforms: [{ platform: 'youtube', accountId: L.accounts.youtube, platformSpecificData: psd }],
    tags: yt.tags || [],
    ...when(pub, L)
  }
}
function when(pub, item) {
  if (item.mode === 'now') return { publishNow: true }
  if (item.mode === 'queue') return { queuedFromProfile: pub.profileId }
  return { scheduledFor: `${item.date}T${item.time}:00`, timezone: pub.timezone }
}
/** A Short's YouTube description with the long video's link, or with the placeholder line taken out for now. */
function shortDescription(yt, url) {
  const ph = String(yt.longVideo || '').trim()
  let d = String(yt.description || '')
  if (url) {
    if (ph && !ytUrl(ph)) d = d.split(ph).join(url)
    if (!d.includes(url)) d += `\n${url}`
    return d
  }
  if (ytUrl(ph)) return d
  return ph
    ? d
        .split('\n')
        .filter((l) => !l.includes(ph))
        .join('\n')
    : d
}
function shortBody(pub, s, yt, videoUrl, coverUrl, url, subsUrl) {
  const vis = pub.long.visibility
  const platforms = []
  const A = s.accounts
  if (A.youtube)
    platforms.push({
      platform: 'youtube',
      accountId: A.youtube,
      platformSpecificData: {
        title: yt.title,
        visibility: vis,
        categoryId: String(yt.categoryId || '28'),
        madeForKids: !!yt.madeForKids,
        containsSyntheticMedia: aiDisclosure(join(W, s.folder), yt),
        ...languageFields(join(W, s.folder), yt)
      }
    })
  if (A.tiktok && String(yt.tiktok?.caption || '').trim())
    platforms.push({
      platform: 'tiktok',
      accountId: A.tiktok,
      customContent: yt.tiktok.caption,
      platformSpecificData: {
        tiktokSettings: {
          privacy_level: vis === 'public' ? 'PUBLIC_TO_EVERYONE' : 'SELF_ONLY',
          allow_comment: true,
          allow_duet: true,
          allow_stitch: true,
          // the user saw this post in the plan and said yes (SKILL.md §9b): TikTok's consent flags
          content_preview_confirmed: true,
          express_consent_given: true,
          video_made_with_ai: yt.tiktok.aiLabel === true,
          ...(coverUrl ? { video_cover_image_url: coverUrl } : {})
        }
      }
    })
  if (A.instagram && String(yt.instagram?.caption || '').trim())
    platforms.push({
      platform: 'instagram',
      accountId: A.instagram,
      customContent: yt.instagram.caption,
      platformSpecificData: {
        shareToFeed: true,
        isAiGenerated: yt.instagram.aiLabel === true,
        ...(coverUrl ? { instagramThumbnail: coverUrl } : {})
      }
    })
  return {
    content: shortDescription(yt, url),
    mediaItems: [
      {
        type: 'video',
        url: videoUrl,
        ...(coverUrl ? { thumbnail: coverUrl } : {}),
        ...withSubs(s, subsUrl)
      }
    ],
    platforms,
    tags: yt.tags || [],
    ...when(pub, s)
  }
}
/**
 * A post body for v2. The builders above write v1's (the version a post with subtitles still goes through): v2 takes
 * each platform's settings as `platformOptions` (TikTok's in camelCase), every cover as `thumbnailUrl`, and refuses any
 * field it doesn't know.
 */
function toV2(body) {
  const thumb = body.mediaItems?.[0]?.thumbnail || null
  const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined))
  return {
    ...body,
    mediaItems: (body.mediaItems || []).map(({ subtitles, thumbnail, ...m }) => m),
    platforms: (body.platforms || []).map(({ platformSpecificData: d = {}, ...p }) => {
      let o
      if (p.platform === 'tiktok') {
        const t = d.tiktokSettings || {}
        o = {
          privacyLevel: t.privacy_level,
          allowComment: t.allow_comment,
          allowDuet: t.allow_duet,
          allowStitch: t.allow_stitch,
          contentPreviewConfirmed: t.content_preview_confirmed,
          expressConsentGiven: t.express_consent_given,
          videoMadeWithAi: t.video_made_with_ai,
          thumbnailUrl: t.video_cover_image_url
        }
      } else if (p.platform === 'instagram') {
        const { instagramThumbnail, ...rest } = d
        o = { ...rest, thumbnailUrl: instagramThumbnail }
      } else o = { ...d, thumbnailUrl: thumb || undefined }
      return { ...p, platformOptions: defined(o) }
    })
  }
}
/** Creates a post: v2, or v1 for a post that carries subtitles. Returns the answer; `item.api` remembers which. */
async function createPost(item, body, v) {
  item.api = v
  return v === 1
    ? api('POST', '/posts', body, { retry: false, v: 1 })
    : api('POST', '/posts', toV2(body), { retry: false })
}
const bodyFor = (body, v) => (v === 1 ? body : toV2(body))

/** A 409: v1 names the post it already had; v2 refuses the same video to the same account within 24 hours. */
function duplicate(label, item) {
  if (item.postId)
    warn(
      `Zernio already had this exact post for ${label} (${item.postId}): recorded it instead of posting twice`
    )
  else
    stop(
      `Zernio refused ${label} as a duplicate of a post it got in the last 24 hours: find it in Zernio's dashboard (cancel it there, or wait), then run this again`
    )
}
/** Records a create-post answer: the id, the overall and per-platform status, YouTube's URL when there is one. */
function record(item, res) {
  const post = res.ok || res.status === 207 ? postOf(res.data) : {}
  item.postId = post._id || res.data.existingPostId || item.postId
  if (res.data.warnings?.length)
    item.zernioWarnings = res.data.warnings.map((w) =>
      typeof w === 'string' ? w : w.message || JSON.stringify(w)
    )
  item.status = post.status || (res.status === 409 ? 'duplicate' : null)
  item.platformStatus = Object.fromEntries(
    (post.platforms || []).map((p) => [p.platform, p.status || null])
  )
  for (const p of res.data.platformResults || [])
    if (p.status) item.platformStatus[p.platform] = p.status + (p.error ? `: ${p.error}` : '')
  item.urls = {
    ...(item.urls || {}),
    ...Object.fromEntries(
      (post.platforms || [])
        .filter((p) => p.platformPostUrl || (p.platform === 'youtube' && p.platformPostId))
        .map((p) => [
          p.platform,
          p.platformPostUrl || `https://www.youtube.com/watch?v=${p.platformPostId}`
        ])
    )
  }
  if (post.scheduledFor && item.tz && !Number.isNaN(Date.parse(post.scheduledFor))) {
    const at = partsIn(Date.parse(post.scheduledFor), item.tz)
    item.date = at.date
    item.time = at.time
  }
  item.at = new Date().toISOString()
}
const errorsOf = (post) =>
  (post.platforms || [])
    .filter((p) => p.status === 'failed' && p.errorMessage)
    .map((p) => `${p.platform}: ${p.errorMessage}`)

// ---------- the summary after an upload: every resource with its link, and what's left to check by hand ----------
/** The topic bank values publish.json gives: status, youtube_url, related_links. */
function topicValues(pub) {
  const live = pub.long.status === 'published' || pub.long.manual
  return {
    status: live ? 'published' : pub.long.postId ? 'scheduled' : null,
    youtube_url: pub.long.urls?.youtube || null,
    related_links: pub.shorts.flatMap((s) => Object.values(s.urls || {})).join(';')
  }
}
const clip = (s, n) => {
  const t = String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}
const PLATFORM_NAME = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram Reels' }
/**
 * {rows, notes, todo}: one row per resource and platform (the long video, then each Short on each platform it goes
 * to or was skipped on) with when, status and link; and the manual checks left, problems first. Reads publish.json
 * and the youtube.json files only: no Zernio call (`check` refreshes the statuses and links first).
 */
function summarize(pub) {
  const L = pub.long
  const rel = relative(process.cwd(), W)
  const w = !rel ? '.' : rel.startsWith('..') ? W : rel
  const $W = /\s/.test(w) ? `"${w}"` : w
  const yt = readJson(join(W, 'youtube.json'), {})
  const longUrl = L.urls?.youtube || null
  const statusOf = (it, pf) => {
    const ps = it.platformStatus?.[pf]
    if (ps && ps !== 'pending') return ps
    return it.status || ps || (it.postId ? 'sent' : 'not scheduled yet')
  }
  const rows = [
    {
      resource: `Long video: ${clip(L.title || yt.title, 50)}`,
      platform: 'YouTube',
      when: L.date ? `${L.date} ${L.time}` : '—',
      status: L.manual ? 'uploaded by hand' : statusOf(L, 'youtube'),
      link: longUrl || '—'
    }
  ]
  const notes = []
  const notConnected = new Set()
  const shorts = pub.shorts.map((s) => ({
    s,
    sy: readJson(join(W, s.folder, 'youtube.json'), {}),
    name: `Short ${s.n}`
  }))
  for (const { s, sy, name } of shorts) {
    const resource = `${name}: ${clip(s.title || sy.title, 40)}`
    const when = s.date
      ? `${s.date} ${s.time}`
      : `${s.offset || `+${s.days}d`} after the long video`
    for (const pf of Object.keys(s.accounts || {}))
      rows.push({
        resource,
        platform: pf === 'youtube' ? 'YouTube Shorts' : PLATFORM_NAME[pf],
        when,
        status: statusOf(s, pf),
        link: s.urls?.[pf] || '—'
      })
    for (const sk of s.skipped || []) {
      const [pf, ...why] = sk.split(': ')
      if (/not connected/.test(sk)) notConnected.add(PLATFORM_NAME[pf] || pf)
      else
        rows.push({
          resource,
          platform: pf === 'youtube' ? 'YouTube Shorts' : PLATFORM_NAME[pf] || pf,
          when: '—',
          status: `skipped: ${why.join(': ')}`,
          link: '—'
        })
    }
  }
  if (notConnected.size)
    notes.push(`Not connected in Zernio, so not posted there: ${[...notConnected].join(', ')}.`)

  const todo = []
  // problems first: a platform that failed
  for (const it of [L, ...pub.shorts]) {
    const label = it === L ? 'Long video' : `Short ${it.n}`
    const errs = it.errors?.length
      ? it.errors
      : Object.entries(it.platformStatus || {})
          .filter(([, st]) => /fail/.test(String(st)))
          .map(([pf, st]) => `${pf}: ${st}`)
    for (const e of errs) {
      const [pf, ...rest] = e.split(': ')
      const why = rest.join(': ').replace(/^failed(: )?/, '')
      const where =
        it === L && pf === 'youtube'
          ? 'YouTube'
          : pf === 'youtube'
            ? 'YouTube Shorts'
            : PLATFORM_NAME[pf] || pf
      todo.push(
        `**${label}** failed on ${where}${why ? ` (${why})` : ''}: fix it, then retry it in Zernio (or \`zernio.mjs cancel\` and plan again)`
      )
    }
  }
  // the long video, in YouTube Studio
  const plName = L.playlistId
    ? `${L.playlistTitle ? `"${L.playlistTitle}"` : 'the playlist'} (https://www.youtube.com/playlist?list=${L.playlistId})`
    : null
  if (L.manual && plName)
    todo.push(`**Long video** · Studio › Content › Playlist: add it to ${plName}`)
  if (!L.postId && !L.manual)
    todo.push(
      `**Long video** isn't scheduled yet: show the plan, then \`zernio.mjs long ${$W} --confirm\` (§8b)`
    )
  if (L.postId) {
    const at =
      L.mode === 'now'
        ? 'is live'
        : `goes ${L.visibility} at ${human(L.date, L.time, pub.timezone)}`
    todo.push(
      `**Long video** · Studio › Content: title, description, tags and thumbnail match \`youtube.json\`, and it ${at}`
    )
    // Zernio sends the playlist with the post; if YouTube refused it, the video is up but in no playlist
    if (plName && (L.errors || []).some((e) => /playlist/i.test(e)))
      todo.push(`**Long video** · the playlist couldn't be set: add it to ${plName} in Studio`)
    else if (plName) todo.push(`**Long video** · Studio › Content › Playlist: it's in ${plName}`)
    if (aiDisclosure(W, yt))
      todo.push('**Long video** · Studio › Details: "Altered or synthetic content" says Yes')
    const lf = languageFields(W, yt)
    if (lf.defaultAudioLanguage)
      todo.push(
        `**Long video** · Studio › Details › Language: video language ${lf.defaultAudioLanguage}, title and description language ${lf.defaultLanguage || lf.defaultAudioLanguage}`
      )
    if (yt.pinnedComment)
      todo.push(
        L.firstComment
          ? `**Long video** · pin the first comment (Zernio posts it, it can't pin it): "${clip(yt.pinnedComment, 70)}"`
          : `**Long video** · post and pin the comment: "${clip(yt.pinnedComment, 70)}"`
      )
    if (!L.subtitles)
      todo.push(`**Long video** · Studio › Subtitles: upload \`${yt.captions || 'out/video.srt'}\``)
    todo.push("**Long video** · Studio › Editor › End screen: add it (Zernio can't)")
    const thumbs = yt.thumbnails || []
    if (thumbs.length > 1)
      todo.push(
        `**Long video** · Studio › Test & compare: add the thumbnails (${thumbs.map((t) => basename(t, '.png').replace('thumb-', '')).join(' / ')}); Zernio set only ${L.thumbnail || thumbs[0]}`
      )
  }
  // the Shorts
  const unscheduled = shorts.filter(({ s }) => !s.postId && Object.keys(s.accounts || {}).length)
  if (unscheduled.length)
    todo.push(
      `**${unscheduled.map((x) => x.name).join(', ')}** not scheduled yet: \`zernio.mjs plan ${$W}\`, show it, then \`zernio.mjs shorts ${$W} --confirm\` (§9b)`
    )
  for (const { s, sy, name } of shorts) {
    if (!s.postId) continue
    const A = s.accounts || {}
    if (A.youtube) {
      todo.push(
        `**${name}** · Studio › the Short › Related video: the long video${longUrl ? ` (${longUrl})` : ''} (no API sets it)`
      )
      if (!s.linked)
        todo.push(
          `**${name}** · its YouTube description doesn't link the long video yet: run \`zernio.mjs check ${$W}\` once the long video is out`
        )
    }
    const commentOn = ['youtube', 'tiktok'].filter((pf) => A[pf]).map((pf) => PLATFORM_NAME[pf])
    if (sy.pinnedComment && commentOn.length)
      todo.push(
        `**${name}** · post and pin the comment on ${commentOn.join(' and ')}: "${clip(sy.pinnedComment, 70)}"`
      )
    const labelled = [
      A.tiktok && sy.tiktok?.aiLabel === true && 'TikTok\'s "AI-generated content"',
      A.instagram && sy.instagram?.aiLabel === true && 'Instagram\'s "AI info"'
    ].filter(Boolean)
    const on = Object.keys(A).map((pf) => (pf === 'youtube' ? 'YouTube Shorts' : PLATFORM_NAME[pf]))
    todo.push(
      `**${name}** · check the cover on ${on.join(' and ')} (the right picture, not a random frame)${labelled.length ? ` and that ${labelled.join(' and ')} label is on` : ''}`
    )
  }
  // the topic bank and the links still to come
  const pending = [L, ...pub.shorts].filter(
    (it) => it.postId && it.status !== 'published' && it.status !== 'deleted'
  )
  if (pending.length) {
    const last = pending
      .filter((it) => it.date)
      .map((it) => `${it.date} ${it.time}`)
      .sort()
      .pop()
    todo.push(
      `After ${last ? `${last} (${pub.timezone})` : 'they go out'}: \`zernio.mjs check ${$W}\` for the live links, then the topic bank row`
    )
  }
  const topic = topicValues(pub)
  if (topic.status)
    todo.push(
      `Topic bank row: status \`${topic.status}\`${topic.youtube_url ? `, youtube_url ${topic.youtube_url}` : ''}${topic.related_links ? `, related_links ${topic.related_links}` : ''}`
    )
  return { rows, notes, todo }
}
/** The summary as Markdown: a padded table (readable raw or rendered) and the checklist. */
function renderSummary(pub, sum) {
  const cols = [
    ['Resource', 'resource'],
    ['Platform', 'platform'],
    [`Goes out (${pub.timezone})`, 'when'],
    ['Status', 'status'],
    ['Link', 'link']
  ]
  const cell = (v) => clip(v, 200).replace(/\|/g, '\\|')
  const table = sum.rows.map((r) =>
    cols.map(([, k]) => cell(k === 'status' ? clip(r[k], 45) : r[k]))
  )
  const w = cols.map(([h], i) => Math.max(h.length, ...table.map((r) => r[i].length)))
  const line = (vals) => `| ${vals.map((v, i) => v.padEnd(w[i])).join(' | ')} |`
  return [
    `## Publish summary: ${pub.long.title || ''}`,
    '',
    `Zernio profile ${pub.profileName || pub.profileId} · updated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    '',
    line(cols.map(([h]) => h)),
    `|${w.map((n) => '-'.repeat(n + 2)).join('|')}|`,
    ...table.map(line),
    ...(sum.notes.length ? ['', ...sum.notes] : []),
    '',
    '### Manual checks',
    '',
    ...(sum.todo.length ? sum.todo.map((t) => `- [ ] ${t}`) : ['Nothing left to check by hand.']),
    ''
  ].join('\n')
}
/** Prints the summary and saves it as $W/publish-summary.md. */
function printSummary(pub) {
  const md = renderSummary(pub, summarize(pub))
  writeFileSync(join(W, 'publish-summary.md'), md)
  console.log('\n' + md)
}

// =============================================================================================================
if (cmd === 'status') {
  needKey()
  const p = await profile(null)
  const list = await accounts(p._id)
  const slot = await nextSlot(p._id)
  const out = {
    key: 'found',
    profile: { id: p._id, name: p.name, timezone: p.timezone || null },
    accounts: list.map((a) => ({
      platform: a.platform,
      id: a._id,
      name: who(a),
      active: a.isActive !== false && !a.needsReconnection
    })),
    nextSlot: slot?.at || null,
    warnings
  }
  if (JSON_OUT) console.log(JSON.stringify(out, null, 2))
  else {
    console.log(`key       found (ZERNIO_API_KEY)`)
    console.log(`profile   ${p.name} (${p._id})${p.timezone ? ` · ${p.timezone}` : ''}`)
    for (const pf of PLATFORMS) {
      const ofP = out.accounts.filter((a) => a.platform === pf)
      console.log(
        `${pf.padEnd(10)}${ofP.length ? ofP.map((a) => `${a.name} (${a.id})${a.active ? '' : ' needs reconnecting'}`).join(', ') : 'not connected'}`
      )
    }
    console.log(
      `queue     ${slot ? `next free slot ${slot.at} (${slot.timezone})` : 'no queue slots (plan --queue needs them; use --at instead)'}`
    )
    warnings.forEach((w) => console.warn('warning: ' + w))
  }
} else if (cmd === 'plan') {
  needW()
  needKey()
  const style = readJson(join(W, 'style.json'), {})
  const yt = readJson(join(W, 'youtube.json'), null)
  if (!yt) stop(`no youtube.json in ${W}: package the video first (SKILL.md §6)`)
  const pl = playlistFor(style, yt)
  const prev = loadPub()
  // the long video already with Zernio (or uploaded by hand: --after <url>): keep it as it is and (re-)plan only
  // the Shorts (\`cancel --long\` to redo a Zernio one)
  const after = flag('--after', null)
  if (after && !ytUrl(after)) stop(`--after wants the long video's YouTube URL, got ${after}`)
  let kept = prev?.long?.postId || prev?.long?.manual ? prev.long : null
  if (after && prev?.long?.postId)
    stop(
      `the long video is already with Zernio (post ${prev.long.postId}): --after is for one uploaded by hand`
    )
  const p = await profile(prev?.profileId)
  const accts = pickAccounts(await accounts(p._id))
  if (!accts.youtube)
    stop('no YouTube channel connected to this Zernio profile: connect it in Zernio first')
  const tz =
    (kept && prev.timezone) ||
    flag('--tz', null) ||
    p.timezone ||
    envGet('ZERNIO_TIMEZONE') ||
    Intl.DateTimeFormat().resolvedOptions().timeZone
  if (!validTz(tz)) stop(`"${tz}" isn't a timezone (use an IANA name such as Europe/Madrid)`)
  if (after) {
    const at = partsIn(Date.now(), tz)
    kept = {
      folder: '.',
      mode: 'manual',
      manual: true,
      date: at.date,
      time: at.time,
      tz,
      visibility: 'public',
      title: yt.title,
      playlistId: pl.id,
      playlistTitle: pl.title || null,
      accounts: { youtube: accts.youtube._id },
      channel: who(accts.youtube),
      postId: null,
      status: 'published',
      urls: { youtube: after }
    }
  }
  const keepLong = !!kept
  const mode = keepLong ? kept.mode : has('--now') ? 'now' : has('--queue') ? 'queue' : 'at'
  const now = Date.now()
  let date = null
  let time = null
  if (keepLong) {
    date = kept.date
    time = kept.time
  } else if (mode === 'at') {
    const m = String(flag('--at', '')).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})$/)
    if (!m)
      stop('when does the long video go public? --at "YYYY-MM-DD HH:mm" (or --queue, or --now)')
    ;[, date, time] = m
    if (utcMs(date, time, tz) < now + 20 * 60000)
      stop(`${human(date, time, tz)} is in the past or under 20 minutes away: pick a later time`)
  } else if (mode === 'queue') {
    const slot = await nextSlot(p._id)
    if (!slot) stop('the Zernio profile has no free queue slot: set slots in Zernio, or use --at')
    const at = partsIn(Date.parse(slot.at), tz)
    date = at.date
    time = at.time
    warn(
      `the queue's next slot is ${human(date, time, tz)} now; Zernio assigns the real one when the post is created`
    )
  } else {
    const at = partsIn(now, tz)
    date = at.date
    time = at.time
  }
  const visibility = keepLong ? kept.visibility : flag('--visibility', 'public')
  if (!['public', 'private', 'unlisted'].includes(visibility))
    stop(`--visibility is public, private or unlisted, got ${visibility}`)

  // the long video: files, metadata, Zernio's limits
  const problems = []
  const video = join(W, 'out', 'video.mp4')
  if (!keepLong && !existsSync(video))
    problems.push('no out/video.mp4: render the video first (SKILL.md §5)')
  const thumbs = yt.thumbnails || []
  const letter = flag('--thumb', null)
  const thumb = letter ? thumbs.find((t) => t.includes(`thumb-${letter}.`)) : thumbs[0]
  if (letter && !thumb) problems.push(`no thumbnail ${letter} in youtube.json's thumbnails`)
  if (!keepLong) {
    if (thumb && !existsSync(join(W, thumb))) problems.push(`${thumb} doesn't exist`)
    problems.push(...metaProblems(W, false).map((x) => `youtube.json: ${x}`))
    if (String(yt.title || '').length > 100) problems.push('the title is over 100 characters')
    checkLanguage(languageFields(W, yt), 'the long video', problems)
  }
  const secs = !keepLong && existsSync(video) ? duration(video) : null
  if (secs && secs > 15 * 60)
    warn(
      `the video is ${Math.round(secs / 60)} min: YouTube only takes videos over 15 min from a verified channel (youtube.com/verify, once)`
    )
  if (!keepLong && thumbs.length > 1)
    warn(
      `Zernio sets one thumbnail (${thumb || thumbs[0]}); Test & compare with ${thumbs.map((t) => basename(t, '.png').replace('thumb-', '')).join('/')} is still done in Studio`
    )

  // the Shorts
  // subtitles: their own setting (off by default), for the long video and the Shorts alike
  const wantSubs = has('--subtitles')
    ? true
    : has('--no-subtitles')
      ? false
      : style.uploadSubtitles === true
  const longSubs =
    !keepLong && wantSubs
      ? subtitleTrack(
          W,
          yt.captions || 'out/video.srt',
          yt.language || style.language,
          'long video',
          problems
        )
      : null
  const offsets = parseOffsets(flag('--shorts', style.shortsSchedule || '+2d,+4d,+6d'))
  const shortsTime = flag('--shorts-time', null)
  if (shortsTime && !/^\d{2}:\d{2}$/.test(shortsTime)) stop('--shorts-time is HH:mm')
  const dirs = shortDirs(W)
  const shorts = []
  dirs.forEach((dir, i) => {
    const sy = readJson(join(dir, 'youtube.json'), {})
    const rel = relative(W, dir)
    const done = prev?.shorts?.find((x) => x.folder === rel && x.postId)
    if (done) {
      shorts.push(done)
      return
    }
    const mp4 = join(dir, 'out', 'short.mp4')
    const skip = []
    const accountsFor = {}
    if (!existsSync(mp4)) {
      warn(`${rel}: no out/short.mp4 yet, left out`)
      return
    }
    const off = offsets[i] || offsets[offsets.length - 1]
    if (!offsets[i]) warn(`${rel}: more Shorts than offsets; it reuses ${off.label}`)
    checkLanguage(languageFields(dir, sy), rel, problems)
    const sp = metaProblems(dir, !ytUrl(sy.longVideo))
    problems.push(...sp.map((x) => `${rel}/youtube.json: ${x}`))
    const cover = sy.cover || 'cover/cover.png'
    const coverOk = existsSync(join(dir, cover))
    if (!coverOk) warn(`${rel}: no ${cover}: the platforms pick a frame`)
    const secsS = duration(mp4)
    const size = statSync(mp4).size
    for (const pf of PLATFORMS) {
      const a = accts[pf]
      if (!a) {
        skip.push(`${pf}: not connected`)
        continue
      }
      if (pf !== 'youtube' && !String(sy[pf]?.caption || '').trim()) {
        skip.push(`${pf}: no ${pf}.caption in youtube.json`)
        continue
      }
      if (pf === 'youtube' && secsS && secsS > 180) {
        skip.push('youtube: over 3 min, so not a Short')
        continue
      }
      if (pf === 'instagram' && visibility !== 'public') {
        skip.push('instagram: no private Reels')
        continue
      }
      if (pf === 'instagram' && size > 300 * 1048576) {
        skip.push('instagram: over 300 MB')
        continue
      }
      if (pf === 'tiktok' && secsS && secsS > 600) {
        skip.push('tiktok: over 10 min')
        continue
      }
      accountsFor[pf] = a._id
    }
    if (!Object.keys(accountsFor).length)
      warn(`${rel}: no platform to post to (${skip.join('; ')})`)
    shorts.push({
      n: i + 1,
      folder: rel,
      title: sy.title,
      offset: off.label,
      days: off.days,
      time: off.time || shortsTime,
      cover: coverOk ? cover : null,
      subtitles:
        wantSubs && accountsFor.youtube
          ? subtitleTrack(
              dir,
              sy.captions || 'out/short.srt',
              sy.language || style.language,
              rel,
              problems
            )
          : null,
      accounts: accountsFor,
      skipped: skip,
      postId: null
    })
  })
  if (!dirs.length)
    warn('no Shorts yet (§9): `zernio.mjs plan` again once they are made, then `shorts`')

  if (problems.length) {
    warnings.forEach((w) => console.warn('warning: ' + w))
    problems.forEach((x) => console.error('PROBLEM: ' + x))
    process.exit(2)
  }
  // the spacing rule: a Short that clashes moves to the next day that clears it (same clock time); the long video's
  // time is the user's pick, so a clash there is only a warning
  const rule = spacingRule(style)
  if (rule && date && time) {
    const startMs = utcMs(date, time, tz)
    const lastDays = Math.max(0, ...shorts.map((s) => s.days || 0))
    const busy =
      (await busySlots(
        p._id,
        startMs - 2 * 86400000,
        startMs + (lastDays + 30) * 86400000,
        ownPostIds(prev),
        tz
      )) || []
    if (!keepLong) {
      const c = SP.clashes({ ms: startMs, platforms: ['youtube'], busy, rule, tz })
      for (const x of c)
        warn(
          `spacing: the long video on YouTube: ${x.why}${mode === 'queue' ? ' (the queue time is an estimate)' : ''}; pick another time, or --no-spacing`
        )
    }
    busy.push({ platform: 'youtube', ms: startMs, label: yt.title || 'the long video' })
    for (const s of shorts) {
      const pfs = Object.keys(s.accounts || {})
      if (!pfs.length) continue
      const sDate = s.date || addDays(date, s.days)
      const sTime = s.time || time
      if (!s.postId) {
        let at
        try {
          at = SP.place({ date: sDate, time: sTime, platforms: pfs, busy, rule, tz })
        } catch (e) {
          stop(`Short ${s.n}: ${e.message}`)
        }
        if (at.days) {
          s.plannedOffset ||= s.offset
          s.days += at.days
          s.offset = `+${s.days}d${s.time ? `@${s.time}` : ''}`
          s.spacing = at.moved.map((x) => `${x.platform}: ${x.why}`)
        }
      }
      const ms = utcMs(s.date || addDays(date, s.days), sTime, tz)
      for (const pf of pfs) busy.push({ platform: pf, ms, label: s.title || `Short ${s.n}` })
    }
  }
  const pub = {
    version: 1,
    via: 'zernio',
    profileId: p._id,
    profileName: p.name,
    timezone: tz,
    long: keepLong
      ? kept
      : {
          folder: '.',
          mode,
          date,
          time,
          tz,
          visibility,
          title: yt.title,
          thumbnail: thumb || null,
          subtitles: longSubs,
          playlistId: pl.id,
          playlistTitle: pl.title || null,
          firstComment: !has('--no-first-comment'),
          accounts: { youtube: accts.youtube._id },
          channel: who(accts.youtube),
          postId: null,
          status: null,
          urls: {}
        },
    shorts,
    spacing: rule || false,
    uploads: prev?.uploads || {},
    plannedAt: new Date().toISOString()
  }
  savePub(pub)
  if (JSON_OUT) {
    console.log(JSON.stringify({ ...pub, uploads: undefined, warnings }, null, 2))
    process.exit(0)
  }
  const L = pub.long
  console.log(
    `wrote ${relative(process.cwd(), PUB()).startsWith('..') ? PUB() : relative(process.cwd(), PUB())}\n`
  )
  console.log(`Zernio profile  ${p.name} · timezone ${tz}`)
  console.log(`spacing         ${SP.describeSpacing(rule)}`)
  if (keepLong)
    console.log(
      L.manual
        ? `long video      uploaded by hand: ${L.urls.youtube} (the Shorts count from ${human(date, time, tz)})`
        : `long video      already with Zernio (post ${L.postId}, ${L.status}) · ${human(date, time, tz)}`
    )
  else
    console.log(
      `long video      ${mode === 'now' ? 'now' : mode === 'queue' ? `next queue slot (≈ ${human(date, time, tz)})` : human(date, time, tz)} · ${visibility} · YouTube ${L.channel}`
    )
  console.log(`                "${yt.title}"`)
  if (!L.manual)
    console.log(
      `                thumbnail ${thumb || '—'} · ${secs ? `${Math.round(secs / 60)} min · ` : ''}${existsSync(video) ? mb(statSync(video).size) : ''}`
    )
  if (!L.manual)
    console.log(
      `                first comment: ${L.firstComment && yt.pinnedComment ? `"${yt.pinnedComment}" (posted, not pinned: pin it in Studio)` : 'none'}`
    )
  if (!keepLong || after)
    console.log(
      `                playlist: ${L.playlistId ? `${L.playlistTitle ? `"${L.playlistTitle}" ` : ''}${L.playlistId}${L.manual ? ' (add it in Studio)' : ''}` : 'none'} (${pl.from})`
    )
  if (!keepLong)
    console.log(
      `                subtitles: ${L.subtitles ? `${L.subtitles.file} (${L.subtitles.language})` : wantSubs ? '—' : 'not uploaded (uploadSubtitles is off; --subtitles turns it on)'}`
    )
  if (!keepLong)
    console.log(
      `                AI disclosure (altered or synthetic content): ${aiDisclosure(W, yt) ? 'yes' : 'no'}`
    )
  if (!keepLong) console.log(`                ${languageLine(languageFields(W, yt))}`)
  for (const s of shorts) {
    const at = `+${s.days}d after the long video${s.time ? ` at ${s.time}` : ''}${s.spacing ? ` (moved from ${s.plannedOffset} by the spacing rule)` : ''}`
    const to = Object.keys(s.accounts)
    console.log(
      `Short ${s.n}         ${at} → ${to.length ? to.join(' + ') : 'nowhere'} · "${s.title}"${s.accounts.youtube ? ` · ${languageLine(languageFields(join(W, s.folder), readJson(join(W, s.folder, 'youtube.json'), {}))).replace(/ \(.*\)$/, '')} (YouTube)` : ''}${s.subtitles ? ` · subtitles ${s.subtitles.language} (YouTube)` : ''}${s.skipped.length ? `\n                skipped: ${s.skipped.join('; ')}` : ''}${s.spacing ? `\n                spacing: ${s.spacing.join('; ')}` : ''}`
    )
  }
  console.log(
    `\nNot done by Zernio (still in Studio): ${L.subtitles || L.manual ? '' : 'subtitles (out/video.srt), '}the end screen, Test & compare, pinning the comment, the Shorts' Related video.`
  )
  warnings.forEach((w) => console.warn('warning: ' + w))
  console.log(
    '\nNext: show this to the user and ask; on yes: zernio.mjs long $W --confirm (then shorts $W --confirm).'
  )
} else if (cmd === 'long') {
  needW()
  needConfirm()
  const pub = loadPub()
  if (!pub) stop('no publish.json: run `zernio.mjs plan` first')
  const L = pub.long
  if (L.postId && !has('--force'))
    stop(
      `the long video is already with Zernio (post ${L.postId}, ${L.status}): \`check\` shows where it is`
    )
  if (L.mode === 'at' && utcMs(L.date, L.time, pub.timezone) < Date.now() + 10 * 60000)
    stop(
      `the planned time ${human(L.date, L.time, pub.timezone)} has passed: plan again with a new --at`
    )
  const yt = readJson(join(W, 'youtube.json'), null)
  const v = L.subtitles ? 1 : 2
  const videoUrl = await upload(pub, join(W, 'out', 'video.mp4'), v)
  const thumbUrl = L.thumbnail ? await upload(pub, join(W, L.thumbnail), v) : null
  const subsUrl = L.subtitles ? await upload(pub, join(W, L.subtitles.file), v) : null
  const body = longBody(pub, yt, videoUrl, thumbUrl, subsUrl)
  if (DRY) {
    console.log(JSON.stringify(bodyFor(body, v), null, 2))
    process.exit(0)
  }
  const res = await createPost(L, body, v)
  if (!res.ok && res.status !== 207 && res.status !== 409) fail('create the long-video post', res)
  record(L, res)
  if (res.status === 409) duplicate('the long video', L)
  savePub(pub)
  console.log(
    `long video: post ${L.postId} · ${L.status}${L.mode !== 'now' ? ` · goes public ${human(L.date, L.time, pub.timezone)}` : ''}`
  )
  // YouTube's URL exists once Zernio has uploaded the video (early, as private, for a scheduled one)
  const wait = Number(flag('--wait', 90))
  for (let t = 0; !L.urls.youtube && L.postId && t < wait; t += 10) {
    await sleep(10000)
    const g = await api('GET', `/posts/${L.postId}`, null, { v: apiOf(L) })
    if (g.ok) record(L, { ok: true, status: 200, data: g.data })
    const errs = g.ok ? errorsOf(postOf(g.data)) : []
    if (errs.length)
      stop(
        `Zernio couldn't post the long video: ${errs.join('; ')} (fix it, then: retry in Zernio or cancel and plan again)`
      )
  }
  savePub(pub)
  console.log(
    L.urls.youtube
      ? `YouTube URL: ${L.urls.youtube}`
      : `YouTube's URL isn't there yet (Zernio uploads it before the release time): the Shorts can still be scheduled; \`check\` links it later`
  )
  for (const w of L.zernioWarnings || []) warn(`Zernio: ${w}`)
  for (const [pf, st] of Object.entries(L.platformStatus || {}))
    if (/fail/.test(String(st))) console.error(`PROBLEM: ${pf}: ${st}`)
  warnings.forEach((w) => console.warn('warning: ' + w))
  printSummary(pub)
} else if (cmd === 'shorts') {
  needW()
  needConfirm()
  const pub = loadPub()
  if (!pub) stop('no publish.json: run `zernio.mjs plan` first')
  const L = pub.long
  const after = flag('--after', null)
  if (after && !ytUrl(after)) stop(`--after wants the long video's YouTube URL, got ${after}`)
  if (!L.postId && !after && !L.manual)
    stop(
      "the long video isn't with Zernio: schedule it first (`long`), or pass --after <its YouTube URL> if it went up by hand"
    )
  if (L.postId && !L.urls.youtube) {
    const g = await api('GET', `/posts/${L.postId}`, null, { v: apiOf(L) })
    if (g.ok) record(L, { ok: true, status: 200, data: g.data })
  }
  const url = after || L.urls.youtube || null
  // the base: the long video's release time, or (uploaded by hand, live now) today
  const base = after ? partsIn(Date.now(), pub.timezone) : { date: L.date, time: L.time }
  if (!base.date)
    stop("the long video's release time isn't known yet: run `check`, then `shorts` again")
  if (!pub.shorts.length) stop('no Shorts in publish.json: make them (§9), then `plan` again')
  // the plan's spacing rule, checked again against what the profile holds now: posting is never moved silently,
  // so a new clash means planning again (the plan moves the Short and the user sees it)
  const rule = has('--no-spacing') ? null : pub.spacing || null
  if (rule) {
    const tz = pub.timezone
    const baseMs = utcMs(base.date, base.time, tz)
    const lastDays = Math.max(0, ...pub.shorts.map((x) => x.days || 0))
    const busy = await busySlots(
      pub.profileId,
      baseMs - 2 * 86400000,
      baseMs + (lastDays + 30) * 86400000,
      ownPostIds(pub),
      tz
    )
    if (busy) {
      busy.push({ platform: 'youtube', ms: baseMs, label: L.title || 'the long video' })
      const clash = []
      for (const s of pub.shorts) {
        const pfs = Object.keys(s.accounts || {})
        const d = s.postId ? s.date : addDays(base.date, s.days)
        if (!pfs.length || !d) continue
        const t = s.time || base.time
        const ms = utcMs(d, t, tz)
        if (!s.postId || has('--force'))
          for (const c of SP.clashes({ ms, platforms: pfs, busy, rule, tz }))
            clash.push(`Short ${s.n} at ${human(d, t, tz)} on ${c.platform}: ${c.why}`)
        for (const pf of pfs) busy.push({ platform: pf, ms, label: s.title || `Short ${s.n}` })
      }
      if (clash.length) {
        clash.forEach((x) => console.error('PROBLEM: spacing: ' + x))
        stop(
          "the profile has posts the plan didn't count: run `zernio.mjs plan` again (it moves the Shorts), show it to the user, then `shorts` (--no-spacing posts at the planned times anyway)"
        )
      }
    }
  }
  const created = []
  for (const s of pub.shorts) {
    if (s.postId && !has('--force')) {
      console.log(`Short ${s.n}: already with Zernio (post ${s.postId}, ${s.status}), skipped`)
      continue
    }
    if (!Object.keys(s.accounts).length) continue
    s.date = addDays(base.date, s.days)
    s.time = s.time || base.time
    s.mode = 'at'
    s.tz = pub.timezone
    if (utcMs(s.date, s.time, pub.timezone) < Date.now() + 10 * 60000)
      stop(
        `Short ${s.n} would go out at ${human(s.date, s.time, pub.timezone)}, which has passed: plan again with later --shorts offsets`
      )
    const dir = join(W, s.folder)
    const yt = readJson(join(dir, 'youtube.json'), {})
    if (url) linkShort(dir, yt, url)
    const v = s.subtitles ? 1 : 2
    const videoUrl = await upload(pub, join(dir, 'out', 'short.mp4'), v)
    const coverUrl = s.cover ? await upload(pub, join(dir, s.cover), v) : null
    const subsUrl = s.subtitles ? await upload(pub, join(dir, s.subtitles.file), v) : null
    const body = shortBody(pub, s, yt, videoUrl, coverUrl, url, subsUrl)
    if (DRY) {
      console.log(`Short ${s.n}:\n` + JSON.stringify(bodyFor(body, v), null, 2))
      continue
    }
    const res = await createPost(s, body, v)
    if (!res.ok && res.status !== 207 && res.status !== 409) fail(`create Short ${s.n}'s post`, res)
    record(s, res)
    if (res.status === 409) duplicate(`Short ${s.n}`, s)
    s.linked = !!url
    savePub(pub)
    created.push(s)
    console.log(
      `Short ${s.n}: post ${s.postId} · ${s.status} · ${human(s.date, s.time, pub.timezone)} → ${Object.keys(s.accounts).join(' + ')}`
    )
    for (const w of s.zernioWarnings || []) warn(`Short ${s.n}, Zernio: ${w}`)
    for (const [pf, st] of Object.entries(s.platformStatus || {}))
      if (/fail/.test(String(st))) console.error(`PROBLEM: Short ${s.n} ${pf}: ${st}`)
  }
  if (after) {
    L.urls.youtube ||= after
    L.manual = true
  }
  savePub(pub)
  if (!DRY && created.length && !url)
    console.log(
      "The long video's URL isn't known yet: the Shorts' YouTube descriptions get it from `check` once it is."
    )
  warnings.forEach((w) => console.warn('warning: ' + w))
  if (!DRY) printSummary(pub)
} else if (cmd === 'check') {
  needW()
  const pub = loadPub()
  if (!pub) stop('no publish.json here: nothing was planned with Zernio')
  const items = [pub.long, ...pub.shorts]
  for (const it of items) {
    if (!it.postId) continue
    const g = await api('GET', `/posts/${it.postId}`, null, { v: apiOf(it) })
    if (g.status === 404) {
      it.status = 'deleted'
      continue
    }
    if (!g.ok) fail(`read post ${it.postId}`, g)
    record(it, { ok: true, status: 200, data: g.data })
    it.errors = errorsOf(postOf(g.data))
  }
  const url = pub.long.urls?.youtube || null
  // link the long video from the Shorts once it exists
  if (url)
    for (const s of pub.shorts) {
      const dir = join(W, s.folder)
      const yt = readJson(join(dir, 'youtube.json'), {})
      linkShort(dir, yt, url)
      if (s.postId && !s.linked && s.platformStatus?.youtube === 'published') {
        const desc = shortDescription(readJson(join(dir, 'youtube.json'), {}), url)
        // v2 queues the edit (202, a job) and YouTube shows it within minutes
        const r =
          apiOf(s) === 1
            ? await api(
                'POST',
                `/posts/${s.postId}/edit`,
                { platform: 'youtube', content: desc },
                { retry: false, v: 1 }
              )
            : await api(
                'POST',
                `/posts/${s.postId}/edits`,
                { platform: 'youtube', content: desc },
                { retry: false }
              )
        if (r.ok) s.linked = true
        else
          warn(
            `Short ${s.n}: couldn't add the long video's link to its YouTube description (HTTP ${r.status}): add it in Studio`
          )
      }
    }
  savePub(pub)
  const row = (label, it) => ({
    label,
    when: it.date ? human(it.date, it.time, pub.timezone) : '—',
    status: it.status || 'not posted',
    urls: it.urls || {},
    errors: it.errors || []
  })
  const rows = [row('long video', pub.long), ...pub.shorts.map((s) => row(`Short ${s.n}`, s))]
  const topic = topicValues(pub)
  if (JSON_OUT) {
    const summary = summarize(pub)
    writeFileSync(join(W, 'publish-summary.md'), renderSummary(pub, summary))
    console.log(JSON.stringify({ rows, topic, summary, warnings }, null, 2))
  } else {
    for (const r of rows) for (const e of r.errors) console.error(`PROBLEM: ${r.label} ${e}`)
    printSummary(pub)
    if (topic.status)
      console.log(
        `topic bank: status ${topic.status}${url ? ` · youtube_url ${url}` : ''}${topic.related_links ? ` · related_links ${topic.related_links}` : ''}`
      )
    warnings.forEach((w) => console.warn('warning: ' + w))
  }
  if (rows.some((r) => r.errors.length)) process.exit(2)
} else if (cmd === 'summary') {
  needW()
  const pub = loadPub()
  if (!pub) stop('no publish.json here: nothing was planned with Zernio')
  const summary = summarize(pub)
  if (JSON_OUT) {
    writeFileSync(join(W, 'publish-summary.md'), renderSummary(pub, summary))
    console.log(JSON.stringify({ ...summary, topic: topicValues(pub) }, null, 2))
  } else printSummary(pub)
} else if (cmd === 'cancel') {
  needW()
  needConfirm()
  const pub = loadPub()
  if (!pub) stop('no publish.json here')
  const n = flag('--short', null)
  const items = has('--long')
    ? [pub.long]
    : n
      ? pub.shorts.filter((s) => String(s.n) === n)
      : [pub.long, ...pub.shorts]
  for (const it of items) {
    if (!it.postId) continue
    if (it.status === 'published' || it.status === 'partial') {
      warn(
        `${it === pub.long ? 'the long video' : `Short ${it.n}`} is already out: delete it on the platform instead`
      )
      continue
    }
    if (DRY) {
      console.log(`would delete post ${it.postId}`)
      continue
    }
    const r = await api('DELETE', `/posts/${it.postId}`, null, { v: apiOf(it) })
    if (!r.ok && r.status !== 404) fail(`delete post ${it.postId}`, r)
    console.log(`deleted post ${it.postId} (${it === pub.long ? 'long video' : `Short ${it.n}`})`)
    Object.assign(it, {
      postId: null,
      api: null,
      status: null,
      platformStatus: {},
      urls: {},
      linked: false
    })
  }
  savePub(pub)
  warnings.forEach((w) => console.warn('warning: ' + w))
} else {
  console.error(
    'usage: zernio.mjs status | plan <$W> (--at "YYYY-MM-DD HH:mm" | --queue | --now) | long <$W> --confirm |\n' +
      '       shorts <$W> --confirm [--after <url>] | check <$W> | summary <$W> | cancel <$W> --confirm  (header comment: every flag)'
  )
  process.exit(1)
}

/** Writes the long video's URL into a Short's youtube.json (longVideo and the description's placeholder). */
function linkShort(dir, yt, url) {
  if (yt.longVideo === url) return
  const next = { ...yt, description: shortDescription(yt, url), longVideo: url }
  writeJson(join(dir, 'youtube.json'), next)
  Object.assign(yt, next)
}
