#!/usr/bin/env node
// Checks $W/youtube.json (the video's metadata, ready to paste into YouTube Studio) against YouTube's limits.
// Local only: no network, nothing is uploaded.
//
//   node youtube-meta.mjs <$W>     prints the metadata summary; exit 2 on a problem
//
// $W/youtube.json (written in the skill's packaging step):
//   title (≤ 100, ≤ 60 recommended; warns when it sells more or less than style.json's `clickbait` level asks,
//   packaging.mjs) · titleOptions · description (≤ 5,000 bytes, chapters from out/chapters.txt) ·
//   tags (≤ 500 characters together) · categoryId ("28" Science & Technology, "27" Education) · language ("en",
//   "es"; YouTube gets the channel's tag for it, from the channel's languages: "es" → "es-ES" when the channel lists
//   es-ES) · defaultLanguage / defaultAudioLanguage (optional: YouTube's title-and-description and video language,
//   when they differ from that tag) · madeForKids (false) · containsSyntheticMedia (YouTube's altered or synthetic content disclosure: true
//   whenever the video uses AI, i.e. an AI voiceover (every video but a presenter's) or generated illustrations;
//   false on such a video fails) ·
//   thumbnails (["thumbs/thumb-A.png", "thumbs/thumb-B.png"], plus "thumbs/thumb-C.png" when there is one) · captions ("out/video.srt") · pinnedComment (the
//   first comment to post and pin: ≤ 300 characters recommended, one ask, at most one link) · pinnedCommentType
//   ("question", "resource", "next" or "vote"; script playbook › Pinned comment)
//
// playlist (optional, a long video only): the playlist the video goes in (style.json's `playlist`, setup.mjs), as
// {"id": "PL…", "title": "…", "url": "https://www.youtube.com/playlist?list=<id>"}. The id must be a playlist ID and
// the url its own; it warns when style.json has a playlist that youtube.json lacks (or another one), and when the description
// doesn't link it (the "more episodes" line, SKILL.md §6).
//
// A Short ($W/style.json "format": "short", or --short) is checked as one: title ≤ 70 recommended, no chapters
// or A/B thumbnails, `cover` ("cover/cover.png": the approved 1080×1920 cover from render-thumbnails.mjs),
// captions "out/short.srt", the description links the long video (`longVideo`: its URL, also set as the Short's
// Related video in Studio), `#Shorts` in the title or description. It also checks the captions for the same MP4
// on the other platforms: `instagram.caption` (Reels: ≤ 2,200 characters, ≤ 5 hashtags) and `tiktok.caption`
// (≤ 4,000 characters; warns outside 200–600 and without an emoji, packaging.mjs), each the text to paste, with its 3–5 hashtags at the end, and `instagram.aiLabel` /
// `tiktok.aiLabel`: that app's AI label, separate from YouTube's `containsSyntheticMedia`. Meta requires it on
// realistic-sounding AI audio, so an AI voiceover (style.json `voice`) with `instagram.aiLabel: false` fails.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { stage } from './jsonl.mjs'
import { tiktokWarnings, titleWarnings } from './packaging.mjs'

const args = process.argv.slice(2)
const W = args[0] && resolve(args[0])
if (!W || !existsSync(join(W, 'youtube.json'))) {
  console.error('usage: youtube-meta.mjs <video folder with youtube.json>')
  process.exit(1)
}
stage('details')
let m
try {
  m = JSON.parse(readFileSync(join(W, 'youtube.json'), 'utf8'))
} catch (e) {
  console.error('youtube-meta: youtube.json is not valid JSON: ' + e.message)
  process.exit(1)
}
let styleJson = {}
try {
  if (existsSync(join(W, 'style.json')))
    styleJson = JSON.parse(readFileSync(join(W, 'style.json'), 'utf8'))
} catch {}
const SHORT = args.includes('--short') || styleJson.format === 'short'
// made with AI: an AI voiceover (any video but a presenter's) or generated illustrations. Such a video is
// disclosed on YouTube (containsSyntheticMedia), Instagram and TikTok (aiLabel)
const aiVoice = Boolean(styleJson.voice && styleJson.format !== 'presenter')
const aiPictures = styleJson.illustrations === true || styleJson.mode === 'storyteller'
const aiMade = aiVoice || aiPictures
const d = {
  categoryId: '28',
  language: 'en',
  madeForKids: false,
  containsSyntheticMedia: aiMade,
  // A and B, plus C (the generated one) when §7 made it
  thumbnails: SHORT
    ? []
    : ['A', 'B', 'C']
        .map((v) => `thumbs/thumb-${v}.png`)
        .filter((t, i) => i < 2 || existsSync(join(W, t))),
  captions: SHORT ? 'out/short.srt' : 'out/video.srt',
  ...(SHORT ? { cover: 'cover/cover.png' } : {}),
  ...m
}

