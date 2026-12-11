// Text entrances: how a slide's headline comes in when animations are on (style.json "entrance", a cue's own
// "entrance"). slide.html › anim() plays them; render-video.mjs gives every text slide its `_entrance` here.
//
//   rise       the default: each layout's own entrance (the headline rises in, a `word` punches in)
//   words      word by word, each one popping up after the last
//   zoom-in    the headline grows in from small
//   zoom-out   the headline lands from big
//   focus      the headline sharpens out of a blur
//   auto       (a setting, not a cue) by layout: a `word` lands from big, a `chapter` grows in, a `quote`
//              sharpens, and statements and points take turns: words, zoom-in, words, focus

export const ENTRANCES = ['rise', 'words', 'zoom-in', 'zoom-out', 'focus']
export const ENTRANCE_MODES = [...ENTRANCES, 'auto']
// the layouts whose headline gets an entrance (the others have their own motion)
export const TEXT_LAYOUTS = ['statement', 'word', 'point', 'chapter', 'quote']
const BY_LAYOUT = { word: 'zoom-out', chapter: 'zoom-in', quote: 'focus' }
const TURNS = ['words', 'zoom-in', 'words', 'focus']

// the setting: unset, off or false = rise; true or on = auto; anything else unknown = null (the caller stops)
export function entranceMode(v) {
  if (v == null || v === false || v === 'off') return 'rise'
  if (v === true || v === 'on') return 'auto'
  return ENTRANCE_MODES.includes(v) ? v : null
}

// gives each text slide its `_entrance`: a cue's own wins; else the setting, with "auto" picking by layout and
// handing statements and points the next of TURNS (a slide continuing the last one keeps its entrance)
export function assignEntrances(slides, mode) {
  let k = 0
  let prev = null
  for (const s of slides) {
    if (!TEXT_LAYOUTS.includes(s.layout || 'statement')) continue
    if (ENTRANCES.includes(s.entrance)) s._entrance = s.entrance
    else if (mode !== 'auto') s._entrance = mode
    else if (BY_LAYOUT[s.layout]) s._entrance = BY_LAYOUT[s.layout]
    else s._entrance = s._cont && prev ? prev : TURNS[k++ % TURNS.length]
    prev = s._entrance
  }
  return slides
}

// a cue's own check
export function entranceProblem(c) {
  if (c.entrance == null) return null
  if (!ENTRANCES.includes(c.entrance)) return `entrance is one of ${ENTRANCES.join(', ')}`
  if (!TEXT_LAYOUTS.includes(c.layout || 'statement'))
    return `entrance moves a headline: only on ${TEXT_LAYOUTS.join(', ')} slides`
  return null
}
