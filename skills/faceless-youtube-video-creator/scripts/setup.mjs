#!/usr/bin/env node
// The settings summary (SKILL.md §1): proposes every setting for a new video in one go, from defaults, saved
// profiles, the last video and what the request already says, with where each value came from; then writes the
// confirmed answers to $W/style.json. Also lists, picks and saves profiles (named settings to reuse).
//
//   node setup.mjs propose [<$W>] [--profile <name>] [--last] [--set key=value …] [--json]
//        the proposed settings, each with its source (default · config · profile · last video · request ·
//        recommended), notes (a voice that doesn't speak the language, a look that wants illustrations, a
//        missing key) and a cost and time estimate. Nothing is written.
//   node setup.mjs write <$W> [same flags] [--how summary|asked|autopilot] [--autonomy checkpoints|autopilot|hands-on]
//        the same merge, written to $W/style.json (the folder is created), with "setup": {how, profile, at}
//   node setup.mjs last [--json]          the newest video's style.json in the workspace ("same as last time")
//   node setup.mjs profiles [--json]      the saved profiles
//   node setup.mjs playlists [--json]     the playlists, each with the profiles linked to it
//   node setup.mjs save <name> <$W>       saves that video's settings as a profile (topic-specific keys and the
//        playlist dropped)
//
// Merge order (later wins): built-in defaults ← the config's "video" (open-source copy) ← profile "default" ←
// --profile ← a playlist linked to the profile ← --last ← a source read into $W/source/ (source.mjs: its title as
// the topic, its URL or path) ← an existing $W/style.json ← --set. Then what's still open is recommended: the length
// from the viewer level (or the source's size), the pace from the look, the voice from the language. A video made
// from a source also needs "sourceOwner": own or third-party (asked; autopilot assumes third-party).
// Profiles live in the config's "profiles" (faceless-youtube.config.json) when there is one, else in the
// skill's channel/profiles.json. Exit code 2 = an invalid value (the message says which).
//
// Playlists live next to them: the config's "playlists" when there is one, else channel/playlists.json. Each is
//   "<key>": {"id": "PL…", "title": "…", "profiles": ["<profile name>", …], "note": "what goes in"}
// (profiles and note optional). The `playlist` setting is a key, a playlist ID or "none"; a playlist whose "profiles"
// lists the profile in use (--profile, or the `default` one) proposes itself, after the profiles in the merge order.
// style.json gets {key, id, title} (or the bare ID, or "none"); a Short (format short) never carries one.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { ENTRANCE_MODES, entranceMode } from './entrance.mjs'
import { CAPTION_STYLES, SFX_MODES, SIDEKICK_MODES, STEPS_MODES } from './overlays.mjs'
import * as S from './style.mjs'
import { providerOf, voiceWpm } from './voices.mjs'

const args = process.argv.slice(2)
const cmd = args[0]
const flag = (name, d) => {
  const i = args.indexOf(name)
  return i < 0 ? d : (args[i + 1] ?? d)
}
const JSON_OUT = args.includes('--json')
const stop = (m, code = 2) => {
  console.error('setup: ' + m)
  process.exit(code)
}
const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch (e) {
    stop(`${p} is not valid JSON (${e.message})`)
  }
}
// positional arguments after the command (flags and their values skipped)
const VALUE_FLAGS = ['--profile', '--set', '--how', '--autonomy']
const positional = args
  .slice(1)
  .filter((a, i, all) => !a.startsWith('--') && !VALUE_FLAGS.includes(all[i - 1]))

// ---------- where things live (open-source copy: a project config; internal copy: the skill's channel kit) ----------
const W = ['propose', 'write'].includes(cmd) && positional[0] ? resolve(positional[0]) : null
const config = S.loadConfig ? S.loadConfig(W || undefined) : null
const rawConfig = config?.file ? readJson(config.file) : {}
const workspace = config ? config.workspace : join(S.repo, '.youtube-videos')
const profilesFile = config ? config.file : join(S.skill, 'channel', 'profiles.json')
const readProfiles = () =>
  config ? rawConfig.profiles || {} : existsSync(profilesFile) ? readJson(profilesFile) : {}
const playlistsFile = config ? config.file : join(S.skill, 'channel', 'playlists.json')
let playlistsRead = null
const readPlaylists = () =>
  (playlistsRead ??= config
    ? rawConfig.playlists || {}
    : existsSync(playlistsFile)
      ? readJson(playlistsFile)
      : {})

// API keys, never printed: the open-source copy reads them with env.mjs, the internal one with tts-setup.mjs
const KEY_NAMES = {
  openai: 'OPENAI_API_KEY',
  elevenlabs: 'ELEVENLABS_API_KEY',
  zernio: 'ZERNIO_API_KEY',
  typesafe: 'TYPESAFE_API_KEY',
  youtube: 'YOUTUBE_API_KEY'
}
let hasKey = () => false
try {
  const E = await import('./env.mjs')
  hasKey = (p) => !!E.env(KEY_NAMES[p], W || undefined)
} catch {
  try {
    const T = await import('./tts-setup.mjs')
    hasKey = (p) => !!T.envKey(KEY_NAMES[p])
  } catch {}
}

