// Overlays, pinned elements, word timing and sound effects, shared by render-video.mjs and script-stats.mjs
// (spec: ../references/video-playbook.md › Overlays and pins, › Captions, › Sound).
//
// Every one of these is its own setting, off by default: a video without `over` / `pin` cues and without
// "captions", "sfx", "music", "steps" or "sidekick" in style.json renders exactly as before. Style presets never
// turn them on. Also here: the checks for the `grid` and `versus` layouts and the caption page.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { entranceProblem } from './entrance.mjs'

export const OVER_TYPES = ['sticker', 'chip', 'card', 'meter', 'steps', 'character']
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
export const CORNERS = ['bottom-right', 'bottom-left', 'top-right', 'top-left']
// the drawn characters and poses of assets/scenes.js (window.SCENE; tests/motion.test.mjs keeps them in step)
export const CHARACTERS = ['ghost', 'person', 'robot']
export const POSES = ['neutral', 'wave', 'talk', 'point', 'shrug', 'shock', 'think', 'cheer', 'sad']
export const STEP_LIMITS = { min: 2, max: 8 }
export const GRID_LIMITS = { min: 4, max: 24 }
export const VERSUS_DEMOS = ['ball', 'bar']
export const EASES = ['linear', 'smooth', 'bounce', 'back']
export const TONES = ['auto', 'accent', 'main', 'good', 'bad']
export const SFX_NAMES = ['whoosh', 'pop', 'ding', 'tick', 'punch']
export const CAPTION_STYLES = ['auto', 'off', 'chunk', 'karaoke', 'pill']
export const SFX_MODES = ['off', 'light', 'on']
export const STEPS_MODES = ['off', 'auto']
export const SIDEKICK_MODES = ['off', 'on', ...CHARACTERS]
// a style preset (styles/<name>/style.json) can't set these: they're the user's choice for each video
export const PER_VIDEO_KEYS = [
  'captions',
  'sfx',
  'music',
  'sfxVolume',
  'musicVolume',
  'steps',
  'sidekick'
]

// ---------- settings ----------
// "captions": "auto" (or unset) = chunks in a Short, none in a long video; "chunk" = 2–4 words at a time;
// "karaoke" = word by word, the spoken word in the accent colour and **emphasis** boxed; "pill" = word by word,
// each word popping in as it's spoken and the spoken one in an accent pill; "off" / false = none.
// (true is the old "on" for a Short: chunks.)
export function captionStyle(v, vertical) {
  if (v === false || v === 'off') return null
  if (v === 'karaoke' || v === 'pill') return v
  if (v === true || v === 'chunk') return 'chunk'
  return vertical ? 'chunk' : null
}
// "sfx": "off" (default) · "light" (overlays, meters and `word` punches) · "on" (also a whoosh on every cut)
export const sfxMode = (v) => (v === 'on' || v === true ? 'on' : v === 'light' ? 'light' : 'off')
// "music": "off" (default) or a file (path relative to the video folder, or absolute) the user supplies
export const musicFile = (v) => (typeof v === 'string' && v && v !== 'off' ? v : null)
// "steps": "off" (default) · "auto" (a long video: a stepper pinned at the top, one chip per idea)
export const stepsMode = (v) => (v === 'auto' || v === true || v === 'on' ? 'auto' : 'off')
// "sidekick": "off" (default) · "on" (the look's mascot) · a character: who reacts in a corner, or null
export function sidekickOf(v, mascot) {
  if (v === 'on' || v === true) return CHARACTERS.includes(mascot) ? mascot : 'ghost'
  return CHARACTERS.includes(v) ? v : null
}

// ---------- cue checks ----------
const isNum = (x) => typeof x === 'number' && Number.isFinite(x)
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x])

