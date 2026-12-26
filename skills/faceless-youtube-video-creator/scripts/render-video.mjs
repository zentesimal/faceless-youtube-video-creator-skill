#!/usr/bin/env node
// Renders the voiceover + slides video from script.md, locally: Kokoro voice (tts.py), Playwright slides, ffmpeg.
//
//   node render-video.mjs <$W> [--slides] [--preview s012,s020] [--voice af_heart] [--speed 0.92] [--pace 1-6]
//                             [--anim auto|off] [--gap 0.1] [--section-gap 0.3] [--max-pause 0.2] [--beat 0.6]
//                             [--expressive 1] [--vertical] [--first [30]] [--out <file.mp4>]
//
//   --slides   only render the slide PNGs + $W/video/sheet.png (no voice, no MP4): fast layout check
//   --preview  like --slides, plus a short MP4 of each named slide as it will move ($W/video/preview-<id>.mp4)
//   --anim     animations: "auto" animates every slide where it suits (entrances, count-ups, drawn doodles,
//              acting characters); "off" = still slides. Default: style.json "animate", else off
//   --camera   with animations: a camera move with parallax on scene and illustration slides (auto, drift, push,
//              pull, pan-left, pan-right, rise, sink, off). Default: style.json "camera", else off; a cue's own wins
//   default    voice for every slide (cached; only changed lines are re-spoken), then
//              $W/out/video.mp4 (1920×1080, 30 fps, H.264 + AAC), $W/out/video.srt, $W/out/chapters.txt (real times),
//              $W/out/timeline.json (every slide's id, section, start, length and voice takes)
//   --first    a preview of the opening: only the slides that start in the first N seconds (default 30), voiced
//              and filmed as in the full render, to $W/out/first-<N>s.mp4 (+ .srt, -timeline.json; no chapters).
//              Its voice takes and clips are cached, so the full render afterwards re-buys nothing for them
//   --vertical a Short (also style.json "format": "short"): 1080×1920, sections [HOOK] [PAYOFF] [LOOP], no chapter
//              cards, label, logo or progress bar, captions burned in (style.json "captions": false = off), pace ≥ 4
//              unless --pace says otherwise. Writes $W/out/short.mp4 + short.srt (../references/shorts-playbook.md)
//
// Optional, each its own style.json setting, all off by default (overlays.mjs; spec: video-playbook.md):
//   "pace": 6           overload: ≤ 2.5 s a visual, hard cuts with a punch-in on every slide, and a slide that
//                       ends mid-sentence is voiced together with the next one (one take, cut by word timing)
//   `over` / `pin`      cue keys: stickers, chips, cards and meters that pop over the slide at a word, or stay
//                       on screen across slides (a pinned meter keeps its value and fills when it changes)
//   "captions"          "auto" (chunks in a Short, none in a long video) · "chunk" · "karaoke" · "pill" · "off"
//   "steps"             "off" · "auto" (a long video: a stepper pinned at the top, one chip per idea, ticked off)
//   "sidekick"          "off" · "on" (the look's mascot) · ghost · person · robot: a character in a corner that
//                       reacts (a cue's `react`, else its line's tone)
//   `grid` / `versus`   layouts: a wall of cards that pulls a few into focus; an A/B split (`focusAt` = the word)
//   "entrance"          how headlines come in (entrance.mjs): "rise" (default) · "auto" · "words" · "zoom-in" ·
//                       "zoom-out" · "focus"; a cue's own "entrance" wins
//   "sfx"               "off" · "light" (overlays, meters, `word` punches) · "on" (also a whoosh on every cut)
//   "music"             "off" or a music file the user supplies, looped and ducked under the voice
//
// Look, pace and voice come from $W/style.json (see style.mjs); flags override it. Pace 1–2 = hard cuts on still
// slides; 3–5 = slow push-ins and crossfades, shorter slides (profile below; spec: ../references/video-playbook.md).
// Slides come from `> SLIDE {json}` cues in $W/script.md: each cue starts a slide, and the spoken lines after it
// (until the next cue) are that slide's voiceover. `> TONE <name>` right before a spoken line sets how that line is
// delivered (suspense, surprise, …; tones.mjs): a held pause before it, its own speed and pauses, and for paid
// voices the acting itself. style.json "expressive" (or --expressive) scales it; 0 = one flat tone.
// Story teller (style.json "mode": "storyteller"; storyteller.mjs): every sentence is its own slide with its own
// generated illustration. The renderer checks one sentence per picture, crossfades between pictures at any pace,
// pushes into still pictures, and with animations on gives each picture its own camera move (camera "auto").
// Exit code 2 = a slide overflows or runs too long for the pace, a spoken line has no slide, or the script is malformed.
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ENTRANCE_MODES, assignEntrances, entranceMode } from './entrance.mjs'
import { keep, lock, partFor } from './guard.mjs'
import { CHILD_OUT, note, problem, progress, stage, warning, wrote } from './jsonl.mjs'
import {
  addSidekick,
  addSteps,
  captionPage,
  captionStyle,
  chunkEnds,
  cueProblems,
  findWord,
  musicFile,
  reactOf,
  resolvePins,
  sfxFile,
  sfxLead,
  sfxLen,
  sfxMode,
  sidekickOf,
  stepsMode,
  wordStates,
  wordTimes
} from './overlays.mjs'
import {
  barValues,
  captionList,
  captionSlices,
  drawSpec,
  layoutFrames,
  partFilter,
  partKey,
  splitFrames,
  stillList,
  subFrames,
  tailFrames,
  voiceTrack
} from './parts.mjs'
import { loadScreen } from './screens.mjs'
import { readScript } from './script-reader.mjs'
import { STORY_FADE, STORY_MAX, STORY_MOVES, isStoryteller, storyChecks } from './storyteller.mjs'
import {
  channel,
  dataUrl,
  families,
  fontsCss,
  genPath,
  launchBrowser,
  loadStyle,
  skill,
  themeWarnings
} from './style.mjs'
import { NARRATOR, TONE_NAMES, delivery } from './tones.mjs'
import { langFor, providerOf, speak } from './tts-setup.mjs'
import { DEFAULT_MODEL, defaultSpeed, readsTags, voiceWpm } from './voices.mjs'

const args = process.argv.slice(2)
const started = Date.now()
const stop = (m, code = 1, at) => {
  problem('render-video: ' + m, at)
  process.exit(code)
}
// a slide's place in an event (jsonl.mjs)
const where = (s) => ({ slide: s.id, line: s.line })
const flag = (name, d) => {
  const i = args.indexOf(name)
  return i < 0 ? d : (args[i + 1] ?? d)
}
const W = args[0] && resolve(args[0])
if (!W || !existsSync(join(W, 'script.md')))
  stop(
    'usage: render-video.mjs <video folder with script.md> [--slides] [--voice af_heart] [--speed 0.92] [--pace 1-5]'
  )