// ---------- the settings ----------
const BASE = {
  level: 2,
  // how hard titles and thumbnails sell the click (script playbook › Titles): 0 informational … 5 clickbait
  clickbait: 3,
  // how the titles are proposed (SKILL.md §6): default = the script playbook's rules; model = first measure what
  // goes with outlier views in the niche for this viewer and topic (title-model.mjs, needs TYPESAFE_API_KEY)
  titles: 'default',
  language: config?.identity?.language || 'en',
  minutes: null, // recommended from the level
  research: true,
  mode: 'slides',
  illustrations: false,
  preset: 'clean', // the config's look.preset, or a profile named `default`, replaces it
  pace: null, // the look's own pace
  voice: null, // from the language
  animate: 'auto',
  // how headlines come in with animations on (entrance.mjs): the look's own, else rise; auto · words · zoom-in ·
  // zoom-out · focus
  entrance: null,
  // each its own choice, off by default (a look never turns them on): burned-in captions ("auto" = chunks in a
  // Short, none in a long video · chunk · karaoke · off), sound effects (off · light · on) and a music bed (off,
  // or a file the user gives)
  captions: 'auto',
  sfx: 'off',
  music: 'off',
  // also off by default, each its own choice: a stepper pinned at the top of a long video (one chip per idea)
  // and a sidekick (a character in a corner that reacts to the script: on = the look's mascot, or a name)
  steps: 'off',
  sidekick: 'off',
  competition: 'off',
  commentAsk: 'off',
  imageMode: 'day',
  generatedThumbs: null, // on when an OpenAI key is found: a generated variant C (long video) and cover C (Shorts)
  autonomy: 'checkpoints',
  publish: 'manual', // or zernio: schedules the video and its Shorts through Zernio after the user confirms (§8b)
  shortsSchedule: '+2d,+4d,+6d', // with zernio: each Short goes out this long after the long video
  uploadSubtitles: false // with zernio: the subtitle file goes to YouTube as a caption track (long video and Shorts)
}
// what a profile or "same as last time" carries over; the rest (characters, setup, a one-off format) is per video
const DROP = ['characters', 'setup', 'format', 'presetDir']
const MINUTES_BY_LEVEL = { 0: 8, 1: 8, 2: 10, 3: 15, 4: 15, 5: 20 }
const VOICE_BY_LANG = { en: 'af_heart', es: 'ef_dora' }
const AUTONOMY = ['checkpoints', 'autopilot', 'hands-on']
const OWNERS = ['own', 'third-party']
const PUBLISH = ['manual', 'zernio']
const TITLE_MODES = ['default', 'model']
const ON_OFF = ['off', 'on']
// the thumbnail styles a channel prefers or avoids (thumbs.prefer, thumbs.avoid; SKILL.md §7): layouts and angles
const THUMB_LAYOUTS = [
  'bold',
  'versus',
  'chat',
  'question',
  'title',
  'mood',
  'card',
  'generated',
  'number',
  'split',
  'proof',
  'redacted',
  'news',
  'minimal',
  'cinematic',
  'meme',
  'tier',
  'notebook'
]
const THUMB_ANGLES = [
  'explain',
  'desire',
  'fear',
  'curiosity',
  'proof',
  'contrarian',
  'identity',
  'news',
  'joke'
]

function lastVideo() {
  if (!workspace || !existsSync(workspace)) return null
  const dirs = readdirSync(workspace, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => join(workspace, d.name, 'style.json'))
    .filter((p) => existsSync(p) && (!W || dirname(p) !== W))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  return dirs[0] || null
}

const coerce = (v) => {
  if (v === 'true') return true
  if (v === 'false') return false
  if (v === 'null') return null
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v)
  if (/^[[{]/.test(v)) {
    try {
      return JSON.parse(v)
    } catch {}
  }
  return v
}
function sets() {
  const out = {}
  args.forEach((a, i) => {
    if (a !== '--set') return
    const kv = args[i + 1] || ''
    const at = kv.indexOf('=')
    if (at < 1) stop(`--set wants key=value, got "${kv}"`)
    const key = kv.slice(0, at)
    const value = coerce(kv.slice(at + 1))
    // thumbs.prefer=versus,generated sets one field of an object setting
    const dot = key.indexOf('.')
    if (dot > 0) {
      const [k, sub] = [key.slice(0, dot), key.slice(dot + 1)]
      out[k] = { ...(out[k] && typeof out[k] === 'object' ? out[k] : {}), [sub]: value }
    } else out[key] = value
  })
  return out
}
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !DROP.includes(k)))
// settings reused from another video (a profile, --last) never carry its topic, its source or its playlist: the new
// video has its own (a playlist links itself to profiles from its side, its "profiles"). A generatedThumbs that's
// off isn't carried either (it may only mean there was no key then): each video re-checks the key, and
// `--set generatedThumbs=false` turns it off for one video.
const reusable = (o) => {
  const { topic, source, sourceOwner, playlist, ...rest } = clean(o)
  if (rest.generatedThumbs === false) delete rest.generatedThumbs
  return rest
}
// the source read into $W/source/ by source.mjs, if any
const sourceMap = () => {
  const p = W && join(W, 'source', 'map.json')
  return p && existsSync(p) ? readJson(p) : null
}

