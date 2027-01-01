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
//   node setup.mjs save <name> --set key=value …   saves those settings as a profile, without a video
//   node setup.mjs remove <name>          removes a profile
//   node setup.mjs init --set identity.name=… … [--force] [--json]
//        the first-run setup (SKILL.md §0) in the working folder: faceless-youtube.config.json with what was given,
//        channel/channel.md and channel/youtube-settings.md filled from the templates in ../references/ (kept when
//        they exist), and the workspace and .env added to .gitignore. Keys: identity.name, identity.handle,
//        identity.promise, identity.audience, identity.pillars, identity.languages, identity.company, look.preset,
//        look.colors.<ground|main|second|accent>, video.voice, video.illustrations, video.titles, credit,
//        integrations.zentesimal, links (a JSON list of {name, url, when}). Lists take JSON or commas.
//   node setup.mjs defaults --set key=value … [--json]   the config's video defaults (preset goes to look.preset)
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
import { basename, dirname, join, relative, resolve } from 'node:path'
import { ENTRANCE_MODES, entranceMode } from './entrance.mjs'
import { CAPTION_STYLES, SFX_MODES, SIDEKICK_MODES, STEPS_MODES } from './overlays.mjs'
import * as S from './style.mjs'
import { providerOf, voiceWpm } from './voices.mjs'