let style
try {
  style = loadStyle(W)
} catch (e) {
  stop(e.message)
}
const preview = new Set(
  flag('--preview', '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
)
const onlySlides = args.includes('--slides') || preview.size > 0
// a Short: 1080×1920 (slide.html › vertical), its own sections and checks
const VERT = args.includes('--vertical') || style.format === 'short'
const [VW, VH] = VERT ? [1080, 1920] : [1920, 1080]
// burned-in captions: chunks (2–4 words), karaoke or pill (word by word); a Short has chunks unless told otherwise
const CAPTIONS = captionStyle(style.captions, VERT)
const WORDCAPS = CAPTIONS === 'karaoke' || CAPTIONS === 'pill'
// the stepper (a long video's ideas, pinned at the top) and the sidekick (a character reacting in a corner)
const STEPS = !VERT && stepsMode(style.steps) === 'auto'
if (VERT && stepsMode(style.steps) === 'auto')
  console.warn(
    'note: "steps": "auto" builds the stepper from ideas; a Short pins its own (type "steps")'
  )
const SIDEKICK = sidekickOf(style.sidekick, style.mascot)
let stepsOn = false
// a long video with captions keeps its slide content above the captions band (slide.html › capband)
const CAPBAND = !VERT && !!CAPTIONS
// sound effects and a music bed under the voice (both off unless style.json asks)
const SFX = sfxMode(style.sfx)
const MUSIC = musicFile(style.music) && resolve(W, musicFile(style.music))
if (MUSIC && !existsSync(MUSIC)) stop(`style.json "music": file not found: ${MUSIC}`, 2)
const SFX_VOL = Number(style.sfxVolume ?? 0.5)
const MUSIC_VOL = Number(style.musicVolume ?? 0.15)
if (!(SFX_VOL >= 0 && SFX_VOL <= 2)) stop('style.json "sfxVolume" must be 0–2', 2)
if (!(MUSIC_VOL >= 0 && MUSIC_VOL <= 1)) stop('style.json "musicVolume" must be 0–1', 2)
const VOICE = flag('--voice', style.voice || 'af_heart')
// Kokoro reads at 0.92, cloud voices at 1.1 by default (voices.mjs), so both land near the same pace
const SPEED = Number(flag('--speed', String(style.speed ?? defaultSpeed(VOICE))))
const RATE_EST = voiceWpm(VOICE, SPEED)
// silence after each slide's voice, and extra at a section change: short, so the voiceover keeps going
const GAP = Number(flag('--gap', String(style.gap ?? 0.1)))
const SECTION_GAP = Number(flag('--section-gap', String(style.sectionGap ?? 0.3)))
const CHAPTER = 1.8 // seconds a chapter card shows, over the start of its idea's first line
// longest pause allowed inside one slide's voice (Kokoro leaves ~0.4 s between sentences)
const MAX_PAUSE = Number(flag('--max-pause', String(style.maxPause ?? 0.2)))
// a beat: the longer pause after a hook, a wow line or a conclusion, so the viewer takes it in before the next
// idea. 3× the pause inside a line by default. `> BEAT` after a spoken line asks for one, and the last line of
// every section but the outro gets one. style.json "beat": 0 (or --beat 0) turns them off.
const BEAT = Math.max(
  0,
  Number(flag('--beat', String(style.beat ?? Math.round(MAX_PAUSE * 300) / 100)))
)
// how much the `> TONE` cues change the delivery: 0 = off (one tone), 1 = default, 1.5 = more dramatic
const EXPRESSIVE = Math.max(0, Number(flag('--expressive', String(style.expressive ?? 1))))
const LANG = flag('--lang', langFor(VOICE, style.language))
// style.json "language" (asked before the script) and the voice must agree: an English voice can't read Spanish
if (style.language && !LANG.startsWith(style.language)) {
  console.error(
    `render-video: style.json says language "${style.language}" but ${VOICE} speaks ${LANG}; pick a ${style.language} voice (voice-samples.mjs --lang ${style.language})`
  )
  process.exit(2)
}
// a Short cuts quicker: pace 4 at least, unless --pace asks for less
const PACE = Math.min(
  6,
  Math.max(
    1,
    Math.round(
      Number(flag('--pace', String(VERT ? Math.max(4, style.pace ?? 4) : (style.pace ?? 2))))
    )
  )
)
// --first [seconds]: a preview of the video's opening (30 s by default), to check the voice, look, pace and
// animations before the full render. Only those slides are voiced and filmed, and both are cached, so the full
// render afterwards re-buys nothing for them.
const FIRST = args.includes('--first')
  ? (() => {
      const n = Number(flag('--first', ''))
      return Number.isFinite(n) && n > 0 ? n : 30
    })()
  : 0
const outFile = resolve(
  flag('--out', join(W, 'out', FIRST ? `first-${FIRST}s.mp4` : VERT ? 'short.mp4' : 'video.mp4'))
)
const outBase = outFile.replace(/\.mp4$/i, '')
const END_HOLD = 20 // seconds the end slide stays up, so YouTube's end-screen elements have room

// max = longest a slide should stay up; fade = crossfade into the next slide (0 = cut);
// push = which layouts get a slow push-in; zoom = how far it pushes over the slide
const PACES = {
  1: { max: 20, fade: 0, push: [], zoom: 0 },
  2: { max: 15, fade: 0, push: [], zoom: 0 },
  3: {
    max: 10,
    fade: 0.25,
    push: ['statement', 'chapter', 'quote', 'word', 'point', 'number'],
    zoom: 0.03
  },
  4: { max: 7, fade: 0.2, push: 'all', zoom: 0.04 },
  5: { max: 5, fade: 0.15, push: 'all', zoom: 0.05, punch: ['word'] },
  // overload: a new visual every 1.5–2.5 s, hard cuts, every slide punches in
  6: { max: 2.5, fade: 0, push: 'all', zoom: 0.06, punch: 'all' }
}
const punchy = (s) => !!P.punch && (P.punch === 'all' || P.punch.includes(s.layout))
// story teller: the cut is the sentence, so a picture holds for its sentence (≤ STORY_MAX s at any pace), and
// pictures dissolve into each other and push in slowly even at pace 1–2
const STORY = isStoryteller(style)
const P = { ...PACES[PACE] }
if (STORY) {
  P.max = STORY_MAX
  P.fade = Math.max(P.fade, STORY_FADE)
  if (P.push !== 'all') P.push = [...P.push, 'illustration']
  P.zoom = Math.max(P.zoom, 0.04)
}
// a slide far over its max stops the render from pace 3, and always in story-teller mode
const HARD = PACE >= 3 || STORY
const FPS = 30
// animations: "auto" = entrances etc. on every layout that suits them (window.anim in slide.html)
const ANIM = /^(auto|on|true)$/.test(String(flag('--anim', String(style.animate ?? 'off'))))
const STILL = ['subscribe', 'end']
const animated = (s) => ANIM && s.animate !== false && !STILL.includes(s.layout)
// camera: one slow move with parallax over the whole slide on scene and illustration slides (slide.html ›
// camera). A cue's "camera" wins; else style.json "camera" ("auto" = a drift on illustrations and layered
// scenes; a move name applies it to every scene and illustration); else none. Only with animations on.
// Story teller: camera "auto" by default, and "auto" gives each picture the next move in STORY_MOVES.
const CAMERA = flag('--camera', style.camera ?? (STORY ? 'auto' : 'off'))
const cameraFor = (s) => {
  if (!animated(s)) return undefined
  let c = s.camera ?? (['scene', 'illustration', 'flow'].includes(s.layout) ? CAMERA : 'off')
  if (STORY && c === 'auto' && s.layout === 'illustration' && s._shot != null)
    c = STORY_MOVES[s._shot % STORY_MOVES.length]
  return c === 'off' || c === 'none' || c === false ? undefined : c
}

const vdir = join(W, 'video')
mkdirSync(join(vdir, 'slides'), { recursive: true })
const busy = lock(vdir)
if (busy) stop(busy)
for (const w of style.story ? themeWarnings(style) : []) console.warn('warning: style.json ' + w)

// ---------- script.md into slides ----------
stage('script')
const problems = []
const script = readScript(readFileSync(join(W, 'script.md'), 'utf8'))
const sections = script.sections.map(({ tag, n, title }) => ({ tag, n, title }))
for (const l of script.lines) {
  const at = `line ${l.line}: `
  if (l.kind === 'slide' && !script.slides[l.slide].spec)
    problems.push(`${at}SLIDE cue is not valid JSON (${script.slides[l.slide].error})`)
  if (l.kind === 'beat' && !l.spoken) problems.push(`${at}BEAT must come right after a spoken line`)
  if (l.kind === 'tone' && !l.tone)
    problems.push(
      `${at}unknown TONE (${l.text.replace(/^TONE\s*:?\s*/i, '') || 'none given'}); use one of ${TONE_NAMES.join(', ')}`
    )
  else if (l.kind === 'tone' && !l.spoken && !l.replaced)
    problems.push(`${at}TONE must come right before a spoken line`)
  if (l.kind === 'say' && l.slide === null)
    problems.push(`${at}spoken text in [${sections[l.section].tag}] before any SLIDE cue`)
}
const cues = script.slides
  .filter((s) => s.spec)
  .map((s) => ({
    ...s.spec,
    say: s.say.map((l) => l.text),
    sec: sections[s.section],
    line: s.line,
    beats: s.beats,
    tones: Object.fromEntries(s.say.flatMap((l, i) => (l.tone ? [[i, l.tone]] : [])))
  }))
if (!cues.length) problems.push('no `> SLIDE {…}` cues in script.md')
// overlays, pins, sound and meter slides (overlays.mjs)
for (const c of cues) for (const m of cueProblems(c)) problems.push(`line ${c.line}: ${m}`)
if (VERT) {
  // a Short: [HOOK] [PAYOFF] [LOOP]; no chapters, subscribe click or end screen (Shorts have none of them)
  for (const sc of sections)
    if (!['HOOK', 'PAYOFF', 'LOOP'].includes(sc.tag))
      problems.push(`[${sc.tag}]: a Short has only [HOOK], [PAYOFF] and [LOOP] sections`)
  for (const c of cues) {
    if (['chapter', 'subscribe', 'end'].includes(c.layout))
      problems.push(`line ${c.line}: no "${c.layout}" slide in a Short`)
    else if (['table', 'doc', 'fields', 'flow'].includes(c.layout))
      console.warn(
        `warning: line ${c.line}: a "${c.layout}" slide is hard to read on a phone; prefer number, point, chat or a scene`
      )
  }
}

// `points` (or a `flow`'s nodes) with reveal: one slide per point, spoken line i with point i
const slides = []
for (const c of cues) {
  if (!['points', 'flow'].includes(c.layout) || !c.reveal) {
    slides.push(c)
    continue
  }
  const flow = c.layout === 'flow'
  const pts = (flow ? c.nodes : c.points) || []
  if (c.say.length !== pts.length) {
    problems.push(
      `line ${c.line}: reveal needs one spoken line per ${flow ? 'node' : 'point'} (${pts.length} ${flow ? 'nodes' : 'points'}, ${c.say.length} lines); put each one's voiceover on its own line`
    )
    continue
  }
  // a flow grows one box at a time (the newest highlighted); "one" only applies to points
  if (flow) {
    pts.forEach((p, i) =>
      slides.push({
        ...c,
        sec: c.sec,
        line: c.line,
        say: [c.say[i]],
        beats: c.beats?.includes(i) ? [0] : [],
        tones: c.tones?.[i] ? { 0: c.tones[i] } : undefined,
        reveal: undefined,
        visible: i + 1,
        current: i
      })
    )
    continue
  }
  pts.forEach((p, i) => {
    const base = {
      sec: c.sec,
      line: c.line,
      say: [c.say[i]],
      highlight: c.highlight,
      beats: c.beats?.includes(i) ? [0] : [],
      tones: c.tones?.[i] ? { 0: c.tones[i] } : undefined
    }
    if (c.reveal === 'one')
      slides.push({
        ...base,
        layout: 'point',
        n: i + 1,
        of: pts.length,
        text: p.replace(/\*\*/g, ''),
        title: c.title
      })
    else slides.push({ ...c, ...base, reveal: undefined, visible: i + 1, current: i, done: i })
  })
}
// story teller: one sentence per picture (storyteller.mjs)
if (STORY) {
  const sc = storyChecks(slides)
  problems.push(...sc.problems)
  for (const w of sc.warnings) console.warn('warning: ' + w)
  let shot = 0
  for (const s of slides) if (s.layout === 'illustration') s._shot = shot++
}
if (problems.length) {
  problems.forEach((p) => console.error('PROBLEM: ' + p))
  process.exit(2)
}

// chapter cards before each idea (silent), labels for the chrome
const ideas = sections.filter((s) => s.tag === 'IDEA')
// labels for the chrome, in the video's language
const T = {
  en: {
    intro: 'Intro',
    half: 'Halfway',
    summary: 'Summary',
    chapter: 'Chapter',
    idea: 'Idea',
    of: 'of',
    subscribe: 'Subscribe',
    subscribed: 'Subscribed'
  },
  es: {
    intro: 'Introducción',
    half: 'A mitad',
    summary: 'Resumen',
    chapter: 'Capítulo',
    idea: 'Idea',
    of: 'de',
    subscribe: 'Suscribirme',
    subscribed: 'Suscrito'
  }
}[style.language === 'es' ? 'es' : 'en']
const label = (s) =>
  VERT
    ? ''
    : ({
        HOOK: '',
        INTRO: T.intro,
        'MID HOOK': T.half,
        SUMMARY: T.summary,
        OUTRO: ''
      }[s.tag] ??
      (s.tag === 'IDEA'
        ? stepsOn
          ? ''
          : style.story
            ? s.title
            : `${T.idea} ${s.n} ${T.of} ${ideas.length} · ${s.title}`
        : s.tag))
const all = []
let lastSec = null
for (const s of slides) {
  if (!VERT && s.sec !== lastSec && s.sec.tag === 'IDEA')
    all.push({
      layout: 'chapter',
      eyebrow: style.story
        ? `${T.chapter} ${s.sec.n}`
        : `${T.idea} ${s.sec.n} ${T.of} ${ideas.length}`,
      text: s.sec.title,
      say: [],
      hold: 2.2,
      sec: s.sec,
      auto: true
    })
  all.push(s)
  lastSec = s.sec
}
all.forEach((s, i) => (s.id = 's' + String(i + 1).padStart(3, '0')))
{
  const bars = barValues(all, { off: VERT || !style.brand })
  all.forEach((s, i) => (s._bar = bars[i]))
}
// the Subscribe pill and the "n of N" counter speak the video's language unless the cue sets them
all.forEach((s) => {
  if (s.layout === 'subscribe') {
    s.button ??= T.subscribe
    s.done ??= T.subscribed
  }
  if (s.layout === 'point') s.ofWord ??= T.of
})
// beats: every section but the outro ends on one (its conclusion, the hook's promise, the mid hook's tease)
for (const sc of sections) {
  const last = all.findLast((s) => s.sec === sc && s.say.length)
  if (last && sc.tag !== 'OUTRO' && sc.tag !== 'LOOP')
    last.beats = [...(last.beats || []), last.say.length - 1]
}
// a slide's voice is spoken in takes: a beat or a change of tone inside it splits it, and each take is spoken
// on its own (in its tone). `gap` = the silence before a take: the beat, or the tone's held breath before it
// (on a slide's first take, only what the pause after the previous slide doesn't already give).
// A beat on a slide's last line lengthens the pause after the slide instead.
const toneOf = (s, i) => (EXPRESSIVE > 0 ? s.tones?.[i] || null : null)
all.forEach((s, si) => {
  const beats = BEAT > 0 ? s.beats || [] : []
  const parts = []
  let cur = null
  s.say.forEach((l, i) => {
    const tn = toneOf(s, i)
    if (!cur || beats.includes(i - 1) || tn !== cur.tone) {
      cur = { lines: [], tone: tn, beat: i > 0 && beats.includes(i - 1) }
      parts.push(cur)
    }
    cur.lines.push(l)
  })
  s.beatEnd = s.say.length > 0 && beats.includes(s.say.length - 1)
  const prev = all[si - 1]
  const prevPad = !prev?.say.length
    ? GAP
    : prev.beatEnd
      ? BEAT
      : GAP + (prev.sec !== s.sec ? SECTION_GAP : 0)
  s.takes = parts.map((p, k) => {
    const d = p.tone ? delivery(p.tone, { scale: EXPRESSIVE, maxPause: MAX_PAUSE }) : null
    const before = d?.before || 0
    // the video never opens on silence: the first slide's first take starts at once
    const gap =
      k === 0 ? (si === 0 ? 0 : Math.max(0, before - prevPad)) : Math.max(p.beat ? BEAT : 0, before)
    return {
      id: parts.length === 1 ? s.id : `${s.id}-${k + 1}`,
      text: p.lines.join(' '),
      tone: p.tone,
      gap: Math.round(gap * 1000) / 1000
    }
  })
})
// pace 6: a slide whose voiceover stops mid-sentence is voiced together with the next slide, as one take, so the
// sentence keeps its natural flow while the picture cuts under it. The take belongs to the first slide; each
// slide of the run gets its share of it by word timing (overlays.mjs › wordTimes). Only within a section, with
// the same tone, and never across a beat. Slides glued on have no takes of their own (`_glued` = the take).
const GLUE = PACE === 6 && !STORY
const endsSentence = (l) => /[.!?…]["'»”)\]]*$/.test(l.replace(/\*\*/g, '').trim())
if (GLUE)
  all.forEach((s, i) => {
    const n = all[i + 1]
    const take = s.takes.at(-1) ?? s._glued
    if (
      !take ||
      !n ||
      n.auto ||
      n.sec !== s.sec ||
      !s.say.length ||
      s.beatEnd ||
      endsSentence(s.say.at(-1)) ||
      n.takes.length !== 1 ||
      n.takes[0].gap > 0 ||
      n.takes[0].tone !== take.tone
    )
      return
    if (!take.parts) take.parts = [{ s: s._glued ? s._glued.parts[0].s : s, text: take.text }]
    take.parts.push({ s: n, text: n.takes[0].text })
    take.text += ' ' + n.takes[0].text
    n.takes = []
    n._glued = take
    s.glueNext = true
  })
// product screens (screen, mock): a cue without its own `shot` / `src` / `page` continues the previous one's
// (same frame, title, states). Consecutive cues on the same screen carry their moves in `_history`, so the
// camera, state, spotlight and cursor start where the previous cue left them (assets/screens.js).
const SCREEN = ['screen', 'mock']
const INHERIT = [
  'shot',
  'src',
  'boxes',
  'page',
  'states',
  'app',
  'frame',
  'treat',
  'url',
  'source',
  'own',
  'focus',
  'title',
  'windowTitle'
]
const screenKey = (s) =>
  s.layout === 'screen'
    ? JSON.stringify(s.shot ?? s.src ?? null)
    : JSON.stringify([s.page, s.states])
all.forEach((s, i) => {
  if (!SCREEN.includes(s.layout)) return
  const p = all[i - 1]
  const own = s.layout === 'screen' ? (s.shot ?? s.src) : s.page
  if (own == null) {
    if (!p || p.layout !== s.layout)
      stop(
        `script line ${s.line}: this ${s.layout} cue has no ${s.layout === 'screen' ? '`shot` or `src`' : '`page`'} and doesn't follow another ${s.layout} cue to continue`,
        2,
        where(s)
      )
    for (const k of INHERIT) if (s[k] === undefined && p[k] !== undefined) s[k] = p[k]
  }
  // (a chapter card between two ideas already breaks the run; a Short's sections don't)
  if (p && p.layout === s.layout && screenKey(p) === screenKey(s))
    s._history = [...(p._history || []), { state: p.state, move: p.move }]
})
// a slide that continues the previous one (same layout and title/text, e.g. a list stepping `current`) only
// animates what changed
all.forEach((s, i) => {
  const p = all[i - 1]
  if (SCREEN.includes(s.layout)) {
    if (s._history?.length) s._cont = true
    return
  }
  if (
    p &&
    !s.auto &&
    p.layout === s.layout &&
    p.sec === s.sec &&
    (s.title ?? s.text) === (p.title ?? p.text)
  )
    s._cont = true
})
// text entrances (entrance.mjs): style.json "entrance" (or --entrance), a cue's own "entrance" wins; only with
// animations on. "auto" hands each statement the next entrance in turn, so it's settled before --first cuts.
const ENTRANCE = entranceMode(flag('--entrance', style.entrance))
if (!ENTRANCE)
  stop(`entrance must be ${ENTRANCE_MODES.join(', ')}, got ${flag('--entrance', style.entrance)}`)
assignEntrances(all, ENTRANCE)
// pins: what stays on screen across slides (overlays.mjs › resolvePins); chapter cards, subscribe and end show none
const noPins = (s) => ['chapter', 'subscribe', 'end'].includes(s.layout)
// the stepper replaces the "Idea n of N" label it would collide with
if (STEPS) {
  const r = addSteps(all)
  if (r.skip) console.warn('warning: ' + r.skip)
  else stepsOn = true
}
if (SIDEKICK) addSidekick(all, SIDEKICK, noPins)
const pinRes = resolvePins(all, noPins)
if (pinRes.problems.length) {
  for (const { i, msg } of pinRes.problems)
    problem(`PROBLEM: line ${all[i].line ?? '?'}: ${msg}`, where(all[i]))
  process.exit(2)
}
all.forEach((s, i) => (s._pinList = pinRes.pins[i]))
// an `at` word must be in the slide's own voiceover
{
  const bad = []
  for (const s of all) {
    const ws = wordTimes(s.say.join(' '), 1)
    const check = (at, what) => {
      if (typeof at === 'string' && findWord(ws, at) < 0)
        bad.push([
          `line ${s.line}: ${what} at "${at}": not a word of this slide's voiceover (use one of its words, or seconds)`,
          where(s)
        ])
    }
    ;[].concat(s.over ?? []).forEach((o, j) => check(o?.at, `over[${j}]`))
    ;[].concat(s.pin ?? []).forEach((p, j) => check(p?.at, `pin[${j}]`))
    check(s.focusAt, 'focusAt')
    check(reactOf(s)?.at, 'react')
  }
  if (bad.length) {
    bad.forEach(([m, at]) => problem('PROBLEM: ' + m, at))
    process.exit(2)
  }
}
// --first: keep the slides that start before FIRST seconds (estimated at the voice's rate), cut at a slide
// boundary so no line is chopped. A chapter card adds no time: its idea's voice starts under it.
if (FIRST) {
  const count = (x) => x.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
  const takeSecs = (k) =>
    k.gap +
    ((count(k.text) / RATE_EST) * 60) /
      ((k.tone && delivery(k.tone, { scale: EXPRESSIVE, maxPause: MAX_PAUSE })?.speedFactor) || 1)
  let at = 0
  let keep = 0
  for (const s of all) {
    if (at >= FIRST && keep > 0) break
    keep++
    at += s.auto
      ? 0
      : s.say.length
        ? s.takes.reduce((a, k) => a + takeSecs(k), 0) + GAP
        : (s.hold ?? 2)
  }
  // never cut inside a glued run (its first slide's take holds the whole sentence)
  while (keep < all.length && all[keep]._glued) keep++
  // never end on a chapter card: it would show over silence
  while (keep > 1 && all[keep - 1].auto) keep--
  console.log(
    `preview: the first ${keep} of ${all.length} slides (≈ ${Math.round(at)} s estimated; full render: render-video.mjs ${args[0]})`
  )
  all.splice(keep)
}
// (overlays and pin changes are only known after the timeline: they set `moving` again below)
let moving = P.fade > 0 || P.push.length > 0 || all.some(animated)

// ---------- browser ----------
const fam = families(style)
const ytIcon = join(skill, 'assets/youtube/youtube-icon.svg')
const html = readFileSync(join(skill, 'assets/slide.html'), 'utf8')
  .replace('/*FONTS*/', () => fontsCss(style))
  .replace('/*DOODLES*/', () => readFileSync(join(skill, 'assets/doodles.js'), 'utf8'))
  .replace('/*SCENES*/', () => readFileSync(join(skill, 'assets/scenes.js'), 'utf8'))
  .replace('/*SCREENS*/', () => readFileSync(join(skill, 'assets/screens.js'), 'utf8'))
  .replace('__LOGO__', () => (style.brand && style.logo ? dataUrl(style.logo) : ''))
  .replace('__YTICON__', () => (existsSync(ytIcon) ? dataUrl(ytIcon) : ''))
const pagePath = join(vdir, '.slide.html')
writeFileSync(pagePath, html)
const ch = channel(style)
// what the page draws around every slide: the same for the whole video (window.show's chrome, minus the label and
// the progress); also part of a filmed clip's cache key
const CHROME = {
  brand: style.brand,
  name: ch.name,
  mascot: style.mascot,
  theme: style.theme,
  fonts: fam,
  channel: ch,
  lang: style.language === 'es' ? 'es' : 'en',
  treat: style.screenTreat
}

let browser
try {
  browser = await launchBrowser(undefined, undefined, W)
} catch (e) {
  stop(e.message)
}

// ---------- voice ----------
const words = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
const durations = {}
// tones: the timing for every voice; the acting for the paid ones (OpenAI follows instructions per line,
// ElevenLabs gets expressive settings and, on eleven_v3 / eleven_v4 (the default), an audio tag)
const PROVIDER = providerOf(VOICE)
// OpenAI voices: style.json voiceModel, else the config's models.speech (providers.mjs --check tests that one)
const MODEL =
  style.voiceModel ||
  (PROVIDER === 'openai'
    ? style.config.models?.speech || ''
    : style.config.models?.[PROVIDER] || DEFAULT_MODEL[PROVIDER] || '')
const BASE_INSTRUCTIONS =
  style.voiceInstructions ||
  (PROVIDER === 'openai' && EXPRESSIVE > 0 ? NARRATOR[style.language === 'es' ? 'es' : 'en'] : '')
const toneCount = {}
for (const k of all.flatMap((s) => s.takes))
  if (k.tone) toneCount[k.tone] = (toneCount[k.tone] || 0) + 1
const toneLine = Object.entries(toneCount)
  .map(([t, n]) => `${t} ${n}`)
  .join(', ')
if (EXPRESSIVE > 0 && !toneLine)
  console.warn(
    'warning: no `> TONE` cues: the whole voiceover is read in one tone (script playbook › Emotion and delivery)'
  )
if (!onlySlides) {
  const lines = all.flatMap((s) =>
    s.takes.map((k) => {
      const d = k.tone ? delivery(k.tone, { scale: EXPRESSIVE, maxPause: MAX_PAUSE }) : null
      // karaoke captions read `**emphasis**` from the script: the voice gets the words without the marks
      const text = WORDCAPS ? k.text.replace(/\*\*/g, '') : k.text
      if (!d) return { id: k.id, text }
      const line = {
        id: k.id,
        text,
        speed: Math.round(SPEED * d.speedFactor * 1000) / 1000,
        maxPause: Math.round(d.maxPause * 1000) / 1000
      }
      if (PROVIDER === 'openai')
        line.instructions = [BASE_INSTRUCTIONS, d.instructions].filter(Boolean).join(' ')
      if (PROVIDER === 'elevenlabs') {
        line.settings = d.settings
        if (readsTags(MODEL)) line.text = `${d.tag} ${text}`
      }
      return line
    })
  )
  console.log(
    `voice: ${VOICE} at speed ${SPEED}, ${lines.length} lines, ${lines.reduce((a, l) => a + words(l.text), 0)} words` +
      (toneLine
        ? `; tones: ${toneLine}${EXPRESSIVE !== 1 ? ` (expressive ${EXPRESSIVE})` : ''}`
        : '')
  )
  Object.assign(
    durations,
    speak(lines, join(vdir, 'voice'), {
      voice: VOICE,
      speed: SPEED,
      lang: LANG,
      maxPause: MAX_PAUSE,
      model: MODEL,
      instructions: BASE_INSTRUCTIONS
    })
  )
  // the voice's real rate, to keep voices.mjs (and every estimate) honest
  const spokenSecs = Object.values(durations).reduce((a, x) => a + x, 0)
  const spokenWords = lines.reduce((a, l) => a + words(l.text), 0)
  if (spokenSecs > 0) {
    const real = Math.round(spokenWords / (spokenSecs / 60))
    console.log(`voice: ${real} wpm as spoken (voices.mjs estimates ${RATE_EST})`)
    if (Math.abs(real - RATE_EST) / RATE_EST > 0.1)
      console.warn(
        `warning: ${VOICE} reads ${Math.round((100 * (real - RATE_EST)) / RATE_EST)}% off the estimate: update RATES in scripts/voices.mjs so the checker times scripts right`
      )
  }
} else if (toneLine) console.log(`tones: ${toneLine}`)

// ---------- timeline ----------
// The voice never waits for the pictures: between slides there is only GAP (a breath) and SECTION_GAP at a
// section change, and a chapter card is shown over the opening of its idea's first line instead of in silence.
// s.start/s.dur = when the slide is on screen; s.astart = when its voice starts (earlier than s.start only
// for the slide right after a chapter card).
// before the voice exists, estimate each take at the chosen voice's rate (voices.mjs)
const RATE = RATE_EST
// (a toned take at its own speed: suspense and serious lines are read slower)
const toneSpeed = (k) =>
  (k.tone && delivery(k.tone, { scale: EXPRESSIVE, maxPause: MAX_PAUSE })?.speedFactor) || 1
const takeLen = (k) =>
  onlySlides ? ((words(k.text) / RATE) * 60) / toneSpeed(k) : durations[k.id] || 0
// a glued take (pace 6) is shared out between its slides by word timing
const partLen = (k, s) => {
  const ws = wordTimes(k.text, 1)
  let n = 0
  for (const p of k.parts) {
    const c = wordTimes(p.text, 1).length
    if (p.s === s) {
      const a = ws[n]?.at ?? 0
      const b = n + c < ws.length ? ws[n + c].at : 1
      return (b - a) * takeLen(k)
    }
    n += c
  }
  return 0
}
const voiceLen = (s) =>
  s.takes.reduce((a, k) => a + k.gap + (k.parts ? partLen(k, s) : takeLen(k)), 0) +
  (s._glued ? partLen(s._glued, s) : 0)
const laid = layoutFrames(all, {
  fps: FPS,
  voiceLen,
  gap: GAP,
  sectionGap: SECTION_GAP,
  beat: BEAT,
  chapter: CHAPTER,
  endHold: END_HOLD
})
all.forEach((s, i) => {
  Object.assign(s, laid.slides[i])
  s.audio = voiceLen(s)
  s.start = s.f0 / FPS
  s.dur = s.nf / FPS
  s.astart = s.af0 / FPS
})
const totalFrames = laid.frames
const total = totalFrames / FPS

// ---------- words and overlay timing (overlays.mjs) ----------
// when each word is spoken (estimated within its take), on the slide it's shown under
for (const s of all) s._words = []
for (const s of all) {
  let c = 0
  for (const k of s.takes) {
    c += k.gap
    const ws = wordTimes(k.text, takeLen(k), c).map((w) => ({ ...w, fa: s.af0 }))
    if (!k.parts) s._words.push(...ws)
    else {
      let n = 0
      for (const p of k.parts) {
        const cnt = wordTimes(p.text, 1).length
        p.s._words.push(...ws.slice(n, n + cnt))
        n += cnt
      }
    }
    c += takeLen(k)
  }
}
// an overlay's or a pin change's `at`: a word of the slide's voiceover (when it's spoken; checked before the
// voice) or seconds after the slide starts; kept inside the slide
const atFor = (s, at) => {
  if (at == null) return 0
  let sec = at
  if (typeof at === 'string') {
    const i = findWord(s._words, at)
    sec = i < 0 ? 0 : (s._words[i].fa - s.f0) / FPS + s._words[i].at
  }
  return Math.round(Math.max(0, Math.min(sec, s.dur - 0.3)) * 1000) / 1000
}
for (const s of all) {
  s._over = [].concat(s.over ?? []).map((o) => ({ ...o, _at: atFor(s, o.at) }))
  s._pins = (s._pinList || []).map((p) => ({ ...p, _at: p._changed ? atFor(s, p.at) : 0 }))
  // grid / versus: when the focus pull (or the winner) lands
  if (s.focusAt != null) s._focusAt = atFor(s, s.focusAt)
}
// a slide with something popping in or a pin changing is filmed, even with animations off
const overMoves = (s) => s._over.length > 0 || s._pins.some((p) => p._changed)
const filmed = (s) => animated(s) || overMoves(s)
if (all.some(overMoves)) moving = true
const fmt = (sec) => {
  sec = Math.round(sec)
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')
}

// with the real voice every slide's length is known now: stop before filming the clips (minutes of work) when
// a slide is far too long for the pace. The voice is cached, so the re-run after the fix buys nothing again.
if (!onlySlides) {
  const far = all.filter(
    (s) => s.say.length && !['end', 'subscribe'].includes(s.layout) && HARD && s.dur > P.max * 1.3
  )
  if (far.length) {
    for (const s of far)
      problem(
        `PROBLEM [${s.id}, script line ${s.line}, ${s.layout}] ${s.dur.toFixed(1)}s on screen with the real voice; ${STORY ? 'story teller' : `pace ${PACE}`} wants ≤ ${P.max}s: ${STORY ? 'split the sentence in two, each with its own picture' : 'add a SLIDE cue between its lines (no new words, nothing re-bought) or split a sentence'}`,
        where(s)
      )
    await browser.close()
    note(
      'render-video: fix the slides above and re-run: stopped before filming the clips; the voice is already cached.'
    )
    process.exit(2)
  }
}

// frames: what is actually on screen. A subscribe slide is clicked over 3 frames (resting, cursor, subscribed),
// timed against its voice; every other slide is one frame.
const frames = []
for (const s of all) {
  const split = s.layout === 'subscribe' ? subFrames(s.nf) : [s.nf]
  let f0 = s.f0
  split.forEach((nf, k) => {
    const f = split.length > 1 ? k : null
    frames.push({
      s,
      f,
      k,
      png: join(vdir, 'slides', s.id + (f == null ? '' : `-${k + 1}`) + '.png'),
      f0,
      nf,
      start: f0 / FPS,
      dur: nf / FPS
    })
    f0 += nf
  })
}

// ---------- clip plan (pace 3–5, or any animated slide) ----------
// Every frame becomes a clip (push-in where the pace wants it; animated slides are filmed frame by frame),
// then clips are joined with crossfades. A clip runs `fade` seconds longer than its slot so the crossfade
// overlaps the next slot, which keeps every slide starting exactly at its timeline time.
const clipsDir = join(vdir, 'clips')
const pushes = (s) =>
  !['end', 'subscribe', 'screen', 'mock'].includes(s.layout) &&
  (P.push === 'all' || P.push.includes(s.layout))
// transition out of frame i into frame i+1: cut inside a subscribe click, into/out of punchy word slides at pace 5
const fadeOut = (i) => {
  const a = frames[i]
  const b = frames[i + 1]
  if (!b || P.fade === 0) return 0
  if (a.s === b.s) return 0
  if (punchy(a.s) || punchy(b.s)) return 0
  return tailFrames(P.fade, FPS)
}
// `filmed` = the slide's own camera moves it for the whole slot (slide.html), so no push-in on top. A slide that
// draws pins has no push-in either: a pin stays steady across the cuts instead of zooming with each slide.
const plan = (i, filmed = false) => {
  const fr = frames[i]
  const T = fadeOut(i)
  const n = Math.max(1, fr.nf + T)
  const punch = punchy(fr.s)
  const z =
    !filmed && pushes(fr.s) && !fr.s._pins?.length
      ? punch
        ? `1+${P.zoom * 1.6}*min(on/12\\,1)+${P.zoom * 0.4}*on/${n}`
        : `1+${P.zoom}*on/${n}`
      : '1'
  const vf =
    z === '1'
      ? `scale=${VW}:${VH},fps=${FPS},format=yuv420p,settb=AVTB`
      : `scale=${VW * 2}:${VH * 2},zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${VW}x${VH}:fps=${FPS},format=yuv420p,settb=AVTB`
  return { T, n, vf }
}
const ENC = ['-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-pix_fmt', 'yuv420p']
const stillFile = (fr, i) => {
  const { n, vf } = plan(i)
  const key = createHash('sha1')
    .update(readFileSync(fr.png))
    .update(`|${n}|${vf}`)
    .digest('hex')
    .slice(0, 16)
  return join(clipsDir, key + '.mp4')
}
const stillClip = (fr, i) => {
  const { n, vf } = plan(i)
  const file = stillFile(fr, i)
  if (!existsSync(file)) {
    const part = partFor(file)
    execFileSync('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-loop',
      '1',
      '-framerate',
      String(FPS),
      '-i',
      fr.png,
      '-frames:v',
      String(n),
      '-vf',
      vf,
      ...ENC,
      part
    ])
    keep(part, file)
  }
  return file
}

// Films the slide on the page: window.anim() builds its animations, then every frame of the intro (and one
// idle loop for scenes) is screenshotted and piped into ffmpeg, which holds the last frame (or repeats the loop)
// for the rest of the slot and applies the pace's push-in. Returns null when the slide has nothing to animate.
// A filmed clip is cached by everything that draws it: the page, the slide, its timing, and the look the page
// is shown with (CHROME: the theme and a look's or video's own CSS, fonts, channel, language), plus the label.
const animTemplate = createHash('sha1')
  .update(html)
  .update(readFileSync(join(skill, 'assets/scenes.js')))
  .update(readFileSync(join(skill, 'assets/screens.js')))
  .update(JSON.stringify(CHROME))
  .digest('hex')
async function animClip(fr, i, spec) {
  const { n, vf } = plan(i)
  // animations off: only the overlays and pins move (they pop in at their word)
  const overOnly = !animated(fr.s)
  const key = createHash('sha1')
    .update(
      [
        animTemplate,
        label(fr.s.sec),
        JSON.stringify(drawSpec(spec)),
        fr.s._bar ?? '',
        fr.nf,
        n,
        vf,
        VERT ? 'anim2v' : 'anim2',
        overOnly ? 'over' : '',
        CAPBAND ? 'cap' : ''
      ].join('|')
    )
    .digest('hex')
    .slice(0, 16)
  const file = join(clipsDir, 'a-' + key + '.mp4')
  const none = join(clipsDir, 'a-' + key + '.none')
  if (existsSync(file)) return file
  if (existsSync(none)) return null
  mkdirSync(clipsDir, { recursive: true })
  // dur = the clip's length: the camera and particles (if any) run over all of it
  const dur = n / FPS
  let info = await page.evaluate(
    ([S, fps, dur, overOnly]) => window.anim(S, { fps, dur, overOnly }),
    [spec, FPS, dur, overOnly]
  )
  if (!info.intro && !info.loop && !info.full) {
    writeFileSync(none, '')
    return null
  }
  // a short slide plays its entrance faster: it never takes more than 60 % of the time on screen (overlays
  // keep their word timing: `entrance` leaves them out)
  const room = fr.dur * 0.6
  const entrance = info.entrance ?? info.intro
  if (entrance > room)
    info = await page.evaluate(
      ([S, fps, speed, dur, overOnly]) => window.anim(S, { fps, speed, dur, overOnly }),
      [spec, FPS, entrance / room, dur, overOnly]
    )
  const intro = Math.round(info.intro * FPS)
  const L = info.loop && fr.dur > info.intro + 0.6 ? Math.round(info.loop * FPS) : 0
  // a moving camera or particles: film every frame of the slot (no held frame, no loop, no push-in on top)
  const count = info.full ? n : Math.min(n, L ? intro + L : intro + 1)
  const pre = info.full
    ? ''
    : L && count === intro + L
      ? `loop=loop=-1:size=${L}:start=${intro},`
      : 'tpad=stop_mode=clone:stop=-1,'
  const filter = info.full ? plan(i, true).vf : vf
  const part = partFor(file)
  const ffp = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      '-framerate',
      String(FPS),
      '-i',
      '-',
      '-vf',
      pre + filter,
      '-frames:v',
      String(n),
      ...ENC,
      part
    ],
    { stdio: ['pipe', CHILD_OUT, 'inherit'] }
  )
  const done = new Promise((ok, ko) =>
    ffp.on('close', (c) => (c === 0 ? ok() : ko(new Error('ffmpeg exited ' + c))))
  )
  for (let k = 0; k < count; k++) {
    await page.evaluate((t) => window.seek(t), k / FPS)
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 })
    if (!ffp.stdin.write(buf)) await new Promise((r) => ffp.stdin.once('drain', r))
  }
  ffp.stdin.end()
  await done
  keep(part, file)
  return file
}