function merge() {
  const settings = {}
  const source = {}
  const layer = (obj, from) => {
    for (const [k, v] of Object.entries(obj || {}))
      if (v !== undefined) {
        // thumbs merges field by field, so a request's thumbs.prefer keeps a profile's thumbs.avoid
        const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o)
        const both = k === 'thumbs' && isObj(v) && isObj(settings[k])
        settings[k] = both ? { ...settings[k], ...v } : v
        source[k] = both ? `${source[k]} + ${from}` : from
      }
  }
  layer(BASE, 'default')
  if (config) {
    // only what the user put in their config, not the built-in defaults it was merged with
    const v = rawConfig.video || {}
    layer(v, 'config')
    if (rawConfig.look?.preset) layer({ preset: rawConfig.look.preset }, 'config')
    if (rawConfig.look?.imageMode) layer({ imageMode: rawConfig.look.imageMode }, 'config')
  }
  const profiles = readProfiles()
  if (profiles.default) layer(reusable(profiles.default), 'profile default')
  const name = flag('--profile', null)
  if (name) {
    if (!profiles[name])
      stop(`no profile "${name}" (have: ${Object.keys(profiles).join(', ') || 'none'})`)
    layer(reusable(profiles[name]), `profile ${name}`)
  }
  // a playlist linked to the profile in use proposes itself (--profile first, then the default profile)
  const playlists = readPlaylists()
  for (const prof of [name, profiles.default && 'default'].filter(Boolean)) {
    const key = Object.keys(playlists).find((k) =>
      [].concat(playlists[k]?.profiles || []).includes(prof)
    )
    if (key) {
      layer({ playlist: key }, `profile ${prof} via playlist ${key}`)
      break
    }
  }
  let last = null
  if (args.includes('--last')) {
    last = lastVideo()
    if (!last) stop(`no earlier video with a style.json in ${workspace}`)
    layer(reusable(readJson(last)), `last video (${basename(dirname(last))})`)
  }
  const map = sourceMap()
  if (map)
    layer(
      { topic: map.title || undefined, source: map.canonical || map.url || map.ref },
      `source (${map.kind})`
    )
  if (W && existsSync(join(W, 'style.json')))
    layer(clean(readJson(join(W, 'style.json'))), 'this video')
  layer(sets(), 'request')
  if (args.includes('--autonomy')) layer({ autonomy: flag('--autonomy') }, 'request')

  // ---------- recommendations for what's still open, and checks ----------
  const notes = []
  const presets = S.listPresets()
  if (settings.preset && !presets.includes(settings.preset))
    stop(`look "${settings.preset}" is not in styles/ (have: ${presets.join(', ')})`)
  if (settings.style === 'story' && source.style !== 'default') {
    delete settings.preset // a one-off look from an inspiration folder
    delete source.preset
  }
  const presetJson =
    settings.preset && existsSync(join(S.skill, 'styles', settings.preset, 'style.json'))
      ? readJson(join(S.skill, 'styles', settings.preset, 'style.json'))
      : {}
  const presetMd = settings.preset
    ? (() => {
        const p = join(S.skill, 'styles', settings.preset, 'style.md')
        return existsSync(p) ? readFileSync(p, 'utf8') : ''
      })()
    : ''

  if (settings.audience === 'developer' && source.level === 'default') {
    settings.level = 4
    source.level = 'recommended (developer audience)'
  }
  const level = Number(settings.level)
  if (!Number.isInteger(level) || level < 0 || level > 5)
    stop(`level must be 0–5, got ${settings.level}`)
  const clickbait = Number(settings.clickbait)
  if (!Number.isInteger(clickbait) || clickbait < 0 || clickbait > 5)
    stop(`clickbait must be 0–5 (0 informational … 5 clickbait), got ${settings.clickbait}`)
  settings.clickbait = clickbait
  if (!TITLE_MODES.includes(settings.titles))
    stop(
      `titles must be default or model (a decision model of the niche's titles), got ${settings.titles}`
    )
  if (settings.titles === 'model' && !hasKey('typesafe')) {
    notes.push(
      "titles: model needs a TYPESAFE_API_KEY (JEV tags the niche's titles), and none was found: the titles are written the default way this time"
    )
    settings.titles = 'default'
    source.titles = 'no TypeSafe key (model needs TYPESAFE_API_KEY)'
  } else if (settings.titles === 'default' && source.titles === 'default' && hasKey('typesafe'))
    notes.push(
      'a TypeSafe key is there: --set titles=model measures what wins in the niche before proposing titles (a few minutes, some API calls)'
    )
  if (!['en', 'es'].includes(settings.language))
    stop(`language must be en or es (for now), got ${settings.language}`)
  // a source sets the length and the research over the channel's defaults, a profile or the last video; only
  // the request or this video's own settings beat it
  const sourceWins = (k) => map && !['request', 'this video'].includes(source[k])
  if (sourceWins('minutes') && map.recommend?.minutes) {
    if (settings.minutes != null && Number(settings.minutes) !== map.recommend.minutes)
      notes.push(
        `the ${source.minutes} said ${settings.minutes} min; the source fits ${map.recommend.minutes} (--set minutes=${settings.minutes} keeps it)`
      )
    settings.minutes = map.recommend.minutes
    source.minutes = `recommended from the source (${map.words} words)`
  } else if (settings.minutes == null) {
    settings.minutes = MINUTES_BY_LEVEL[level]
    source.minutes = `recommended for level ${level}`
  }
  if (sourceWins('research')) {
    settings.research = !!map.recommend?.research
    source.research = settings.research
      ? 'recommended (a short source)'
      : 'the source is the fact base (its claims are still checked)'
  }
  const minutes = Number(settings.minutes)
  if (!(minutes >= 8 && minutes <= 20)) stop(`minutes must be 8–20, got ${settings.minutes}`)
  if (!['slides', 'storyteller'].includes(settings.mode))
    stop(`mode must be slides or storyteller, got ${settings.mode}`)
  if (settings.mode === 'storyteller') {
    if (!settings.illustrations) {
      settings.illustrations = true
      source.illustrations = 'needed by Story teller'
      notes.push('Story teller draws a picture per sentence, so generated illustrations are on')
    }
    settings.pace = 3
    source.pace = 'Story teller (the sentence sets the cut)'
  }
  if (settings.pace == null) {
    settings.pace = presetJson.pace ?? 3
    source.pace = presetJson.pace ? `the look's own pace (${settings.preset})` : 'recommended'
  }
  if (!(settings.pace >= 1 && settings.pace <= 6)) stop(`pace must be 1–6, got ${settings.pace}`)
  // the voice must speak the video's language (the renderer stops otherwise)
  const kokoroLang = (v) => (/^[ab]/.test(v) ? 'en' : /^e/.test(v) ? 'es' : null)
  if (settings.voice == null) {
    settings.voice = VOICE_BY_LANG[settings.language]
    source.voice = `recommended for ${settings.language}`
  } else if (
    providerOf(settings.voice) === 'kokoro' &&
    kokoroLang(settings.voice) &&
    kokoroLang(settings.voice) !== settings.language
  ) {
    notes.push(
      `${settings.voice} doesn't speak ${settings.language}: switched to ${VOICE_BY_LANG[settings.language]}`
    )
    settings.voice = VOICE_BY_LANG[settings.language]
    source.voice = `recommended for ${settings.language}`
  }
  if (!['auto', 'off'].includes(settings.animate))
    stop(`animate must be auto or off, got ${settings.animate}`)
  if (settings.entrance == null) {
    settings.entrance = presetJson.entrance ?? 'rise'
    source.entrance = presetJson.entrance ? `the look's own (${settings.preset})` : 'default'
  }
  const ent = entranceMode(settings.entrance)
  if (!ent) stop(`entrance must be ${ENTRANCE_MODES.join(', ')}, got ${settings.entrance}`)
  settings.entrance = ent
  if (settings.captions === true) settings.captions = 'chunk'
  if (settings.captions === false) settings.captions = 'off'
  if (!CAPTION_STYLES.includes(settings.captions))
    stop(`captions must be ${CAPTION_STYLES.join(', ')}, got ${settings.captions}`)
  if (!SFX_MODES.includes(settings.sfx))
    stop(`sfx must be ${SFX_MODES.join(', ')}, got ${settings.sfx}`)
  if (settings.steps === true) settings.steps = 'auto'
  if (settings.steps === false) settings.steps = 'off'
  if (!STEPS_MODES.includes(settings.steps))
    stop(`steps must be ${STEPS_MODES.join(' or ')}, got ${settings.steps}`)
  if (settings.sidekick === true) settings.sidekick = 'on'
  if (settings.sidekick === false) settings.sidekick = 'off'
  if (!SIDEKICK_MODES.includes(settings.sidekick))
    stop(`sidekick must be ${SIDEKICK_MODES.join(', ')}, got ${settings.sidekick}`)
  for (const k of ['competition', 'commentAsk']) {
    if (settings[k] === true) settings[k] = 'on'
    if (settings[k] === false) settings[k] = 'off'
    if (!ON_OFF.includes(settings[k])) stop(`${k} must be on or off, got ${settings[k]}`)
  }
  if (settings.competition === 'on' && !hasKey('youtube'))
    notes.push(
      'competition: no YOUTUBE_API_KEY, so the check needs a connected YouTube search tool (it may cost credits); with neither, it is skipped'
    )
  if (typeof settings.music !== 'string' || !settings.music)
    stop(`music is off or a music file (path relative to the video folder), got ${settings.music}`)
  if (settings.music !== 'off') {
    const mp = W ? resolve(W, settings.music) : resolve(settings.music)
    if (!existsSync(mp))
      notes.push(`music: ${mp} not found yet: put the file there before the render`)
    notes.push(
      'music: use a track you have the rights to (yours, licensed, or royalty-free for YouTube)'
    )
  }
  if (!['day', 'dark'].includes(settings.imageMode))
    stop(`imageMode must be day or dark, got ${settings.imageMode}`)
  if (!AUTONOMY.includes(settings.autonomy))
    stop(`autonomy must be ${AUTONOMY.join(', ')}, got ${settings.autonomy}`)
  if (!PUBLISH.includes(settings.publish))
    stop(`publish must be ${PUBLISH.join(' or ')}, got ${settings.publish}`)
  if (
    !/^\+\d{1,2}d(@\d{2}:\d{2})?(,\s*\+\d{1,2}d(@\d{2}:\d{2})?)*$/.test(
      String(settings.shortsSchedule)
    )
  )
    stop(
      `shortsSchedule is offsets after the long video like "+2d,+4d,+6d" (or "+2d@19:00"), got ${settings.shortsSchedule}`
    )
  if (typeof settings.uploadSubtitles !== 'boolean')
    stop(`uploadSubtitles must be true or false, got ${settings.uploadSubtitles}`)
  if (settings.uploadSubtitles && settings.publish !== 'zernio')
    notes.push(
      'uploadSubtitles only applies with publish: zernio; publishing by hand, upload out/video.srt in Studio'
    )
  if (settings.publish === 'zernio' && !hasKey('zernio'))
    notes.push(
      'publish: zernio needs a ZERNIO_API_KEY, and none was found: add it, or publish by hand (publish=manual)'
    )
  else if (settings.publish === 'manual' && source.publish === 'default' && hasKey('zernio'))
    notes.push(
      'a Zernio key is there: --set publish=zernio schedules the video and its Shorts (YouTube, TikTok, Instagram) once you approve them'
    )
  if (settings.sourceOwner !== undefined && !OWNERS.includes(settings.sourceOwner))
    stop(`sourceOwner must be ${OWNERS.join(' or ')}, got ${settings.sourceOwner}`)
  if (settings.source && !settings.sourceOwner) {
    if (cmd === 'write' && flag('--how', 'summary') === 'autopilot') {
      settings.sourceOwner = 'third-party'
      source.sourceOwner = 'autopilot: not said, so credited and nothing reused'
    } else if (cmd === 'write')
      stop(
        `a video from a source needs --set sourceOwner=own (the user's own post, page, doc or talk: reuse its pictures, link back to it) or third-party (someone else's: retell and credit it, reuse no pictures); ask the user`
      )
    else
      notes.push(
        'whose is the source? Ask: --set sourceOwner=own (reuse its pictures, link back to it) or third-party (retell and credit it, reuse no pictures)'
      )
  }
  if (map?.language && ['en', 'es'].includes(map.language) && map.language !== settings.language)
    notes.push(
      `the source is in ${map.language}, the video in ${settings.language}: the script retells it in ${settings.language}`
    )
  for (const n of map?.notes || []) notes.push('source: ' + n)
  // an extra thumbnail to test, drawn by the OpenAI Image API: on whenever the key is there, unless turned off
  if (settings.generatedThumbs == null) {
    settings.generatedThumbs = hasKey('openai')
    source.generatedThumbs = settings.generatedThumbs
      ? 'recommended (OpenAI key found)'
      : 'no OpenAI key'
  }
  if (typeof settings.generatedThumbs !== 'boolean')
    stop(`generatedThumbs must be true or false, got ${settings.generatedThumbs}`)
  if (settings.generatedThumbs && !hasKey('openai'))
    notes.push('the generated thumbnail (variant C) needs an OpenAI API key, and none was found')
  thumbStyles(settings, source, notes)
  playlistSetting(settings, source, notes, playlists)
  const provider = providerOf(settings.voice)
  if (provider !== 'kokoro' && !hasKey(provider))
    notes.push(
      `${settings.voice} needs a ${provider} API key, and none was found: add it, or pick a free voice`
    )
  if (settings.illustrations && !hasKey('openai'))
    notes.push('generated illustrations need an OpenAI API key, and none was found')
  if (
    !settings.illustrations &&
    /generated illustrations carry this look|best with generated illustrations/i.test(presetMd)
  )
    notes.push(`${settings.preset} looks best with generated illustrations (they're off)`)
  if (
    settings.mode !== 'storyteller' &&
    source.mode === 'default' &&
    hasKey('openai') &&
    !settings.illustrations
  )
    notes.push('an OpenAI key is there: an OpenAI voice and generated illustrations are an option')

  return { settings, source, notes, last, profile: name }
}