export function itemProblems(o, where) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return [`${where} must be an object`]
  const p = []
  if (!OVER_TYPES.includes(o.type))
    p.push(`${where}: type must be one of ${OVER_TYPES.join(', ')} (got ${JSON.stringify(o.type)})`)
  if (o.type === 'meter') p.push(...meterProblems(o, where))
  else if (o.type === 'steps') p.push(...stepsProblems(o, where))
  else if (o.type === 'character') p.push(...characterProblems(o, where))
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
// the index of a step: a whole number from 0, or one of the items' labels
export function stepIndex(items, v) {
  if (!Array.isArray(items)) return -1
  if (Number.isInteger(v)) return v >= 0 && v < items.length ? v : -1
  if (typeof v === 'string') return items.findIndex((x) => norm(x) === norm(v))
  return -1
}
function stepsProblems(o, where) {
  const p = []
  const { min, max } = STEP_LIMITS
  if (
    !Array.isArray(o.items) ||
    o.items.length < min ||
    o.items.length > max ||
    !o.items.every((x) => typeof x === 'string' && x.trim())
  )
    p.push(`${where}: steps need items: ${min}–${max} short labels`)
  else {
    if (o.current != null && stepIndex(o.items, o.current) < 0)
      p.push(
        `${where}: current is an item's index (from 0) or its label (got ${JSON.stringify(o.current)})`
      )
    if (o.done != null && !(Number.isInteger(o.done) && o.done >= 0 && o.done <= o.items.length))
      p.push(`${where}: done is how many items are done (0–${o.items.length})`)
  }
  return p
}
function characterProblems(o, where) {
  const p = []
  if (o.who != null && o.who !== 'mascot' && !CHARACTERS.includes(o.who))
    p.push(`${where}: who is mascot or one of ${CHARACTERS.join(', ')}`)
  if (o.pose != null && !POSES.includes(o.pose))
    p.push(`${where}: pose is one of ${POSES.join(', ')}`)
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
  const ent = entranceProblem(c)
  if (ent) p.push(ent)
  if (c.react != null) {
    const r = typeof c.react === 'string' ? { pose: c.react } : c.react
    if (!r || typeof r !== 'object' || !POSES.includes(r.pose))
      p.push(`react is the sidekick's pose (${POSES.join(', ')}), or {pose, at}`)
    else if (r.at != null && !isNum(r.at) && typeof r.at !== 'string')
      p.push("react.at is a word from the slide's voiceover, or seconds after the slide starts")
  }
  if (c.focusAt != null && !isNum(c.focusAt) && typeof c.focusAt !== 'string')
    p.push("focusAt is a word from the slide's voiceover, or seconds after the slide starts")
  if (c.layout === 'grid') p.push(...gridProblems(c))
  if (c.layout === 'versus') p.push(...versusProblems(c))
  if (c.layout === 'meter') {
    const ms = meterList(c)
    if (!ms.length) p.push('a meter slide needs `meters` (or a label and value)')
    if (ms.length > 4) p.push('a meter slide holds at most 4 meters')
    ms.forEach((m, i) => p.push(...meterProblems(m, `meters[${i}]`)))
  }
  return p
}
// a grid card: a label, or {title, stat, icon}
export const gridCards = (c) =>
  (Array.isArray(c.cards) ? c.cards : []).map((x) => (typeof x === 'string' ? { title: x } : x))