// ---------- slides ----------
const page = await browser.newPage({
  viewport: { width: VW, height: VH },
  deviceScaleFactor: 1
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(pathToFileURL(pagePath).href)
if (VERT) await page.evaluate(() => document.documentElement.classList.add('vertical'))
if (CAPBAND) await page.evaluate(() => document.documentElement.classList.add('capband'))
// web fonts load on first use, so a heading sized while its font was still loading was fitted with the
// system fallback (narrower on Linux) and overflowed once the real font arrived: load every face up front
const loadFonts = (pg) =>
  pg.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => null))))
await loadFonts(page)
let failed = false
stage('slides', frames.length)
for (const fr of frames) {
  const s = fr.s
  const spec = {
    ...s,
    sec: undefined,
    say: undefined,
    beats: undefined,
    beatEnd: undefined,
    takes: undefined,
    tones: undefined,
    over: undefined,
    pin: undefined,
    unpin: undefined,
    _words: undefined,
    _pinList: undefined,
    _glued: undefined,
    glueNext: undefined,
    _over: fr.f == null && s._over.length ? s._over : undefined,
    _pins: s._pins.length
      ? fr.f == null
        ? s._pins
        : s._pins.map((p) => ({ ...p, _changed: false, _enter: false }))
      : undefined,
    _frame: fr.f ?? undefined,
    _camera: cameraFor(s)
  }
  if (s.layout === 'screen') {
    const r = loadScreen(W, s, style.language)
    if (r.error) {
      problem(`PROBLEM [${s.id}, line ${s.line}]: ${r.error}`, where(s))
      failed = true
    } else spec._scr = r.scr
  }
  if (s.layout === 'image' && s.src) {
    const p = resolve(W, s.src)
    if (!existsSync(p)) {
      problem(`PROBLEM [${s.id}, line ${s.line}]: image not found: ${s.src}`, where(s))
      failed = true
    } else spec._src = dataUrl(p)
  }
  // generated pictures (scripts/gen-images.mjs): an illustration (one picture, or `layers`: a backdrop and
  // cut-outs), or a scene's background. Returns a data URL, or null after reporting it missing.
  const picture = (src, prompt, kind) => {
    const p = src ? resolve(W, src) : prompt ? genPath(W, prompt, style, kind) : null
    if (p && existsSync(p)) return dataUrl(p)
    const msg = `[${s.id}, line ${s.line}]: ${src ? 'image not found: ' + src : 'picture not generated yet: run scripts/gen-images.mjs'}`
    if (onlySlides) warning('warning ' + msg + ' (placeholder for now)', where(s))
    else {
      problem('PROBLEM ' + msg, where(s))
      failed = true
    }
    return null
  }
  if (s.layout === 'illustration' && Array.isArray(s.layers) && s.layers.length) {
    const got = s.layers.map((l, j) => ({
      src: picture(l.src, l.prompt, j ? 'layer' : 'backdrop'),
      depth: l.depth ?? (s.layers.length > 1 ? j / (s.layers.length - 1) : 1),
      blur: l.blur,
      // where the cut-out's centre goes in the 1920×1080 frame, and its size (cut-outs come back centred)
      x: l.x,
      y: l.y,
      scale: l.scale
    }))
    if (got.every((l) => l.src)) spec._layers = got
  } else if (s.layout === 'illustration') {
    const u = picture(s.src, s.prompt, 'illustration')
    if (u) spec._src = u
  } else if (s.layout === 'scene' && s.bg && typeof s.bg === 'object') {
    const u = picture(s.bg.src, s.bg.prompt, 'background')
    if (u) spec._bg = u
  }
  await page.evaluate(
    ([spec, chrome]) => window.show(spec, chrome),
    [
      spec,
      {
        label: label(s.sec),
        progress: s._bar,
        ...CHROME
      }
    ]
  )
  await page.evaluate(() =>
    Promise.all([...document.images].map((im) => im.decode().catch(() => {})))
  )
  await page.waitForTimeout(
    ['image', 'subscribe', 'illustration', 'screen'].includes(s.layout) || spec._bg ? 120 : 0
  )
  if (errors.length) stop(`slide ${s.id}: template error: ${errors.join(' | ')}`, 2, where(s))
  if (fr.k === 0) {
    const issues = await page.evaluate(() => window.check())
    for (const i of issues)
      problem(
        `PROBLEM [${s.id}${s.line ? ', script line ' + s.line : ''}, ${s.layout}]: ${i}`,
        where(s)
      )
    if (issues.length) failed = true
  }
  await page.screenshot({ path: fr.png })
  // animated slide: film it now, while it's on the page (cached by content, so re-renders are quick)
  const i = frames.indexOf(fr)
  if (fr.f == null && filmed(s) && (!onlySlides || preview.has(s.id)))
    fr.animFile = await animClip(fr, i, spec)
  wrote('slide', fr.png, where(s))
  progress(where(s))
}
rmSync(pagePath, { force: true })
console.log(`rendered ${frames.length} frames (${all.length} slides) to ${join(vdir, 'slides')}`)