// thumbs: {prefer, avoid}, each a list of layouts and angles (or "a,b"); absent, null or "off" = no preference
function thumbStyles(settings, source, notes) {
  const t = settings.thumbs
  if (t == null || t === 'off' || t === false) {
    delete settings.thumbs
    delete source.thumbs
    return
  }
  const shape = 'thumbs is {"prefer": [layouts and angles], "avoid": [...]}'
  if (typeof t !== 'object' || Array.isArray(t)) stop(`${shape}, got ${JSON.stringify(t)}`)
  const extra = Object.keys(t).filter((k) => !['prefer', 'avoid'].includes(k))
  if (extra.length) stop(`${shape}, got ${extra.join(', ')}`)
  const list = (k) => {
    const v = t[k]
    if (v == null || v === '') return []
    const items = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : null
    if (!items) stop(`thumbs.${k} is a list of layouts and angles, got ${JSON.stringify(v)}`)
    return [...new Set(items.map((x) => String(x).trim().toLowerCase()).filter(Boolean))]
  }
  const prefer = list('prefer')
  const avoid = list('avoid')
  const unknown = [...prefer, ...avoid].filter(
    (x) => !THUMB_LAYOUTS.includes(x) && !THUMB_ANGLES.includes(x)
  )
  if (unknown.length)
    stop(
      `thumbs: ${unknown.join(', ')} is not a thumbnail layout or angle (layouts: ${THUMB_LAYOUTS.join(', ')}; angles: ${THUMB_ANGLES.join(', ')})`
    )
  const both = prefer.filter((x) => avoid.includes(x))
  if (both.length) stop(`thumbs: ${both.join(', ')} is in both prefer and avoid`)
  if (!prefer.length && !avoid.length) {
    delete settings.thumbs
    delete source.thumbs
    return
  }
  settings.thumbs = { ...(prefer.length && { prefer }), ...(avoid.length && { avoid }) }
  if (prefer.includes('generated') && !settings.generatedThumbs)
    notes.push(
      'thumbs.prefer lists generated, but generatedThumbs is off: no generated C, so A and B come from the other preferred styles'
    )
  if (avoid.includes('generated') && settings.generatedThumbs)
    notes.push(
      "thumbs.avoid lists generated: the long video gets no generated C (a Short's cover C still does; generatedThumbs=false turns that off too)"
    )
}

