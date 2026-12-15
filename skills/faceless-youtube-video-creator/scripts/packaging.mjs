// Packaging checks shared by youtube-meta.mjs and the tests: titles that sell as hard as the video's click-bait
// level asks (0 informational … 5 clickbait), and TikTok captions sized and marked up like the ones that do well in the
// niche (script playbook › Titles; shorts playbook › TikTok). Warnings only: the writer decides.

const len = (s) => [...String(s)].length

// "Prompt caching: what it is", "What is RAG?", "Context windows explained", "Qué es el prompt caching",
// "Introducción a los agentes": a topic label, which says what the video is about but not why to click
const DEFINITIONAL = [
  /:\s*(what (it|they) (is|are)|how (it|they) works?|explained|an? (overview|introduction))\s*[?.!]*$/i,
  /:\s*(qu[ée] (es|son)|c[óo]mo funcionan?|explicad[oa]s?|introducci[óo]n)\s*[?.!]*$/i,
  /^(¿\s*)?(what (is|are)|qu[ée] (es|son))\b[^?]{0,35}\??$/i,
  /\b(explained|explicad[oa]s?)\s*[?.!]*$/i,
  /^(an? )?(introduction|intro|overview|beginner'?s guide|complete guide) (to|of)\b/i,
  /^(introducci[óo]n|gu[íi]a (completa|b[áa]sica)) (a|al|de)\b/i
]
export const isDefinitional = (title) => DEFINITIONAL.some((re) => re.test(String(title).trim()))

const NUMBER =
  /\d|%|\b(two|three|four|five|six|seven|eight|nine|ten|twice|half|double|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|mitad|doble)\b/i
export const hasNumber = (title) => NUMBER.test(String(title))

// a payoff named and the how held back: "The one setting…", "The tip that…", "Why your…", "El consejo que…"
const CURIOSITY =
  /\b(the (one|only|real|hidden|secret|simple|exact)|this (one|trick|setting|mistake|tip|habit|prompt)|nobody|no one|why|what happens|stop|never|the mistake|the trick)\b|\bthe (tip|trick|secret|setting|mistake|habit|reason|prompt)s? (that|to)\b|\b(el|la|los|las) (consejo|truco|error|secreto|ajuste|motivo|raz[óo]n|clave|trampa|prompt|h[áa]bito)s? (que|para)\b|\b(lo que|nadie|por qu[ée]|deja de|nunca|esto)\b/i
export const hasCuriosity = (title) => CURIOSITY.test(String(title))

// selling harder than an informational title should: an exclamation, hype, a withheld subject
const HYPE =
  /!|\b(you won'?t believe|insane|shocking|mind[- ]?blowing|nobody|no one tells|the (tip|trick|secret|setting) that)\b|\b(no vas a creer|incre[ií]ble|impactante|nadie|el (consejo|truco|secreto) que)\b/i
export const isHype = (title) => HYPE.test(String(title))

export const CLICKBAIT_LEVELS = [
  'informational',
  'descriptive',
  'benefit-led',
  'curious',
  'bold',
  'clickbait'
]

/**
 * Warnings for the long video's or a Short's titles (the chosen one and its options) at the video's click-bait
 * level (script playbook › Titles): 0–1 may name the topic but shouldn't hype; 2 sells the benefit, no topic
 * labels; 3 (the default) also wants one option with a number or a curiosity gap; 4–5 want the chosen title
 * itself to carry one.
 */
export function titleWarnings(title, options = [], level = 3) {
  const out = []
  const all = [title, ...options].map((t) => String(t || '').trim()).filter(Boolean)
  const name = `click-bait level ${level} (${CLICKBAIT_LEVELS[level] || '?'})`
  if (level <= 1) {
    const loud = all.filter(isHype)
    if (loud.length)
      out.push(
        `${loud.map((t) => `"${t}"`).join(', ')} ${loud.length === 1 ? 'sells' : 'sell'} harder than ${name}: say plainly what the video covers (script playbook › Titles)`
      )
    return out
  }
  const labels = all.filter(isDefinitional)
  if (labels.length)
    out.push(
      `${labels.length === 1 ? 'title' : 'titles'} ${labels.map((t) => `"${t}"`).join(', ')} only ${labels.length === 1 ? 'names' : 'name'} the topic, below ${name}: lead with what the viewer gets or avoids (script playbook › Titles)`
    )
  if (level === 3 && all.length && !all.some((t) => hasNumber(t) || hasCuriosity(t)))
    out.push(
      `no title has a number or a curiosity gap, which ${name} wants: make one option concrete ("cut your API bill in half") and one curious ("the one setting that…"; script playbook › Titles)`
    )
  const chosen = all[0]
  if (level >= 4 && chosen && !hasNumber(chosen) && !hasCuriosity(chosen))
    out.push(
      `"${chosen}" has neither a number nor a curiosity gap, which ${name} wants in the title itself (script playbook › Titles)`
    )
  return out
}

// ---------- TikTok captions ----------
// From a 2026-12 sample of the 60 most-viewed posts by AI-tips accounts (EN and ES): median 287 characters (p25
// 164, p75 438) in ~4 lines, line 1 ~58 characters; very long captions (1,000+) went with weaker views. Spanish
// captions used emojis far more (82%, median 2) than English ones (37%), mostly at the start or end of line 1
// and on the save or comment ask.
export const TIKTOK = { min: 200, max: 600, target: '250–450', line1: 90 }

const EMOJI = /\p{Extended_Pictographic}/gu
export const emojiCount = (s) => (String(s).match(EMOJI) || []).length

/** Warnings for a TikTok caption: length, line 1, emojis (language-aware: `es` wants a few more). */
export function tiktokWarnings(caption, language = 'en') {
  const out = []
  const text = String(caption || '').trim()
  if (!text) return out
  const n = len(text)
  if (n < TIKTOK.min)
    out.push(
      `tiktok.caption is ${n} characters; the niche's top posts run ${TIKTOK.target}: add a sentence with the concrete fact and a save or comment ask (shorts playbook › TikTok)`
    )
  else if (n > TIKTOK.max)
    out.push(
      `tiktok.caption is ${n} characters; past ~${TIKTOK.max} the niche's captions do worse: cut it to ${TIKTOK.target}`
    )
  const line1 = text.split('\n')[0]
  if (len(line1) > TIKTOK.line1 && len(line1) <= 125)
    out.push(
      `tiktok.caption's first line is ${len(line1)} characters; TikTok shows less than Reels: keep the hook under ~70`
    )
  const lines = text.split('\n').filter((l) => l.trim() && !/^#/.test(l.trim()))
  const e = emojiCount(text)
  const es = /^es\b/i.test(String(language))
  if (!e)
    out.push(
      `tiktok.caption has no emoji: add ${es ? '2–4' : '1–3'}, at the start or end of line 1 and on the save (📌) or comment (👇) ask (shorts playbook › TikTok)`
    )
  else if (es && e < 2)
    out.push('tiktok.caption has 1 emoji; Spanish captions in the niche use 2–4 (line 1, 📌, 👇)')
  else if (e > Math.max(6, lines.length * 2))
    out.push(`tiktok.caption has ${e} emojis: keep them to line 1, the asks and list bullets`)
  return out
}