const problems = []
const warnings = []
const len = (s) => [...s].length

// YouTube's language fields: the channel's tag for the video's language (style.mjs), unless youtube.json sets them
let langTag = d.language || null
let channelLangs = []
try {
  const S = await import('./style.mjs')
  channelLangs = S.channelLanguages(W)
  langTag = S.youtubeLanguage(d.language, channelLangs)
} catch {}
const ytLang = {
  video: d.defaultAudioLanguage || langTag,
  text: d.defaultLanguage || langTag
}
for (const [k, v] of [
  ['defaultAudioLanguage', ytLang.video],
  ['defaultLanguage', ytLang.text]
])
  if (v && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(v))
    problems.push(`${k} "${v}" isn't a language tag YouTube takes (en, es, pt-BR, es-419)`)
const langBase = (t) => String(t).split('-')[0].toLowerCase()
if (
  ytLang.video &&
  channelLangs.length &&
  !channelLangs.some((t) => langBase(t) === langBase(ytLang.video))
)
  warnings.push(
    `the video is in "${ytLang.video}", which isn't one of the channel's languages (${channelLangs.join(', ')})`
  )
const title = String(d.title || '').trim()
if (!title) problems.push('no title')
if (len(title) > 100) problems.push(`title is ${len(title)} characters (max 100)`)
else if (len(title) > (SHORT ? 70 : 60))
  warnings.push(
    `title is ${len(title)} characters; over ${SHORT ? '70 gets cut on the Shorts player' : '60 gets cut in search'}`
  )
for (const t of d.titleOptions || [])
  if (len(t) > 100) problems.push(`title option "${t.slice(0, 30)}…" is over 100 characters`)
// the click-bait level: the video's style.json (a Short's copy carries it), else the config's video default, else 3
let clickbait = 3
try {
  const S = await import('./style.mjs')
  clickbait = S.clickbaitLevel(styleJson.clickbait ?? S.loadConfig(W).video?.clickbait)
} catch {}
if (title) warnings.push(...titleWarnings(title, d.titleOptions || [], clickbait))
// the title mode (SKILL.md §6): with the decision model on, the titles come from a ranked battery
if (
  title &&
  !SHORT &&
  styleJson.titles === 'model' &&
  !existsSync(join(W, 'analysis', 'titles.md'))
)
  warnings.push(
    'titles: model, but there is no analysis/titles.md: rank the candidates (title-model.mjs rank), or say why the default titles were used'
  )
const desc = String(d.description || '')
// the credit line (open-source copy: the config's "credit", asked once at setup): on, but the link isn't there
const CREDIT_URL = 'github.com/zentesimal/faceless-youtube-video-creator-skill'
try {
  const S = await import('./style.mjs')
  if (!SHORT && S.loadConfig && S.loadConfig(W).credit !== false && !desc.includes(CREDIT_URL))
    warnings.push(
      `the credit is on ("credit" in the config) but the description has no credit line: add it last (SKILL.md §6), or set "credit": false`
    )
} catch {}
if (!desc.trim()) problems.push('no description')
// the playlist (SKILL.md §6): youtube.json's own, checked against style.json's (setup.mjs) and the description
const pl = d.playlist ?? null
let plOk = false
try {
  const S = await import('./style.mjs')
  const want = S.stylePlaylist(styleJson)
  if (pl != null && SHORT)
    warnings.push('a Short goes in no playlist: take `playlist` out of youtube.json')
  else if (pl != null) {
    if (typeof pl !== 'object' || Array.isArray(pl))
      problems.push('playlist is {"id", "title", "url"}')
    else if (!S.PLAYLIST_ID.test(String(pl.id || '')))
      problems.push(`playlist.id "${pl.id ?? ''}" isn't a YouTube playlist ID (PL…)`)
    else {
      plOk = true
      if (!pl.url) warnings.push(`playlist has no url: ${S.playlistUrl(pl.id)}`)
      else if (pl.url !== S.playlistUrl(pl.id))
        problems.push(`playlist.url isn't playlist.id's: want ${S.playlistUrl(pl.id)}`)
      if (!desc.includes(`list=${pl.id}`))
        warnings.push(
          `the description doesn't link the playlist: add a "more episodes" line with ${S.playlistUrl(pl.id)} before the footer`
        )
      if (want && want.id !== pl.id)
        warnings.push(`playlist ${pl.id} isn't style.json's (${want.id}): which one is it?`)
      else if (styleJson.playlist === 'none')
        warnings.push('style.json says no playlist, but youtube.json has one')
    }
  } else if (want && !SHORT)
    warnings.push(
      `style.json puts the video in the playlist ${want.title ? `"${want.title}" ` : ''}(${want.id}), but youtube.json has no playlist: add {"id", "title", "url"} and the "more episodes" line`
    )
} catch {}
if (Buffer.byteLength(desc) > 5000)
  problems.push(`description is ${Buffer.byteLength(desc)} bytes (max 5,000)`)