// playlist: a key from the playlists, a playlist ID, or none; style.json keeps {key, id, title} (a later run re-reads
// the key, so a new title in the playlists reaches it). A Short never goes in a playlist.
function playlistSetting(settings, source, notes, playlists) {
  const v = settings.playlist
  if (v == null || v === false || v === '') {
    delete settings.playlist
    delete source.playlist
    return
  }
  const keys = Object.keys(playlists)
  const has = (k) => Object.hasOwn(playlists, k)
  const known = (id) => keys.find((k) => playlists[k]?.id === id)
  const fromKey = (key) => {
    const p = playlists[key]
    if (!S.PLAYLIST_ID.test(String(p?.id || '')))
      stop(
        `playlist "${key}" in ${playlistsFile} has no valid YouTube playlist ID (got ${JSON.stringify(p?.id ?? null)})`
      )
    return { key, id: p.id, ...(p.title && { title: p.title }) }
  }
  if (typeof v === 'object' && !Array.isArray(v)) {
    // this video's style.json, written by an earlier run
    if (v.key && has(v.key)) settings.playlist = fromKey(v.key)
    else if (S.PLAYLIST_ID.test(String(v.id || '')))
      settings.playlist = { ...(v.title && { title: v.title }), id: v.id }
    else stop(`playlist is a key, a playlist ID or none, got ${JSON.stringify(v)}`)
  } else {
    const s = String(v).trim()
    if (['none', 'off'].includes(s.toLowerCase())) settings.playlist = 'none'
    else if (has(s)) settings.playlist = fromKey(s)
    else if (S.PLAYLIST_ID.test(s)) settings.playlist = known(s) ? fromKey(known(s)) : s
    else if (/^(PL|UU|LL|FL|OL|RD|UL|PU)/.test(s))
      stop(
        `playlist "${s}" isn't a YouTube playlist ID (PL…, UU…, then 10 or more letters, digits, - or _)`
      )
    else
      stop(
        `no playlist "${s}" (have: ${keys.join(', ') || 'none'}; or give a playlist ID, or none)`
      )
  }
  const short =
    settings.format === 'short' ||
    (W && existsSync(join(W, 'style.json')) && readJson(join(W, 'style.json')).format === 'short')
  if (short) {
    if (settings.playlist !== 'none')
      notes.push(
        `a Short goes in no playlist: ${playlistLabel(settings.playlist)} (${source.playlist}) left out`
      )
    delete settings.playlist
    source.playlist = 'a Short (never in a playlist)'
  }
}
const playlistLabel = (p) =>
  !p || p === 'none'
    ? 'none'
    : typeof p === 'string'
      ? p
      : p.title
        ? `${p.title} (${p.key || p.id})`
        : p.key
          ? `${p.key} (${p.id})`
          : p.id