// pace: slides that stay up too long
const tooLong = all.filter(
  (s) => s.say.length && s.layout !== 'end' && s.layout !== 'subscribe' && s.dur > P.max
)
for (const s of tooLong) {
  const hard = HARD && s.dur > P.max * 1.3
  const msg = `[${s.id}, script line ${s.line}, ${s.layout}] ${s.dur.toFixed(1)}s on screen; ${STORY ? 'story teller' : `pace ${PACE}`} wants ≤ ${P.max}s: ${STORY ? 'split the sentence, each half with its own picture' : 'split it (another cue, or reveal on points)'}`
  if (hard) {
    problem('PROBLEM ' + msg, where(s))
    failed = true
  } else warning('warning ' + msg, where(s))
}

// contact sheet: every frame small, with its start time
{
  const cells = frames
    .map(
      (fr) =>
        `<figure><img src="${pathToFileURL(fr.png).href}"><figcaption>${fr.s.id}${fr.f == null ? '' : '.' + (fr.k + 1)} · ${fmt(fr.start)} · ${fr.dur.toFixed(1)}s · ${fr.s.layout}${filmed(fr.s) ? ' ▶' : ''}${fr.s.dur > P.max && fr.s.say.length && fr.s.layout !== 'end' ? ' ⚠' : ''}</figcaption></figure>`
    )
    .join('')
  const sheetHtml = join(vdir, '.sheet.html')
  // landscape: 6 across at 320×180; a Short: 8 across at 216×384
  const [cw, chh, across] = VERT ? [216, 384, 8] : [320, 180, 6]
  writeFileSync(
    sheetHtml,
    `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:20px;background:#ddd;font:14px monospace;display:grid;grid-template-columns:repeat(${across},${cw}px);gap:14px;width:max-content}figure{margin:0}img{width:${cw}px;height:${chh}px;display:block;border-radius:6px}figcaption{margin-top:4px;color:#333;font-size:${VERT ? 12 : 14}px;overflow-wrap:anywhere}</style>${cells}`
  )
  const p2 = await browser.newPage({ viewport: { width: 2100, height: 600 } })
  await p2.goto(pathToFileURL(sheetHtml).href)
  await p2.waitForLoadState('load')
  await p2.screenshot({ path: join(vdir, 'sheet.png'), fullPage: true })
  rmSync(sheetHtml, { force: true })
  console.log(`wrote ${join(vdir, 'sheet.png')}`)
  wrote('sheet', join(vdir, 'sheet.png'))
}
// burned-in captions: one transparent PNG per 2–4-word chunk (karaoke: per word), drawn by the page in the
// video's fonts (this ffmpeg may lack libass/drawtext), laid over each part of the video as it is encoded
const capDir = join(vdir, 'captions')
let capCues = null
if (CAPTIONS && !onlySlides && !failed)
  capCues = await renderCaptions(WORDCAPS ? wordCues(CAPTIONS) : captionCues())