// the cards a grid pulls into focus (indices from 0, or titles), as indices; -1 for one that isn't there
export const gridFocus = (c) => {
  const cards = gridCards(c)
  return list(c.focus).map((f) =>
    Number.isInteger(f)
      ? f >= 0 && f < cards.length
        ? f
        : -1
      : cards.findIndex((x) => norm(x?.title ?? '') === norm(f))
  )
}
function gridProblems(c) {
  const p = []
  const cards = gridCards(c)
  const { min, max } = GRID_LIMITS
  if (cards.length < min || cards.length > max)
    p.push(`a grid holds ${min}–${max} cards (got ${cards.length})`)
  cards.forEach((x, i) => {
    if (!x || typeof x !== 'object' || !x.title) p.push(`cards[${i}] needs a title`)
  })
  const f = gridFocus(c)
  if (f.some((i) => i < 0))
    p.push('focus lists cards to pull forward: their index (from 0) or title')
  else if (f.length && f.length >= cards.length)
    p.push('focus picks some of the cards, not all of them')
  return p
}
function versusProblems(c) {
  const p = []
  for (const k of ['a', 'b']) {
    const s = c[k]
    if (!s || typeof s !== 'object' || Array.isArray(s)) {
      p.push(`a versus slide needs ${k}: {label, text or value, demo}`)
      continue
    }
    if (!s.label) p.push(`${k} needs a label`)
    if (s.demo != null && !VERSUS_DEMOS.includes(s.demo))
      p.push(`${k}.demo is one of ${VERSUS_DEMOS.join(', ')}`)
    if (s.ease != null && !EASES.includes(s.ease)) p.push(`${k}.ease is one of ${EASES.join(', ')}`)
    if (s.demo === 'bar' && !isNum(s.value)) p.push(`${k}: a bar demo needs a numeric value`)
    if (s.max != null && !(isNum(s.max) && s.max > 0)) p.push(`${k}.max must be above 0`)
  }
  if (c.win != null && !['a', 'b'].includes(c.win))
    p.push('win is a or b (the side that lights up)')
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
      if (next.type === 'character') {
        if (next.pos != null && !CORNERS.includes(next.pos))
          problems.push({ i, msg: `pin "${pn.id}": a character's pos is ${CORNERS.join(', ')}` })
      } else if (next.pos != null && !PIN_POS.includes(next.pos))
        problems.push({ i, msg: `pin "${pn.id}": pos is top or bottom` })
      live.set(pn.id, next)
      // what it was before this change: a meter's value, a stepper's current step, a character's pose
      const before =
        prev && { meter: prev.value, steps: prev.current, character: prev.pose }[prev.type]
      changed.set(pn.id, { enter: !prev, from: prev ? before : next.from })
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

// ---------- caption words: chunks and their states (karaoke, pill) ----------
// a chunk: up to 3 words or ~16 characters, and a chunk always ends at punctuation
export function chunkEnds(cur, w) {
  return cur.length >= 3 || cur.join(' ').length >= 16 || /[,.!?;:…]["')]?$/.test(w)
}
// timed words (wordTimes) grouped into caption chunks
export function chunkWords(ws) {
  const chunks = []
  let cur = []
  for (const w of ws) {
    cur.push(w)
    if (
      chunkEnds(
        cur.map((x) => x.word),
        w.word
      )
    ) {
      chunks.push(cur)
      cur = []
    }
  }
  if (cur.length) chunks.push(cur)
  return chunks
}
const escHtml = (x) =>
  String(x).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  )
// a pill caption's spoken word is drawn larger for its first ~2 frames, then settles: the pop
export const PILL_POP = 0.07
// one caption state per word, {at, end, html}: the chunk's words said so far (the rest hidden as `later`), the
// spoken one marked `now`, `**emphasis**` marked `em`. "pill" adds a `pop` state at the start of every word
// long enough for it, so each word lands with a small bounce.
export function wordStates(ws, mode = 'karaoke') {
  const out = []
  for (const ch of chunkWords(ws))
    ch.forEach((w, i) => {
      const end = i === ch.length - 1 ? w.end : ch[i + 1].at
      const html = (pop) =>
        ch
          .map((x, j) => {
            const cls = [
              j > i ? 'later' : '',
              j === i ? 'now' : '',
              j === i && pop ? 'pop' : '',
              x.emph ? 'em' : ''
            ]
            return `<span class="${cls.filter(Boolean).join(' ')}">${escHtml(x.word)}</span>`
          })
          .join(' ')
      if (mode === 'pill' && end - w.at >= PILL_POP * 2) {
        out.push({ at: w.at, end: w.at + PILL_POP, html: html(true) })
        out.push({ at: w.at + PILL_POP, end, html: html(false) })
      } else out.push({ at: w.at, end, html: html(false) })
    })
  return out
}

// the page burned-in captions are drawn on (render-video.mjs › renderCaptions): a transparent frame with one
// box (#c) in the video's display font, white with a thick outline in the theme's ink. Word states (karaoke,
// pill) hide the words still to come; karaoke colours the spoken word and frames `**emphasis**`, pill puts the
// spoken word in an accent pill (`pop`: a little larger) and colours the emphasis.
export function captionPage(o) {
  const { ink, accent: acc, stroke: SW } = o
  return `<!doctype html><meta charset="utf-8"><style>${o.fonts || ''}
    html,body{margin:0;width:${o.width}px;height:${o.height}px;background:transparent}
    #c{position:absolute;${o.box};display:flex;align-items:center;justify-content:center;text-align:center;flex-wrap:wrap;column-gap:.28em;
      font-family:${o.family};font-weight:800;font-size:${o.size}px;line-height:1.05;color:#fff;
      -webkit-text-stroke:${SW}px ${ink};paint-order:stroke fill;letter-spacing:.01em}
    #c span{-webkit-text-stroke:${SW}px ${ink};paint-order:stroke fill}
    #c .later{visibility:hidden}
    #c .now{color:${acc}}
    #c .em{position:relative;display:inline-block;padding:0 .14em;margin:0 -.04em;outline:.07em solid ${acc};outline-offset:.04em;border-radius:.06em}
    #c .em::before,#c .em::after{content:'';position:absolute;width:.16em;height:.16em;border-radius:50%;background:#fff;border:.04em solid ${acc}}
    #c .em::before{left:-.17em;top:-.17em}
    #c .em::after{right:-.17em;bottom:-.17em}
    #c .em.later::before,#c .em.later::after{visibility:hidden}
    #c.pill span{display:inline-block}
    #c.pill .em{outline:none;padding:0;margin:0;color:${acc}}
    #c.pill .em::before,#c.pill .em::after{display:none}
    #c.pill .now{color:${ink};-webkit-text-stroke:0;background:${acc};border-radius:.2em;padding:.02em .16em .06em;margin:0 -.06em;box-shadow:0 .08em 0 ${ink}}
    #c.pill .now.pop{transform:scale(1.16)}</style><div id="c" class="${o.mode === 'pill' ? 'pill' : ''}"></div>`
}

// ---------- automatic pins: the stepper and the sidekick ----------
export const STEPS_ID = '_steps'
export const SIDEKICK_ID = '_sidekick'
const shortLabel = (t, n = 26) => {
  const x = String(t ?? '')
    .replace(/\*\*/g, '')
    .trim()
  return x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x
}
// "steps": "auto": one chip per [IDEA] section (its title), pinned at the top from the first slide of the first
// idea, stepping on at each next idea (it stays through a mid hook) and unpinned at the first slide after the
// last idea. `slides` are the renderer's, in order, each with `sec` ({tag, title}); chapter cards (`auto`) draw
// no pins. Adds `pin` / `unpin` to those slides next to their own. Returns {items} or {skip: why}.
export function addSteps(slides) {
  const ideas = []
  for (const s of slides) if (s.sec?.tag === 'IDEA' && !ideas.includes(s.sec)) ideas.push(s.sec)
  if (ideas.length < STEP_LIMITS.min)
    return {
      skip: `steps: the stepper needs ${STEP_LIMITS.min} or more ideas (has ${ideas.length})`
    }
  if (ideas.length > STEP_LIMITS.max)
    return {
      skip: `steps: ${ideas.length} ideas are too many chips for a stepper (at most ${STEP_LIMITS.max})`
    }
  const items = ideas.map((sec, k) => shortLabel(sec.title) || String(k + 1))
  const last = ideas[ideas.length - 1]
  let on = null
  for (const s of slides) {
    if (s.auto) continue
    const k = ideas.indexOf(s.sec)
    if (k >= 0 && s.sec !== on) {
      s.pin = [
        ...list(s.pin),
        on ? { id: STEPS_ID, current: k } : { id: STEPS_ID, type: 'steps', items, current: k }
      ]
      on = s.sec
    } else if (k < 0 && on === last) {
      if (s.unpin !== true) s.unpin = [...list(s.unpin), STEPS_ID]
      break
    }
  }
  return { items }
}
// the pose a line's tone gives the sidekick (tones.mjs); a tone not here leaves the pose as it is
export const TONE_POSE = {
  intrigue: 'think',
  suspense: 'think',
  surprise: 'shock',
  excited: 'cheer',
  serious: 'neutral',
  warm: 'wave',
  playful: 'talk'
}
// a cue's `react`: a pose, or {pose, at}
export const reactOf = (c) =>
  c.react == null ? null : typeof c.react === 'string' ? { pose: c.react } : c.react
// the calm poses the sidekick holds until something changes it; any other (a wave, a jump, a cheer, a shrug,
// a tear) lasts one slide, then it settles back to neutral
export const HOLD_POSES = ['neutral', 'think', 'talk', 'point']
// "sidekick": a character pinned in a corner that reacts. It comes in waving on the first slide that draws pins
// (`skip(s)`: chapter cards, subscribe and end don't) and changes pose on a slide's `react` (its own `at`), else
// on its first toned line (TONE_POSE), else settles back to neutral after a one-slide reaction; same pose = no
// change. Adds the pins to the slides; returns how many changes it made.
export function addSidekick(slides, who, skip = () => false) {
  let pose = null
  let changes = 0
  for (const s of slides) {
    if (skip(s)) continue
    const r = reactOf(s)
    const tones = s.tones ? Object.keys(s.tones).sort((a, b) => a - b) : []
    const want =
      r?.pose ||
      TONE_POSE[tones.length ? s.tones[tones[0]] : ''] ||
      (pose && !HOLD_POSES.includes(pose) ? 'neutral' : null)
    if (pose == null) {
      pose = want || 'wave'
      s.pin = [
        ...list(s.pin),
        { id: SIDEKICK_ID, type: 'character', who, pose, pos: 'bottom-right', at: r?.at }
      ]
    } else if (want && want !== pose) {
      pose = want
      s.pin = [...list(s.pin), { id: SIDEKICK_ID, pose, at: r?.at }]
      changes++
    }
  }
  return changes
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