// ---------- cost and time (estimates; gen-images --dry-run and the render give the real numbers) ----------
function estimate(s) {
  const wpm = voiceWpm(s.voice)
  const words = Math.round(s.minutes * wpm)
  const provider = providerOf(s.voice)
  const slides =
    s.mode === 'storyteller'
      ? Math.round(s.minutes * 12.5)
      : Math.round(s.minutes * (s.pace >= 6 ? 28 : 4 + s.pace * 2))
  const lines = []
  lines.push(
    provider === 'kokoro'
      ? `voice: free (local Kokoro), ≈ ${words.toLocaleString('en')} words`
      : `voice: billed by ${provider}, ≈ ${(words * 6).toLocaleString('en')} characters in ≈ ${slides} takes (each bought once, cached)`
  )
  if (s.illustrations)
    lines.push(
      s.mode === 'storyteller'
        ? `pictures: ≈ ${Math.round(s.minutes * 12.5)} generated (one per sentence), billed by OpenAI; exact count from gen-images --dry-run before anything is billed`
        : 'pictures: usually 10–30 generated, billed by OpenAI; exact count from gen-images --dry-run before anything is billed'
    )
  else lines.push('pictures: free vector scenes')
  if (s.generatedThumbs && s.thumbs?.avoid?.includes('generated'))
    lines.push(
      "thumbnails: + 1 generated picture per Short cover (≈ 3, high quality; thumbs.avoid leaves out the long video's C), billed by OpenAI; prompts from gen-images --thumbs --dry-run first"
    )
  else if (s.generatedThumbs)
    lines.push(
      'thumbnails: + 1 generated picture for variant C and 1 per Short cover (≈ 4, high quality), billed by OpenAI; prompts from gen-images --thumbs --dry-run first'
    )
  const renderMin = Math.round(
    s.minutes *
      (0.45 +
        (s.pace >= 3 ? 0.3 : 0) +
        (s.pace >= 6 ? 0.4 : 0) +
        (s.animate === 'auto' ? 0.7 : 0) +
        (s.captions === 'karaoke' || s.captions === 'pill' ? 0.2 : 0) +
        (s.sidekick !== 'off' ? 0.15 : 0))
  )
  lines.push(`render: ≈ 1 min for the 30 s preview, ≈ ${renderMin} min for the whole video`)
  if (s.competition === 'on')
    lines.push(
      'competition: ≈ 102 YouTube API units per finalist (free quota) or a few connector credits, < 1 min'
    )
  if (s.titles === 'model')
    lines.push(
      'titles: a decision model of the niche first (title-model.mjs plan prints its cost): YouTube quota or connector credits, ≈ 300–700 JEV calls, 5–15 min'
    )
  if (s.publish === 'zernio')
    lines.push(
      `publishing: scheduled with Zernio after you approve each post (Shorts ${s.shortsSchedule} after the long video); Zernio bills per connected account`
    )
  return lines
}