await browser.close()
if (failed) {
  note('render-video: fix the slide problems above and re-run.')
  process.exit(2)
}

console.log(
  `${onlySlides ? 'estimated' : 'total'} length ${fmt(total)} (${all.length} slides, ${STORY ? `story teller, ${all.filter((s) => s.layout === 'illustration').length} pictures, pace ${PACE}: ≤ ${P.max}s a sentence` : `pace ${PACE}: ≤ ${P.max}s a slide`}${P.fade ? `, ${P.fade}s crossfades` : ', cuts'}${P.push.length ? ', push-ins' : ''})`
)
{
  // `minutes` (8–20) from style.json is the target: warn when the render lands over a minute off it
  const T = Number(style.minutes)
  const [lo, hi] = Number.isFinite(T) ? [Math.max(8, T - 1), Math.min(20, T + 1)] : [12, 18]
  // the length before the end slide, when there is one (its hold is for YouTube's end screen)
  const last = all[all.length - 1]
  const body = last && last.layout === 'end' ? total - last.dur : total
  // a Short: 30–45 s is the target (about 40 at best); YouTube takes up to 3 min, but past 60 s it stops looping and loses reach
  if (VERT && !preview.size && !FIRST && (body < 20 || body > 50))
    console.warn(
      `warning: the Short runs ${fmt(body)}; aim for 30–45 s (shorts-playbook.md › Length)`
    )
  if (!VERT && !preview.size && !FIRST && (body < lo * 60 || body > hi * 60))
    console.warn(
      `warning: ${fmt(body)} before the end slide is outside ${lo}–${hi} min${Number.isFinite(T) ? ` (target ${T} min)` : ''}`
    )
}
if (preview.size) {
  // the named slides as they will move (estimated length, no voice)
  for (const id of preview) {
    const i = frames.findIndex((fr) => fr.s.id === id)
    if (i < 0) {
      console.warn(`preview: no slide ${id}`)
      continue
    }
    const out = join(vdir, `preview-${id}.mp4`)
    const src = frames[i].animFile || (moving ? stillClip(frames[i], i) : null)
    if (!src) {
      console.warn(`preview: ${id} is a still slide at pace ${PACE} with animations off`)
      continue
    }
    execFileSync('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      src,
      '-t',
      frames[i].dur.toFixed(3),
      '-c',
      'copy',
      out
    ])
    console.log(
      `wrote ${out} (${frames[i].dur.toFixed(1)}s${frames[i].animFile ? ', animated' : ''})`
    )
    wrote('preview', out, where(frames[i].s))
  }
}
if (onlySlides) process.exit(0)

