// Overlays, pinned elements, word timing and sound effects, shared by render-video.mjs and script-stats.mjs
// (spec: ../references/video-playbook.md › Overlays and pins, › Captions, › Sound).
//
// Every one of these is its own setting, off by default: a video without `over` / `pin` cues and without
// "captions", "sfx" or "music" in style.json renders exactly as before. Style presets never turn them on.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const OVER_TYPES = ['sticker', 'chip', 'card', 'meter']
export const POSITIONS = [
  'center',
  'top',
  'bottom',
  'left',
  'right',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right'
]
export const PIN_POS = ['top', 'bottom']
export const TONES = ['auto', 'accent', 'main', 'good', 'bad']
export const SFX_NAMES = ['whoosh', 'pop', 'ding', 'tick', 'punch']
export const CAPTION_STYLES = ['auto', 'off', 'chunk', 'karaoke']
export const SFX_MODES = ['off', 'light', 'on']
// a style preset (styles/<name>/style.json) can't set these: they're the user's choice for each video
export const PER_VIDEO_KEYS = ['captions', 'sfx', 'music', 'sfxVolume', 'musicVolume']

// ---------- settings ----------
// "captions": "auto" (or unset) = chunks in a Short, none in a long video; "chunk" = 2–4 words at a time;
// "karaoke" = word by word, the spoken word in the accent colour and **emphasis** boxed; "off" / false = none.
// (true is the old "on" for a Short: chunks.)
export function captionStyle(v, vertical) {
  if (v === false || v === 'off') return null
  if (v === 'karaoke') return 'karaoke'
  if (v === true || v === 'chunk') return 'chunk'
  return vertical ? 'chunk' : null
}
// "sfx": "off" (default) · "light" (overlays, meters and `word` punches) · "on" (also a whoosh on every cut)
export const sfxMode = (v) => (v === 'on' || v === true ? 'on' : v === 'light' ? 'light' : 'off')
// "music": "off" (default) or a file (path relative to the video folder, or absolute) the user supplies
export const musicFile = (v) => (typeof v === 'string' && v && v !== 'off' ? v : null)

// ---------- cue checks ----------
const isNum = (x) => typeof x === 'number' && Number.isFinite(x)
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x])

export function itemProblems(o, where) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return [`${where} must be an object`]
  const p = []
  if (!OVER_TYPES.includes(o.type))
    p.push(`${where}: type must be one of ${OVER_TYPES.join(', ')} (got ${JSON.stringify(o.type)})`)
  if (o.type === 'meter') p.push(...meterProblems(o, where))
  else if (o.type === 'card') {
    if (!o.title && !o.text) p.push(`${where}: a card needs a title or text`)
  } else if (o.type && !o.text) p.push(`${where}: a ${o.type} needs text`)
  if (o.at != null && !isNum(o.at) && typeof o.at !== 'string')
    p.push(`${where}: at is a word from the slide's voiceover, or seconds after the slide starts`)
  if (
    o.pos != null &&
    !POSITIONS.includes(o.pos) &&
    !(
      Array.isArray(o.pos) &&
      o.pos.length === 2 &&
      o.pos.every((n) => isNum(n) && n >= 0 && n <= 1)
    )
  )
    p.push(`${where}: pos is one of ${POSITIONS.join(', ')}, or [x, y] from 0 to 1`)
  if (o.sfx != null && o.sfx !== false && !SFX_NAMES.includes(o.sfx))
    p.push(`${where}: sfx is false or one of ${SFX_NAMES.join(', ')}`)
  return p
}
function meterProblems(m, where) {
  const p = []
  if (!isNum(m.value)) p.push(`${where}: a meter needs a numeric value`)
  if (m.from != null && !isNum(m.from)) p.push(`${where}: from must be a number`)
  if (m.max != null && !(isNum(m.max) && m.max > 0)) p.push(`${where}: max must be above 0`)
  if (m.tone != null && !TONES.includes(m.tone))
    p.push(`${where}: tone is one of ${TONES.join(', ')}`)
  if (m.vs != null && !(m.vs && isNum(m.vs.value)))
    p.push(`${where}: vs is {label, value} (a second bar to compare)`)
  return p
}

// a cue's own checks (pins are checked across the script by resolvePins)
export function cueProblems(c) {
  const p = []
  list(c.over).forEach((o, i) => p.push(...itemProblems(o, `over[${i}]`)))
  if (
    c.unpin != null &&
    c.unpin !== true &&
    !list(c.unpin).every((x) => typeof x === 'string' && x)
  )
    p.push('unpin is a pin id, a list of ids, or true (all of them)')
  if (c.sfx != null && c.sfx !== false && !SFX_NAMES.includes(c.sfx))
    p.push(`sfx is false or one of ${SFX_NAMES.join(', ')}`)
  if (c.layout === 'meter') {
    const ms = meterList(c)
    if (!ms.length) p.push('a meter slide needs `meters` (or a label and value)')
    if (ms.length > 4) p.push('a meter slide holds at most 4 meters')
    ms.forEach((m, i) => p.push(...meterProblems(m, `meters[${i}]`)))
  }
  return p
}
export const meterList = (c) =>
  Array.isArray(c.meters) ? c.meters : c.value != null ? [{ ...c, title: undefined }] : []