// ---------- commands ----------
const LABELS = {
  source: 'source',
  sourceOwner: 'source is',
  level: 'viewer level',
  audience: 'audience',
  clickbait: 'click-bait level',
  titles: 'title mode',
  minutes: 'length (min)',
  language: 'language',
  research: 'research first',
  mode: 'mode',
  illustrations: 'generated pictures',
  preset: 'look',
  style: 'look',
  pace: 'pace',
  voice: 'voice',
  animate: 'animations',
  entrance: 'text entrance',
  captions: 'captions',
  sfx: 'sound effects',
  music: 'music bed',
  steps: 'progress stepper',
  sidekick: 'sidekick',
  competition: 'competition check',
  commentAsk: 'comment ask',
  imageMode: 'pictures',
  generatedThumbs: 'AI thumbnail (C)',
  thumbs: 'thumbnail styles',
  playlist: 'playlist',
  autonomy: 'autonomy',
  publish: 'publish',
  shortsSchedule: 'Shorts go out',
  uploadSubtitles: 'upload subtitles'
}
function show({ settings, source, notes }) {
  // the playlist row only when one is set or there are playlists to pick from
  const rows = Object.keys(LABELS).filter(
    (k) =>
      (settings[k] !== undefined ||
        (k === 'playlist' && Object.keys(readPlaylists()).length > 0)) &&
      (!['shortsSchedule', 'uploadSubtitles'].includes(k) || settings.publish === 'zernio')
  )
  const pad = Math.max(...rows.map((k) => LABELS[k].length)) + 2
  for (const k of rows) {
    let v = settings[k]
    if (k === 'style') v = 'custom (from an inspiration folder)'
    if (k === 'thumbs')
      v = [v.prefer && 'prefer ' + v.prefer.join(', '), v.avoid && 'avoid ' + v.avoid.join(', ')]
        .filter(Boolean)
        .join(' · ')
    if (k === 'playlist') v = playlistLabel(v)
    console.log(
      `${LABELS[k].padEnd(pad)}${String(v).padEnd(23)} ${source[k] || (k === 'playlist' ? 'none linked to the profile' : '')}`
    )
  }
  const extra = Object.keys(settings).filter(
    (k) => !LABELS[k] && !['theme', 'inspiration'].includes(k)
  )
  if (extra.length) console.log(`${'also'.padEnd(pad)}${extra.map((k) => `${k}`).join(', ')}`)
  console.log('')
  for (const l of estimate(settings)) console.log(l)
  for (const n of notes) console.log('note: ' + n)
}