const CONFIG_NAME = 'faceless-youtube.config.json'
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
let E = null
try {
  E = await import('./env.mjs')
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
// settings reused from another video (a profile, --last) never carry its topic, its topic-sheet row (topicId), its
// source or its playlist: the new video has its own (a playlist links itself to profiles from its side, its "profiles"). A generatedThumbs that's
// off isn't carried either (it may only mean there was no key then): each video re-checks the key, and
// `--set generatedThumbs=false` turns it off for one video.
const reusable = (o) => {
  const { topic, topicId, source, sourceOwner, playlist, ...rest } = clean(o)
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

const VIDEO_DEFAULTS = [...Object.keys(BASE), 'preset', 'thumbs', 'audience']
const INIT_TEXT = {
  'identity.name': 80,
  'identity.promise': 200,
  'identity.audience': 300,
  'identity.company': 80
}
const COLOR_KEYS = ['ground', 'main', 'second', 'accent']
const LANG_NAMES = { en: 'English', es: 'Spanish' }

function rawSets() {
  const out = []
  args.forEach((a, i) => {
    if (a !== '--set') return
    const kv = args[i + 1] || ''
    const at = kv.indexOf('=')
    if (at < 1) stop(`--set wants key=value, got "${kv}"`)
    out.push([kv.slice(0, at), kv.slice(at + 1)])
  })
  return out
}

function listOf(v, what) {
  let items = v.split(',')
  if (/^\s*\[/.test(v)) {
    try {
      items = JSON.parse(v)
    } catch {
      stop(`${what} is not a valid JSON list`)
    }
    if (!Array.isArray(items)) stop(`${what} must be a list`)
  }
  return [...new Set(items.map((x) => String(x).trim()).filter(Boolean))]
}

const unsafe = (text) => /[|`\r\n]/.test(text)

function initFields() {
  const f = {}
  for (const [key, v] of rawSets()) {
    if (INIT_TEXT[key]) {
      const text = v.replace(/\s+/g, ' ').trim()
      if (text.length > INIT_TEXT[key]) stop(`${key} is longer than ${INIT_TEXT[key]} characters`)
      if (unsafe(text)) stop(`${key} can't contain | or \``)
      f[key] = text
    } else if (key === 'identity.handle') {
      const handle = v.trim().replace(/^@/, '')
      if (handle && !/^[A-Za-z0-9._-]{3,30}$/.test(handle))
        stop('identity.handle is 3–30 letters, numbers, dots, dashes or underscores')
      f[key] = handle
    } else if (key === 'identity.pillars') {
      const pillars = listOf(v, key)
      if (pillars.length > 6) stop('identity.pillars takes up to 6 pillars')
      if (pillars.some((p) => p.length > 60 || unsafe(p) || p.includes('*')))
        stop('each pillar is up to 60 characters, without |, ` or *')
      f[key] = pillars
    } else if (key === 'identity.languages') {
      const tags = listOf(v, key)
      if (!tags.length) stop('identity.languages needs at least one language')
      for (const t of tags) {
        if (!S.LANGUAGE_TAG.test(t)) stop(`${t} is not a language tag (en, es, en-US, es-ES …)`)
        if (!LANG_NAMES[t.split('-')[0]])
          stop(`videos are made in English or Spanish for now, not ${t}`)
      }
      f[key] = tags
    } else if (key === 'look.preset') {
      const presets = S.listPresets()
      if (!presets.includes(v)) stop(`look "${v}" is not in styles/ (have: ${presets.join(', ')})`)
      f[key] = v
    } else if (key.startsWith('look.colors.') && COLOR_KEYS.includes(key.slice(12))) {
      if (!/^#[0-9a-fA-F]{6}$/.test(v)) stop(`${key} must be a colour like #2457d6`)
      f[key] = v.toLowerCase()
    } else if (key === 'video.voice') {
      if (!/^[\w.-]+(:[\w.-]+)?$/.test(v)) stop(`video.voice "${v}" is not a voice name`)
      f[key] = v
    } else if (['video.illustrations', 'credit', 'integrations.zentesimal'].includes(key)) {
      if (v !== 'true' && v !== 'false') stop(`${key} must be true or false`)
      f[key] = v === 'true'
    } else if (key === 'video.titles') {
      if (!TITLE_MODES.includes(v)) stop(`video.titles must be ${TITLE_MODES.join(' or ')}`)
      f[key] = v
    } else if (key === 'links') {
      let links
      try {
        links = JSON.parse(v)
      } catch {
        stop('links must be a JSON list of {name, url, when}')
      }
      if (!Array.isArray(links) || links.length > 10) stop('links is a list of up to 10 links')
      f[key] = links.map((l) => {
        const [name, url, when] = [l?.name, l?.url, l?.when].map((x) => String(x ?? '').trim())
        if (!name || !/^https?:\/\/\S+$/.test(url) || [name, url, when].some(unsafe))
          stop('each link needs a name and an http(s) URL, without | or `')
        return { name, url, when }
      })
    } else stop(`init doesn't take ${key} (setup.mjs defaults sets the video settings)`)
  }
  return f
}

function initConfig(f, prev) {
  const cfg = structuredClone(prev)
  const put = (path, value) => {
    const keys = path.split('.')
    let o = cfg
    for (const k of keys.slice(0, -1))
      o = o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? o[k] : (o[k] = {})
    o[keys.at(-1)] = value
  }
  for (const [k, v] of Object.entries(f)) if (k !== 'links') put(k, v)
  if (f['identity.languages']) put('identity.language', f['identity.languages'][0].split('-')[0])
  if (cfg.credit === undefined) cfg.credit = S.DEFAULTS.credit
  return cfg
}

function section(md, heading, edit) {
  const start = md.indexOf(heading)
  if (start < 0) return md
  const next = md.indexOf('\n## ', start + heading.length)
  const end = next < 0 ? md.length : next + 1
  return md.slice(0, start) + edit(md.slice(start, end)) + md.slice(end)
}

function replaceBlock(text, isLine, rows) {
  const lines = text.split('\n')
  const first = lines.findIndex(isLine)
  if (first < 0) return text
  let last = first
  while (last + 1 < lines.length && isLine(lines[last + 1])) last++
  const next = typeof rows === 'function' ? rows(lines.slice(first, last + 1)) : rows
  return [...lines.slice(0, first), ...next, ...lines.slice(last + 1)].join('\n')
}

const tableBody = (md, heading, rows) =>
  section(md, heading, (s) => {
    const lines = s.split('\n')
    const sep = lines.findIndex((l) => /^\|\s*-{3,}/.test(l))
    if (sep < 0) return s
    let end = sep + 1
    while (end < lines.length && lines[end].startsWith('|')) end++
    return [...lines.slice(0, sep + 1), ...rows, ...lines.slice(end)].join('\n')
  })

const bullets = (md, heading, rows) =>
  section(md, heading, (s) => replaceBlock(s, (l) => l.startsWith('- '), rows))

const fenced = (md, heading, content) =>
  section(md, heading, (s) => s.replace(/```\n[\s\S]*?\n```/, '```\n' + content + '\n```'))

function alignTables(md) {
  const lines = md.split('\n')
  for (let i = 0; i < lines.length; ) {
    if (!lines[i].startsWith('|')) {
      i++
      continue
    }
    let j = i
    while (j < lines.length && lines[j].startsWith('|')) j++
    const rows = lines.slice(i, j).map((l) =>
      l
        .replace(/^\||\|\s*$/g, '')
        .split('|')
        .map((c) => c.trim())
    )
    const rule = (c, n) => n === 1 && /^-+$/.test(c)
    const widths = rows[0].map((_, k) =>
      Math.max(3, ...rows.map((r, n) => (rule(r[k] ?? '', n) ? 3 : (r[k] ?? '').length)))
    )
    rows.forEach((r, n) => {
      const cells = widths.map((w, k) =>
        rule(r[k] ?? '', n) ? '-'.repeat(w) : (r[k] ?? '').padEnd(w)
      )
      lines[i + n] = `| ${cells.join(' | ')} |`
    })
    i = j
  }
  return lines.join('\n')
}

function footerText(f, name) {
  const lines = [`About this channel: ${f['identity.promise'] || name}`]
  if (f['identity.handle'])
    lines.push(
      `Subscribe for the next one: https://www.youtube.com/@${f['identity.handle']}?sub_confirmation=1`
    )
  return lines.join('\n')
}

function channelMd(f) {
  let md = readFileSync(join(S.skill, 'references', 'channel.example.md'), 'utf8')
  md = md.replace(/^\*\*Example\.\*\*.*\n\n/m, '')
  const name = f['identity.name'] || S.DEFAULTS.identity.name
  const handle = f['identity.handle']
  const tags = f['identity.languages'] || []
  const promise = f['identity.promise']
  const row = (field, value) => {
    md = md.replace(
      new RegExp(`^\\|\\s*${field}\\s*\\|.*\\|[ \\t]*$`, 'm'),
      `| ${field} | ${value} |`
    )
  }
  row('Channel name', name)
  row('Handle', handle ? '`' + handle + '`' : '-')
  row('Avatar', '-')
  if (f['video.voice'])
    md = md.replace('`af_heart` by default', '`' + f['video.voice'] + '` by default')
  row('Promise', promise || '-')
  row('Audience', f['identity.audience'] || '-')
  if (tags.length) {
    const names = [...new Set(tags.map((t) => LANG_NAMES[t.split('-')[0]]))]
    row(
      'Language',
      names.length > 1 ? `${names[0]} (default) or ${names.slice(1).join(' or ')}` : names[0]
    )
    row('YouTube languages', tags.join(', '))
  } else row('YouTube languages', '-')
  row('Upload rhythm', 'regularly')
  const pillars = f['identity.pillars'] || []
  md = tableBody(
    md,
    '## Content pillars',
    pillars.length ? pillars.map((p) => `| **${p}** | - | - |`) : ['| - | - | - |']
  )
  const reminder = (promise || `Welcome back to ${name}.`).replace(/"/g, "'")
  md = bullets(md, '## Channel reminder lines', [`- "${reminder}"`])
  md = bullets(md, '## Subscribe asks', (lines) => [
    ...lines.filter((l) => !/\bAI\b|test|experiment/i.test(l)),
    '- Outro: "If you want the next one, subscribe."'
  ])
  const links = f.links || []
  md = tableBody(
    md,
    '## Links to offer',
    links.length
      ? links.map((l) => `| ${l.name} | ${l.url} | ${l.when || '-'} |`)
      : ['| -        | -   | -             |']
  )
  md = fenced(md, '## Description footer', footerText(f, name))
  if (handle) md = md.replace(/\nReplace `<handle>`[^\n]*\n?/, '\n')
  return alignTables(md)
}

function settingsMd(f) {
  let md = readFileSync(join(S.skill, 'references', 'youtube-settings.example.md'), 'utf8')
  md = md.replace(/^\*\*Example\.\*\*.*\n\n/m, '')
  const name = f['identity.name'] || S.DEFAULTS.identity.name
  md = md.replaceAll('<Channel name>', name)
  if (f['identity.handle']) md = md.replace('@<handle>', '@' + f['identity.handle'])
  const promise = f['identity.promise']
  const audience = f['identity.audience']
  const pillars = f['identity.pillars'] || []
  if (promise || audience || pillars.length) {
    const who = audience
      ? `For ${/^[A-Z][a-z]/.test(audience) ? audience[0].toLowerCase() + audience.slice(1) : audience}${/[.!?]$/.test(audience) ? '' : '.'}`
      : "<Who it's for, in one or two sentences.>"
    const description = [
      promise || '<The promise in one line: what a viewer gets from every video.>',
      '',
      who,
      ...(pillars.length
        ? ['', 'Every video is one of these:', ...pillars.map((p) => `• ${p}`)]
        : [])
    ].join('\n')
    md = md.replace(
      /(\*\*Description\*\* \(≤ 1,000[^\n]*\n\n```\n)[\s\S]*?(\n```)/,
      `$1${description}$2`
    )
  }
  return md.replace('<footer from channel.md>', footerText(f, name))
}

function initProject() {
  if (!E) stop('init needs scripts/env.mjs')
  const dir = process.cwd()
  const file = join(dir, CONFIG_NAME)
  const exists = existsSync(file)
  if (exists && !args.includes('--force'))
    stop(
      `${CONFIG_NAME} is already here: change the video defaults with setup.mjs defaults, or run init again with --force`
    )
  const f = initFields()
  const cfg = initConfig(f, exists ? readJson(file) : {})
  const paths = { ...S.DEFAULTS.paths, ...(cfg.paths || {}) }
  const wrote = [CONFIG_NAME]
  const kept = []
  writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n')
  const kit = [
    [paths.channel, () => channelMd(f)],
    [join(paths.kit, 'youtube-settings.md'), () => settingsMd(f)]
  ]
  for (const [rel, make] of kit) {
    const p = resolve(dir, rel)
    const shown = relative(dir, p)
    if (existsSync(p)) {
      kept.push(shown)
      continue
    }
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, make())
    wrote.push(shown)
  }
  const clone = existsSync(join(dir, 'skills', 'faceless-youtube-video-creator'))
  const workspace = relative(dir, resolve(dir, paths.workspace))
  const ignored = clone ? [] : E.ignoreInGit(dir, [`${workspace}/`, '.env'])
  return { config: CONFIG_NAME, wrote, kept, gitignore: ignored, identity: cfg.identity || {} }
}

if (cmd === 'init') {
  const r = initProject()
  if (JSON_OUT) console.log(JSON.stringify(r, null, 2))
  else {
    console.log(`wrote ${r.wrote.join(', ')}`)
    if (r.kept.length) console.log(`kept ${r.kept.join(', ')} (already there)`)
    if (r.gitignore.length) console.log(`.gitignore: added ${r.gitignore.join(', ')}`)
  }
  process.exit(0)
}

if (cmd === 'defaults') {
  if (!config?.file) stop('no faceless-youtube.config.json yet: run setup.mjs init first')
  const given = sets()
  const keys = Object.keys(given)
  if (!keys.length) stop('usage: setup.mjs defaults --set key=value …')
  const bad = keys.filter((k) => !VIDEO_DEFAULTS.includes(k))
  if (bad.length) stop(`not a video default: ${bad.join(', ')}`)
  merge()
  const { preset, ...video } = given
  if (preset !== undefined) rawConfig.look = { ...(rawConfig.look || {}), preset }
  if (Object.keys(video).length) rawConfig.video = { ...(rawConfig.video || {}), ...video }
  writeFileSync(config.file, JSON.stringify(rawConfig, null, 2) + '\n')
  const out = { video: rawConfig.video || {}, preset: rawConfig.look?.preset ?? null }
  if (JSON_OUT) console.log(JSON.stringify(out, null, 2))
  else console.log(`saved the video defaults in ${config.file}: ${JSON.stringify(given)}`)
  process.exit(0)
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
  const given = sets()
  if (!name || (!dir && !Object.keys(given).length))
    stop('usage: setup.mjs save <name> <$W>, or setup.mjs save <name> --set key=value …')
  if (!/^[\w-]+$/.test(name)) stop('a profile name is letters, numbers, - and _')
  let s
  if (dir) {
    const sj = join(resolve(dir), 'style.json')
    if (!existsSync(sj)) stop(`no style.json in ${dir}`)
    s = reusable(readJson(sj))
  } else {
    const bad = Object.keys(given).filter((k) => !VIDEO_DEFAULTS.includes(k))
    if (bad.length) stop(`a profile doesn't keep ${bad.join(', ')}`)
    merge()
    s = reusable(given)
  }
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
  if (JSON_OUT) console.log(JSON.stringify({ name, profile: s }, null, 2))
  else console.log(`saved profile "${name}" in ${profilesFile}: ${JSON.stringify(s)}`)
} else if (cmd === 'remove') {
  const [name] = positional
  if (!name) stop('usage: setup.mjs remove <name>')
  const all = { ...readProfiles() }
  if (!all[name]) stop(`no profile "${name}"`)
  delete all[name]
  if (config) {
    if (!config.file) stop('no faceless-youtube.config.json yet')
    rawConfig.profiles = all
    writeFileSync(config.file, JSON.stringify(rawConfig, null, 2) + '\n')
  } else writeFileSync(profilesFile, JSON.stringify(all, null, 2) + '\n')
  if (JSON_OUT) console.log(JSON.stringify({ name, removed: true }))
  else console.log(`removed profile "${name}"`)
} else {
  console.error(
    'usage: setup.mjs propose|write [<$W>] [--profile <name>] [--last] [--set key=value …] [--json]\n' +
      '       setup.mjs last | profiles | playlists | save <name> <$W> | save <name> --set key=value …\n' +
      '       setup.mjs remove <name> | init --set key=value … [--force] | defaults --set key=value …'
  )
  process.exit(1)
}