for (const [k, v] of [
  ['title', title],
  ['description', desc]
])
  if (/[<>]/.test(v)) problems.push(`${k} contains < or >, which YouTube rejects`)
const tags = (d.tags || []).map((t) => String(t).trim()).filter(Boolean)
const tagChars =
  tags.reduce((a, t) => a + t.length + (t.includes(' ') ? 2 : 0), 0) + Math.max(0, tags.length - 1)
if (tagChars > 500) problems.push(`tags take ${tagChars} characters (max 500)`)
// chapters: first at 0:00, at least 3, ascending, each ≥ 10 s
const toSec = (s) => s.split(':').reduce((a, x) => a * 60 + Number(x), 0)
const chapters = [...desc.matchAll(/^\s*((?:\d+:)?\d{1,2}:\d{2})\s+\S/gm)].map((x) => toSec(x[1]))
if (SHORT) {
  if (chapters.length)
    problems.push('a Short has no chapters: take the timestamps out of the description')
  const url = String(d.longVideo || '').trim()
  if (!url) problems.push('no longVideo: the URL of the long video this Short comes from')
  else if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url))
    problems.push(`longVideo is not a YouTube URL: ${url}`)
  else if (!desc.includes(url))
    problems.push('the description does not link the long video (longVideo)')
  if (!/#shorts\b/i.test(title + ' ' + desc))
    warnings.push('no #Shorts in the title or description')
  warnings.push(
    'set "Related video" to the long video in Studio (Shorts › Related video): no API for it'
  )
} else if (chapters.length) {
  if (chapters[0] !== 0) problems.push('the first chapter must be at 0:00')
  if (chapters.length < 3) problems.push('YouTube needs at least 3 chapters')
  chapters.forEach((c, i) => {
    if (i && c - chapters[i - 1] < 10)
      problems.push(`chapters at ${chapters[i - 1]} s and ${c} s are less than 10 s apart`)
  })
  const real = existsSync(join(W, 'out/chapters.txt'))
    ? readFileSync(join(W, 'out/chapters.txt'), 'utf8')
        .split('\n')
        .filter((l) => /^\d/.test(l))
        .map((l) => toSec(l.split(' ')[0]))
    : []
  if (real.length && real.join() !== chapters.join())
    warnings.push("the description's chapters differ from out/chapters.txt (the real render times)")
} else warnings.push('no chapters in the description (paste out/chapters.txt)')
if (typeof d.madeForKids !== 'boolean') problems.push('madeForKids must be true or false')
if (typeof d.containsSyntheticMedia !== 'boolean')
  problems.push('containsSyntheticMedia must be true or false')
else if (aiMade && d.containsSyntheticMedia !== true)
  problems.push(
    `containsSyntheticMedia is false, but this video uses AI (${[aiVoice && 'an AI voiceover', aiPictures && 'generated illustrations'].filter(Boolean).join(' and ')}): set it to true (YouTube's "altered or synthetic content" disclosure)`
  )
for (const t of d.thumbnails) {
  const p = join(W, t)
  if (!existsSync(p)) warnings.push(`no thumbnail at ${t} yet (§7 renders them)`)
  else if (statSync(p).size > 2 * 1048576) problems.push(`${t} is over 2 MB (YouTube's limit)`)
}
if (SHORT && d.thumbnails.length)
  warnings.push('a Short has no A/B thumbnails: put the approved cover in `cover` instead')