if (cmd === 'propose' || cmd === 'write') {
  const m = merge()
  if (cmd === 'propose') {
    if (JSON_OUT) console.log(JSON.stringify({ ...m, estimate: estimate(m.settings) }, null, 2))
    else show(m)
    process.exit(0)
  }
  if (!W) stop('write needs the video folder: setup.mjs write <$W> …')
  const how = flag('--how', 'summary')
  const out = {
    ...m.settings,
    setup: {
      how: m.profile
        ? `${how} (profile ${m.profile})`
        : m.last
          ? `${how} (same as last time)`
          : how,
      at: new Date().toISOString()
    }
  }
  mkdirSync(W, { recursive: true })
  // keep what's only this video's (characters, format…) from an existing style.json
  const prev = existsSync(join(W, 'style.json')) ? readJson(join(W, 'style.json')) : {}
  for (const k of DROP)
    if (prev[k] !== undefined && k !== 'setup' && k !== 'presetDir') out[k] = prev[k]
  writeFileSync(join(W, 'style.json'), JSON.stringify(out, null, 2) + '\n')
  console.log(`wrote ${join(W, 'style.json')}`)
  show(m)
} else if (cmd === 'last') {
  const p = lastVideo()
  if (!p) stop(`no earlier video with a style.json in ${workspace}`, 1)
  const s = readJson(p)
  if (JSON_OUT) console.log(JSON.stringify({ file: p, style: s }, null, 2))
  else console.log(`${p}\n${JSON.stringify(s, null, 2)}`)
} else if (cmd === 'profiles') {
  const p = readProfiles()
  if (JSON_OUT) console.log(JSON.stringify(p, null, 2))
  else if (!Object.keys(p).length)
    console.log(
      `no profiles yet (setup.mjs save <name> <$W> makes one; stored in ${profilesFile || 'the config'})`
    )
  else
    for (const [n, v] of Object.entries(p))
      console.log(
        `${n}: ${['preset', 'level', 'minutes', 'language', 'voice', 'pace', 'mode']
          .filter((k) => v[k] !== undefined)
          .map((k) => `${k} ${v[k]}`)
          .join(' · ')}`
      )
} else if (cmd === 'playlists') {
  const p = readPlaylists()
  const profiles = readProfiles()
  if (JSON_OUT) console.log(JSON.stringify(p, null, 2))
  else if (!Object.keys(p).length)
    console.log(
      `no playlists yet (add them to "playlists" in ${config ? config.file || 'the config' : playlistsFile}: "<key>": {"id": "PL…", "title": "…", "profiles": ["<profile>"]})`
    )
  else
    for (const [k, v] of Object.entries(p)) {
      const linked = []
        .concat(v?.profiles || [])
        .map((n) => (profiles[n] ? n : `${n} (no such profile)`))
      console.log(
        `${k}: ${v?.title || '(no title)'} · ${v?.id || '(no id)'}${S.PLAYLIST_ID.test(String(v?.id || '')) ? '' : ' (not a YouTube playlist ID)'} · profiles ${linked.join(', ') || '—'}${v?.note ? ` · ${v.note}` : ''}`
      )
    }
} else if (cmd === 'save') {
  const [name, dir] = positional
  if (!name || !dir) stop('usage: setup.mjs save <name> <$W>')
  if (!/^[\w-]+$/.test(name)) stop('a profile name is letters, numbers, - and _')
  const sj = join(resolve(dir), 'style.json')
  if (!existsSync(sj)) stop(`no style.json in ${dir}`)
  const s = reusable(readJson(sj))
  delete s.research // decided per topic
  if (config) {
    if (!config.file)
      stop('no faceless-youtube.config.json yet: run the first-run setup (SKILL.md §0) first')
    rawConfig.profiles = { ...(rawConfig.profiles || {}), [name]: s }
    writeFileSync(config.file, JSON.stringify(rawConfig, null, 2) + '\n')
  } else {
    const all = { ...readProfiles(), [name]: s }
    mkdirSync(dirname(profilesFile), { recursive: true })
    writeFileSync(profilesFile, JSON.stringify(all, null, 2) + '\n')
  }
  console.log(`saved profile "${name}" in ${profilesFile}: ${JSON.stringify(s)}`)
} else {
  console.error(
    'usage: setup.mjs propose|write [<$W>] [--profile <name>] [--last] [--set key=value …] [--json]\n' +
      '       setup.mjs last | profiles | playlists | save <name> <$W>'
  )
  process.exit(1)
}