// Pins: an element (any overlay type) that stays on screen from its cue until `unpin` (its id, a list, or
// true for all), across slides. A later pin with the same id changes it (only the keys it gives); a meter then
// fills from its last value. `skip(spec)` = slides that don't draw pins (chapter cards, subscribe, end): the
// pins stay live behind them. Returns, per slide, the pins it draws, each with `_enter` (pops in here),
// `_changed` (changes here) and `_from` (a meter's value before), plus problems as {i, msg}.
export function resolvePins(specs, skip = () => false) {
  const live = new Map()
  const problems = []
  const pins = specs.map((s, i) => {
    const un = s.unpin === true ? [...live.keys()] : list(s.unpin)
    for (const id of un) {
      if (!live.has(id)) problems.push({ i, msg: `unpin "${id}": no pin with that id on screen` })
      live.delete(id)
    }
    const changed = new Map()
    list(s.pin).forEach((pn, j) => {
      if (!pn || typeof pn !== 'object' || !pn.id) {
        problems.push({ i, msg: `pin[${j}]: a pin needs an id (to change or unpin it later)` })
        return
      }
      const prev = live.get(pn.id)
      // `at` (when it changes) belongs to this cue only
      const next = { ...(prev || {}), ...pn, at: pn.at }
      for (const msg of itemProblems(next, `pin "${pn.id}"`)) problems.push({ i, msg })
      if (next.pos != null && !PIN_POS.includes(next.pos))
        problems.push({ i, msg: `pin "${pn.id}": pos is top or bottom` })
      live.set(pn.id, next)
      changed.set(pn.id, {
        enter: !prev,
        from: prev ? (prev.type === 'meter' ? prev.value : undefined) : next.from
      })
    })
    if (skip(s)) return []
    return [...live.values()].map((p) => {
      const c = changed.get(p.id)
      return { ...p, _enter: !!c?.enter, _changed: !!c, _from: c ? c.from : undefined }
    })
  })
  return { pins, problems }
}

// ---------- word timing ----------
// When each word of a take is spoken, for a take `len` seconds long starting at `at`: the length is shared out
// by characters, with a little extra after commas and full stops (where the voice pauses). An estimate, the
// same for every voice. `**emphasis**` is stripped and kept as a flag on the words it wraps.
export function wordTimes(text, len, at = 0) {
  let emph = false
  const ws = String(text ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      const opens = /^[^\p{L}\p{N}]*\*\*/u.test(t)
      if (opens) emph = true
      const e = emph
      if (/\*\*[^\p{L}\p{N}]*$/u.test(t) && (!opens || (t.match(/\*\*/g) || []).length >= 2))
        emph = false
      const word = t.replace(/\*\*/g, '')
      const w =
        word.length + 1 + (/[.!?…]["'»”)]*$/.test(word) ? 7 : /[,;:—]["'»”)]*$/.test(word) ? 4 : 0)
      return { word, emph: e, w }
    })
    .filter((x) => x.word)
  const total = ws.reduce((a, x) => a + x.w, 0) || 1
  let c = at
  return ws.map((x) => {
    const d = (x.w / total) * len
    const r = { word: x.word, emph: x.emph, at: c, end: c + d }
    c += d
    return r
  })
}
// the index of the first word (or run of words) in `words` that matches `needle`, ignoring case, accents
// and punctuation; -1 when it isn't there
const norm = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
export function findWord(words, needle) {
  const want = String(needle).split(/\s+/).map(norm).filter(Boolean)
  if (!want.length) return -1
  for (let i = 0; i + want.length <= words.length; i++)
    if (want.every((w, k) => norm(words[i + k].word) === w)) return i
  return -1
}

// ---------- sound effects ----------
// Synthesised with ffmpeg (original, no licence to track): an airy whoosh for cuts, a pop for overlays, a ding
// when a meter lands, a tick for chips and a low punch for `word` slides. `lead` = how far before its moment
// a sound starts (a whoosh peaks on the cut).
const SYNTH = {
  whoosh: {
    src: 'anoisesrc=d=0.5:c=pink:a=0.55:r=48000',
    af: 'highpass=f=350,lowpass=f=5200,afade=t=in:d=0.3:curve=exp,afade=t=out:st=0.3:d=0.2',
    lead: 0.28,
    len: 0.5
  },
  pop: {
    src: 'aevalsrc=0.8*sin(2*PI*(950*t-2800*t*t))*exp(-26*t):s=48000:d=0.16',
    lead: 0,
    len: 0.16
  },
  ding: {
    src: 'aevalsrc=0.45*sin(2*PI*1318.5*t)*exp(-5*t)+0.2*sin(2*PI*2637*t)*exp(-8*t)+0.12*sin(2*PI*1975.5*t)*exp(-6*t):s=48000:d=0.7',
    lead: 0,
    len: 0.7
  },
  tick: { src: 'aevalsrc=0.6*sin(2*PI*2400*t)*exp(-140*t):s=48000:d=0.05', lead: 0, len: 0.05 },
  punch: {
    src: 'aevalsrc=0.95*sin(2*PI*(120*t-110*t*t))*exp(-8*t)+0.25*(2*random(0)-1)*exp(-60*t):s=48000:d=0.4',
    lead: 0.02,
    len: 0.4
  }
}
export const sfxLead = (name) => SYNTH[name]?.lead ?? 0
export const sfxLen = (name) => SYNTH[name]?.len ?? 0.5
// the sound's file in `dir` (made once, then cached)
export function sfxFile(dir, name) {
  const s = SYNTH[name]
  if (!s) throw new Error(`no sound effect "${name}" (have: ${SFX_NAMES.join(', ')})`)
  const p = join(dir, `${name}.wav`)
  if (!existsSync(p)) {
    mkdirSync(dir, { recursive: true })
    execFileSync('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      s.src,
      ...(s.af ? ['-af', s.af] : []),
      '-ac',
      '1',
      '-ar',
      '48000',
      '-c:a',
      'pcm_s16le',
      p
    ])
  }
  return p
}