// ---------- audio ----------
stage('sound')
const ff = (a, opts) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], opts)
const tmp = join(vdir, '.build')
rmSync(tmp, { recursive: true, force: true })
mkdirSync(tmp, { recursive: true })
const silence = (sec) => {
  const ms = Math.max(1, Math.round(sec * 1000))
  const p = join(tmp, `sil-${ms}.wav`)
  if (!existsSync(p))
    ff([
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=24000:cl=mono',
      '-t',
      String(ms / 1000),
      '-c:a',
      'pcm_s16le',
      p
    ])
  return p
}
// laid out by voice start, not by slide: a line that starts under a chapter card plays straight on
const aList = voiceTrack(all, takeLen, total).map((p) =>
  p.take ? join(vdir, 'voice', p.take + '.wav') : silence(p.silence)
)
writeFileSync(join(tmp, 'a.txt'), aList.map((p) => `file '${p}'`).join('\n'))
// normalise every piece to the same PCM format, then join
ff([
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  join(tmp, 'a.txt'),
  '-ar',
  '24000',
  '-ac',
  '1',
  '-c:a',
  'pcm_s16le',
  join(tmp, 'voice.wav')
])
mkdirSync(dirname(outFile), { recursive: true })

// ---------- sound effects and music bed (overlays.mjs; only when style.json asks) ----------
// Sound effects: a whoosh on each new slide ("on"), a punch on `word` slides, a pop / tick when an overlay or a
// pin comes in, a ding when a meter lands; a cue's `"sfx"` (false or a name) and an overlay's own `sfx` win.
// Laid on up to 3 lanes (a sound that would overlap all three is dropped), each a track as long as the video.
// The music loops under everything, fades in and out, and ducks while the voice speaks.
const METER_FILL = 1.1 // seconds from a meter's pop to its bar landing (slide.html › meters)
function sfxEvents() {
  const ev = []
  const push = (name, at) => {
    if (name && at >= 0 && at < total) ev.push({ name, at })
  }
  frames.forEach((fr, i) => {
    const s = fr.s
    if (fr.k !== 0) return
    let name = null
    if (typeof s.sfx === 'string') name = s.sfx
    else if (s.sfx === false) name = null
    else if (s.layout === 'word') name = 'punch'
    else if (SFX === 'on' && i > 0 && !s._cont) name = 'whoosh'
    push(name, fr.start)
    for (const o of s._over || []) {
      if (o.sfx === false) continue
      const at = s.start + o._at
      push(
        o.sfx ||
          {
            sticker: 'pop',
            chip: 'tick',
            card: 'pop',
            meter: 'pop',
            steps: 'tick',
            character: 'pop'
          }[o.type],
        at
      )
      if (o.type === 'meter' && o.sfx == null) push('ding', at + METER_FILL)
    }
    // a grid's focus pull whooshes, a versus winner dings (only at a word or time the cue gives)
    if (s._focusAt != null && s.sfx !== false && ['grid', 'versus'].includes(s.layout))
      push(s.layout === 'grid' ? 'whoosh' : 'ding', s.start + s._focusAt)
    for (const pn of s._pins || []) {
      if (!pn._changed || pn.sfx === false) continue
      // a sidekick changing pose is silent unless the pin asks for a sound
      if (!pn._enter && pn.type === 'character' && !pn.sfx) continue
      const at = s.start + pn._at
      push(pn.sfx || (pn._enter ? 'pop' : 'tick'), at)
      if (pn.type === 'meter' && pn.sfx == null && pn._from !== pn.value)
        push('ding', at + METER_FILL)
    }
  })
  return ev.sort((a, b) => a.at - b.at)
}
let audioFile = join(tmp, 'voice.wav')
{
  const events = SFX === 'off' ? [] : sfxEvents()
  if (events.length || MUSIC) {
    const sil48 = (sec) => {
      const ms = Math.max(1, Math.round(sec * 1000))
      const p = join(tmp, `sil48-${ms}.wav`)
      if (!existsSync(p))
        ff([
          '-f',
          'lavfi',
          '-i',
          'anullsrc=r=48000:cl=mono',
          '-t',
          String(ms / 1000),
          '-c:a',
          'pcm_s16le',
          p
        ])
      return p
    }
    const lanes = []
    let dropped = 0
    for (const e of events) {
      const start = Math.max(0, e.at - sfxLead(e.name))
      let lane = lanes.find((l) => l.end <= start + 0.001)
      if (!lane && lanes.length < 3) lanes.push((lane = { end: 0, items: [] }))
      if (!lane) {
        dropped++
        continue
      }
      lane.items.push({ file: sfxFile(join(vdir, 'sfx'), e.name), start, len: sfxLen(e.name) })
      lane.end = start + sfxLen(e.name)
    }
    const laneFiles = lanes.map((l, li) => {
      const list = []
      let at = 0
      for (const it of l.items) {
        if (it.start - at > 0.001) list.push(sil48(it.start - at))
        list.push(it.file)
        at = it.start + it.len
      }
      if (total - at > 0.001) list.push(sil48(total - at))
      const txt = join(tmp, `sfx-${li}.txt`)
      writeFileSync(txt, list.map((p) => `file '${p}'`).join('\n'))
      const out = join(tmp, `sfx-${li}.wav`)
      ff([
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        txt,
        '-ar',
        '48000',
        '-ac',
        '1',
        '-c:a',
        'pcm_s16le',
        out
      ])
      return out
    })
    const inputs = ['-i', audioFile]
    const fc = [
      `[0:a]aresample=48000,aformat=channel_layouts=mono${MUSIC ? ',asplit=2[v][key]' : '[v]'}`
    ]
    const ins = ['[v]']
    laneFiles.forEach((f, li) => {
      inputs.push('-i', f)
      fc.push(`[${li + 1}:a]volume=${SFX_VOL}[s${li}]`)
      ins.push(`[s${li}]`)
    })
    if (MUSIC) {
      const mi = laneFiles.length + 1
      inputs.push('-stream_loop', '-1', '-i', MUSIC)
      fc.push(
        `[${mi}:a]aresample=48000,aformat=channel_layouts=mono,atrim=0:${total.toFixed(3)},asetpts=N/SR/TB,volume=${MUSIC_VOL},afade=t=in:d=1.5,afade=t=out:st=${Math.max(0, total - 2.5).toFixed(3)}:d=2.5[m0]`,
        '[m0][key]sidechaincompress=threshold=0.02:ratio=10:attack=15:release=350[m]'
      )
      ins.push('[m]')
    }
    fc.push(
      `${ins.join('')}amix=inputs=${ins.length}:normalize=0:duration=first:dropout_transition=0[out]`
    )
    const mix = join(tmp, 'mix.wav')
    ff([...inputs, '-filter_complex', fc.join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', mix])
    audioFile = mix
    console.log(
      `sound: ${events.length ? `${events.length - dropped} effects (sfx ${SFX})` : 'no effects'}${MUSIC ? `, music bed ${MUSIC}` : ''}${dropped ? ` (${dropped} dropped: too many at once)` : ''}`
    )
  }
}

// ---------- video ----------
const partsDir = join(vdir, 'parts')
mkdirSync(partsDir, { recursive: true })
const ffVersion = execFileSync('ffmpeg', ['-version'], { encoding: 'utf8' }).split('\n')[0]
const PART_ENC = [
  '-c:v',
  'libx264',
  ...(moving ? [] : ['-tune', 'stillimage']),
  '-crf',
  '20',
  '-preset',
  'medium',
  '-pix_fmt',
  'yuv420p',
  '-profile:v',
  'high',
  '-level:v',
  '4.0',
  '-video_track_timescale',
  '15360'
]
const pngId = (p) => createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 16)
const clipOf = (i) => {
  const fr = frames[i]
  const file = fr.animFile || stillFile(fr, i)
  return { i, file, id: basename(file), slot: fr.nf, tail: plan(i).T }
}
const parts = splitFrames(frames, Number(process.env.YT_CHUNK) || 8).map(({ from, to }) => {
  const items = []
  for (let i = from; i < to; i++)
    items.push(
      moving ? clipOf(i) : { i, png: frames[i].png, id: pngId(frames[i].png), slot: frames[i].nf }
    )
  const head = moving && from > 0 && fadeOut(from - 1) > 0 ? clipOf(from - 1) : null
  const f0 = frames[from].f0
  const len = items.reduce((a, it) => a + it.slot, 0)
  const caps = capCues ? captionSlices(capCues.cues, f0, f0 + len) : []
  const key = partKey({
    base: ['part1', ffVersion, VW, VH, FPS, moving ? 'move' : 'still', PART_ENC],
    head,
    items,
    captions: caps,
    blank: capCues?.blank
  })
  const file = join(partsDir, key + '.mp4')
  return { key, file, head, items, caps, len, reused: existsSync(file) }
})
if (moving) {
  // pace 3–5 or animated slides: one clip per frame (see "clip plan"), joined with crossfades
  mkdirSync(clipsDir, { recursive: true })
  const needed = new Set()
  for (const p of parts.filter((x) => !x.reused))
    for (const it of [p.head, ...p.items]) if (it) needed.add(it.i)
  stage('clips', frames.length)
  frames.forEach((fr, i) => {
    if (needed.has(i) && !fr.animFile) stillClip(fr, i)
    progress(where(fr.s))
  })
  console.log(`rendered ${needed.size} clips (cached in ${clipsDir})`)
} else console.log('encoding video (still slides, cuts)…')
stage('join', parts.length)
parts.forEach((p, k) => {
  if (!p.reused) {
    const inputs = []
    if (moving) {
      for (const it of [p.head, ...p.items]) if (it) inputs.push('-i', it.file)
    } else {
      const list = join(tmp, `still-${k}.txt`)
      writeFileSync(list, stillList(p.items, FPS))
      inputs.push('-f', 'concat', '-safe', '0', '-i', list)
    }
    if (p.caps.length) {
      const list = join(tmp, `captions-${k}.txt`)
      writeFileSync(list, captionList(p.caps, p.len, capCues.blank, FPS))
      inputs.push('-f', 'concat', '-safe', '0', '-i', list)
    }
    const part = partFor(p.file)
    ff(
      [
        ...inputs,
        '-filter_complex',
        partFilter({
          fps: FPS,
          head: p.head,
          items: p.items,
          captions: p.caps.length > 0,
          still: !moving
        }),
        '-map',
        '[v]',
        '-frames:v',
        String(p.len),
        ...PART_ENC,
        part
      ],
      { stdio: ['inherit', CHILD_OUT, 'inherit'] }
    )
    keep(part, p.file)
  }
  progress({ reused: p.reused })
})
console.log(`joined ${parts.length} parts (${parts.filter((p) => p.reused).length} reused)`)

console.log('muxing sound…')
stage('mux')
writeFileSync(
  join(tmp, 'parts.txt'),
  parts.map((p) => `file '${p.file}'\nduration ${(p.len / FPS).toFixed(6)}`).join('\n')
)
const muxPart = partFor(outFile)
ff(
  [
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    join(tmp, 'parts.txt'),
    '-i',
    audioFile,
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-af',
    'loudnorm=I=-16:TP=-1.5:LRA=11,apad',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-ar',
    '48000',
    '-t',
    total.toFixed(6),
    '-movflags',
    '+faststart',
    muxPart
  ],
  { stdio: ['inherit', CHILD_OUT, 'inherit'] }
)
keep(muxPart, outFile)
rmSync(tmp, { recursive: true, force: true })
if (!FIRST) {
  const sweep = (dir, keep) => {
    for (const f of existsSync(dir) ? readdirSync(dir) : []) {
      const p = join(dir, f)
      if (!keep.has(f) && statSync(p).mtimeMs < started) rmSync(p, { force: true })
    }
  }
  sweep(partsDir, new Set(parts.map((p) => basename(p.file))))
  sweep(
    capDir,
    new Set(capCues ? [...capCues.cues.map((c) => basename(c.png)), basename(capCues.blank)] : [])
  )
}

// ---------- subtitles + chapters (real times) ----------
const ts = (sec) => {
  const ms = Math.round(sec * 1000)
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`
}
// each spoken take split into pieces (sentences for the .srt, 2–4-word chunks for a Short's captions), its
// length shared out by characters: [{ at, end, from, to, text }] (from and to in frames)
function timedPieces(split) {
  const out = []
  for (const s of all.filter((x) => x.say.length)) {
    let c = 0
    for (const k of s.takes) {
      c += k.gap
      const pieces = split(k.text)
      const chars = pieces.reduce((a, x) => a + x.length, 0) || 1
      const len = takeLen(k)
      for (const x of pieces) {
        const d = (x.length / chars) * len
        out.push({
          at: s.astart + c,
          end: s.astart + c + d,
          from: s.af0 + Math.round(c * FPS),
          to: s.af0 + Math.round((c + d) * FPS),
          text: x
        })
        c += d
      }
    }
  }
  return out
}
const sentencesOf = (text) =>
  (text.replace(/\*\*/g, '').match(/[^.!?]+[.!?]+["')]?|[^.!?]+$/g) || [])
    .map((x) => x.trim())
    .filter(Boolean)
// karaoke / pill: the same chunks, each shown word by word (overlays.mjs › wordStates): the words said so far,
// the spoken one in the accent colour (pill: in an accent pill, popping in), `**emphasis**` marked
function wordCues(mode) {
  const out = []
  for (const s of all) {
    let c = 0
    for (const k of s.takes) {
      c += k.gap
      for (const w of wordStates(wordTimes(k.text, takeLen(k), c), mode))
        out.push({
          ...w,
          from: s.af0 + Math.round(w.at * FPS),
          to: s.af0 + Math.round(w.end * FPS)
        })
      c += takeLen(k)
    }
  }
  return out
}
function captionCues() {
  return timedPieces((text) => {
    const chunks = []
    let cur = []
    for (const w of text.replace(/\*\*/g, '').split(/\s+/).filter(Boolean)) {
      cur.push(w)
      if (chunkEnds(cur, w)) {
        chunks.push(cur.join(' '))
        cur = []
      }
    }
    if (cur.length) chunks.push(cur.join(' '))
    return chunks
  })
}
// draws each caption on a transparent page (the video's display font, white with a thick outline in the theme's
// ink; a Short: centred at y ≈ 1340, under the slide text, above YouTube's title overlay; a long video: a band
// at the bottom, y ≈ 900–1030, which the slides keep clear). Each PNG is named after its text and look, so a
// re-render draws only the new ones. A cue is {from, to, text} (chunk) or {from, to, html} (karaoke, pill).
async function renderCaptions(cues) {
  mkdirSync(capDir, { recursive: true })
  const ink = style.theme?.second || '#111'
  const acc = style.theme?.accent || '#eaa73d'
  const [box, FS, SW] = VERT
    ? ['left:90px;right:120px;top:1270px;height:170px', 76, 16]
    : ['left:240px;right:240px;top:900px;height:130px', 62, 13]
  const pageHtml = captionPage({
    fonts: fontsCss(style),
    width: VW,
    height: VH,
    box,
    size: FS,
    stroke: SW,
    family: fam.display || 'sans-serif',
    ink,
    accent: acc,
    mode: CAPTIONS
  })
  const look = createHash('sha1').update(`${pageHtml}|${VW}x${VH}|${FS}`).digest('hex')
  const pngFor = (what) =>
    join(capDir, createHash('sha1').update(`${look}|${what}`).digest('hex').slice(0, 20) + '.png')
  const p = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 })
  await p.setContent(pageHtml)
  await loadFonts(p)
  const blank = pngFor('blank')
  if (!existsSync(blank)) {
    const part = partFor(blank)
    await p.screenshot({ path: part, omitBackground: true })
    keep(part, blank)
  }
  const out = []
  let drawn = 0
  stage('captions', cues.length)
  for (const c of cues) {
    const png = pngFor(c.html != null ? 'html:' + c.html : 'text:' + c.text)
    out.push({ png, from: c.from, to: c.to })
    if (existsSync(png)) {
      progress()
      continue
    }
    await p.evaluate(
      ([cue, FS]) => {
        const e = document.getElementById('c')
        if (cue.html != null) e.innerHTML = cue.html
        else e.textContent = cue.text
        // one or two lines: shrink a long chunk until it fits
        let fs = FS
        e.style.fontSize = fs + 'px'
        while (
          fs > Math.round(FS * 0.63) &&
          (e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth)
        ) {
          fs -= 4
          e.style.fontSize = fs + 'px'
        }
      },
      [c, FS]
    )
    const part = partFor(png)
    await p.screenshot({ path: part, omitBackground: true })
    keep(part, png)
    drawn++
    progress()
  }
  await p.close()
  console.log(`rendered ${cues.length} captions (${drawn} new) to ${capDir}`)
  return { cues: out, blank }
}

const out = dirname(outFile)
const srt = timedPieces(sentencesOf).map(
  (c, i) => `${i + 1}\n${ts(c.at)} --> ${ts(c.end)}\n${c.text}\n`
)
const srtFile = FIRST ? `${outBase}.srt` : join(out, VERT ? 'short.srt' : 'video.srt')
writeFileSync(srtFile, srt.join('\n'))
// the timeline as rendered: lets a later step cut a clip (a hook preview) or find a moment by time
const timelineFile = FIRST
  ? `${outBase}-timeline.json`
  : join(out, VERT ? 'short-timeline.json' : 'timeline.json')
writeFileSync(
  timelineFile,
  JSON.stringify(
    {
      total: Math.round(total * 1000) / 1000,
      slides: all.map((s) => ({
        id: s.id,
        section: s.sec.tag + (s.sec.n ? ' ' + s.sec.n : ''),
        layout: s.layout,
        line: s.line,
        start: Math.round(s.start * 1000) / 1000,
        dur: Math.round(s.dur * 1000) / 1000,
        voiceStart: Math.round(s.astart * 1000) / 1000,
        takes: s.takes.map((k) => ({ id: k.id, tone: k.tone, text: k.text }))
      }))
    },
    null,
    2
  ) + '\n'
)
if (!VERT && !FIRST) {
  const chapters = [{ at: 0, title: T.intro }]
  for (const s of all) {
    if (s.auto) chapters.push({ at: s.start, title: s.sec.title })
    if (s.sec.tag === 'SUMMARY' && !chapters.some((c) => c.title === T.summary))
      chapters.push({ at: s.start, title: T.summary })
  }
  writeFileSync(
    join(out, 'chapters.txt'),
    chapters.map((c) => `${fmt(c.at)} ${c.title}`).join('\n') + '\n'
  )
  wrote('chapters', join(out, 'chapters.txt'))
}
wrote('subtitles', srtFile)
wrote('timeline', timelineFile)
wrote('video', outFile)
const endSlide = all[all.length - 1]
const mb = (statSync(outFile).size / 1048576).toFixed(1)
console.log(
  `wrote ${outFile}  (${VW}×${VH}, ${fmt(total)}, ${mb} MB, MP4 · H.264 + AAC, pace ${PACE}, voice ${VOICE}${capCues ? `, ${CAPTIONS} captions` : ''}${SFX !== 'off' ? `, sfx ${SFX}` : ''}${MUSIC ? ', music' : ''})`
)
console.log(
  FIRST
    ? `wrote ${srtFile} and ${outBase}-timeline.json. Happy with it? Full render: render-video.mjs ${args[0]} (this opening's voice and clips are cached)`
    : `wrote ${srtFile}${VERT ? '' : ', chapters.txt (real times)'} and the timeline (${VERT ? 'short-' : ''}timeline.json)`
)
if (endSlide.layout === 'end')
  console.log(
    `end slide from ${fmt(endSlide.start)} to ${fmt(total)}: add the end screen there in Studio`
  )