// the cover: a 1080×1920 PNG (or JPEG) ≤ 2 MB
if (SHORT) {
  const p = d.cover && join(W, d.cover)
  if (!p || !existsSync(p))
    warnings.push(
      `no cover at ${d.cover || 'cover/cover.png'} yet (render-thumbnails.mjs … --pick)`
    )
  else {
    if (statSync(p).size > 2 * 1048576) problems.push(`${d.cover} is over 2 MB`)
    const b = readFileSync(p)
    if (b.readUInt32BE(0) === 0x89504e47) {
      const [w, h] = [b.readUInt32BE(16), b.readUInt32BE(20)]
      if (w * 16 !== h * 9)
        warnings.push(`${d.cover} is ${w}×${h}; a Short's cover is 1080×1920 (9:16)`)
    }
  }
}
// the same Short on Instagram Reels and TikTok: a caption each, ready to paste, hashtags at the end
const social = {}
if (SHORT) {
  // AI-made by these apps' rules: the same as YouTube's disclosure (above), or a video disclosed there anyway
  const aiLabelled = aiMade || d.containsSyntheticMedia === true
  const platforms = [
    // name, key, max characters, max hashtags (a problem above it on Reels, a warning on TikTok),
    // the AI label's name in the app, whether a missing label on AI-made content is a problem (Meta requires it)
    ['Instagram', 'instagram', 2200, 5, true, 'AI info', true],
    ['TikTok', 'tiktok', 4000, 5, false, 'AI-generated content', false]
  ]
  const labels = []
  for (const [name, key, maxChars, maxTags, hardTagLimit, labelName, labelRequired] of platforms) {
    const caption = String(d[key]?.caption || '').trim()
    if (!caption) {
      warnings.push(`no ${key}.caption: the ${name} caption for this Short (shorts playbook)`)
      continue
    }
    const hashtags = caption.match(/#[\p{L}\p{N}_]+/gu) || []
    const aiLabel = d[key].aiLabel
    social[key] = { chars: len(caption), hashtags: hashtags.length, aiLabel }
    if (aiLabel !== undefined && typeof aiLabel !== 'boolean')
      problems.push(`${key}.aiLabel must be true or false`)
    else if (aiLabel === true) labels.push(`${name} "${labelName}"`)
    else if (aiLabelled)
      (labelRequired && aiLabel === false ? problems : warnings).push(
        aiLabel === undefined
          ? `no ${key}.aiLabel: this Short has an AI voice, so set it to true (${name}'s "${labelName}")`
          : `${key}.aiLabel is false, but this Short has an AI voice: ${name} ${labelRequired ? 'requires' : 'asks for'} its "${labelName}" label`
      )
    if (len(caption) > maxChars)
      problems.push(`${key}.caption is ${len(caption)} characters (${name}'s max is ${maxChars})`)
    if (hashtags.length > maxTags)
      (hardTagLimit ? problems : warnings).push(
        `${key}.caption has ${hashtags.length} hashtags (${hardTagLimit ? `${name} allows ${maxTags}` : `keep it to 3–${maxTags}`})`
      )
    else if (hashtags.length < 3)
      warnings.push(`${key}.caption has ${hashtags.length} hashtags; use 3–5 topic hashtags`)
    const firstLine = caption.split('\n')[0]
    if (len(firstLine) > 125)
      warnings.push(
        `${key}.caption's first line is ${len(firstLine)} characters; past ~125 it's cut off before "more"`
      )
    if (/https?:\/\/|www\./i.test(caption))
      warnings.push(
        `${key}.caption has a link, which ${name} doesn't make clickable: name the YouTube channel instead`
      )
    if (hashtags.some((h) => /^#shorts$/i.test(h)))
      warnings.push(`${key}.caption has #Shorts, which is YouTube's: take it out`)
    const empty = hashtags.filter((h) => /^#(fyp|foryou|foryoupage|viral|parati)$/i.test(h))
    if (empty.length)
      warnings.push(`${key}.caption has ${empty.join(' ')}: swap for topic hashtags`)
    if (key === 'tiktok') warnings.push(...tiktokWarnings(caption, d.language))
  }
  if (labels.length) warnings.push(`turn on the AI label when you upload: ${labels.join(', ')}`)
}
if (d.captions && !existsSync(join(W, d.captions))) warnings.push(`no subtitles at ${d.captions}`)
// the pinned comment: one ask, line 1 carries it, at most one real link (script playbook › Pinned comment)
const pinned = String(d.pinnedComment || '').trim()
const PINNED_TYPES = ['question', 'resource', 'next', 'vote']
const pinnedType = d.pinnedCommentType
const pinnedLinks = pinned.match(/https?:\/\/[^\s)]+/gi) || []
if (!pinned)
  warnings.push(
    'no pinnedComment: propose a question, resource, next-video or vote comment (script playbook › Pinned comment)'
  )
else {
  if (len(pinned) > 10000) problems.push(`pinnedComment is ${len(pinned)} characters (max 10,000)`)
  else if (len(pinned) > 300)
    warnings.push(
      `pinnedComment is ${len(pinned)} characters; keep it to 300, only the first lines show before "Read more"`
    )
  if (/<[^>\s]*>|\[(link|url|enlace)\]|example\.(com|org)|youtu\.be\/…|\/…/i.test(pinned))
    problems.push('pinnedComment has a placeholder link: put the real URL in, or pick another type')
  if (pinnedType !== undefined && !PINNED_TYPES.includes(pinnedType))
    problems.push(`pinnedCommentType must be one of ${PINNED_TYPES.join(', ')}`)
  if (pinnedLinks.length > 1)
    warnings.push(`pinnedComment has ${pinnedLinks.length} links: one ask, one link at most`)
  if ((pinnedType === 'resource' || pinnedType === 'next') && !pinnedLinks.length)
    warnings.push(`pinnedComment is a ${pinnedType} comment with no link`)
  if (SHORT && pinnedLinks.length)
    warnings.push(
      "a Short's pinnedComment has a link, which YouTube doesn't make clickable on Shorts: ask a question instead"
    )
  const opener = pinned.replace(/^[¿¡\s]+/, '')
  if (
    /^(thoughts|what do you think|any questions|let me know|qué (os|te) parece|déjame (tu|un) comentario)\b/i.test(
      opener
    )
  )
    warnings.push(
      'pinnedComment is generic: ask something only this video can ask (name its idea, number or tool)'
    )
  if (/\b(subscribe|suscr[ií]bete|suscribirte)\b/i.test(pinned))
    warnings.push('pinnedComment asks to subscribe: the video already does; give it one other ask')
  if (/^((thanks|thank you) for watching|gracias por ver)/i.test(opener))
    warnings.push(
      'pinnedComment opens with a thank-you: lead with the question or what the link gives'
    )
}

console.log(`title       ${title}`)
console.log(`click-bait  ${clickbait}`)
console.log(`description ${Buffer.byteLength(desc)} bytes · ${chapters.length} chapters`)
console.log(`tags        ${tags.length} (${tagChars} characters)`)
if (SHORT) console.log(`cover       ${d.cover || '—'}`)
else console.log(`thumbnails  ${d.thumbnails.join(', ') || '—'}`)
if (SHORT) console.log(`long video  ${d.longVideo || '—'}`)
else console.log(`playlist    ${plOk ? `${pl.title ? `${pl.title} · ` : ''}${pl.id}` : '—'}`)
if (SHORT)
  for (const key of ['instagram', 'tiktok'])
    console.log(
      `${key.padEnd(11)} ${social[key] ? `${social[key].chars} characters · ${social[key].hashtags} hashtags · AI label: ${social[key].aiLabel ?? '—'}` : '—'}`
    )
console.log(
  `language    ${d.language} → YouTube: video language ${ytLang.video || '—'} · title and description ${ytLang.text || '—'}`
)
console.log(`subtitles   ${d.captions || '—'} (${d.language})`)
console.log(
  `pinned      ${pinned ? `${pinnedType || 'untyped'} · ${len(pinned)} characters · ${pinnedLinks.length} link${pinnedLinks.length === 1 ? '' : 's'}` : '—'}`
)
console.log(
  `category ${d.categoryId} · made for kids: ${d.madeForKids} · altered/synthetic content: ${d.containsSyntheticMedia}`
)
warnings.forEach((w) => console.warn('warning: ' + w))
if (problems.length) {
  problems.forEach((p) => console.error('PROBLEM: ' + p))
  process.exit(2)
}
console.log(`\nyoutube.json passes YouTube's limits${SHORT ? ' for a Short' : ''}.`)
