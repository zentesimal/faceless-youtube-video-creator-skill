#!/usr/bin/env node
// The hook check (script playbook › The hook check, SKILL.md §4): a hook earns the viewer's opt-in with topic
// clarity and on-target curiosity, and four mistakes break it: delay, confusion, irrelevance, disinterest.
// Judging them is the writer's job (reading the hook alone, as someone who never saw the title); this file
// gives that reading its material, the cheap signals the words can show, and the verdicts the brief records.
//
//   node hook.mjs show <$W | a Short's folder> [--json]
//        prints the hook read alone (its first three sentences and the first slide's words), the promise it
//        must keep, the signals for each check, the four questions, and the brief's `## Hook check` if any.
//
// The block brief.md carries, after the outline (labels in English, whatever the video's language):
//
//   ## Hook check
//
//   - **First sentence:** "Nobody recorded this video."
//   - **Delay:** pass: the topic (a video nobody recorded) is in sentence 1
//   - **Confusion:** pass: one reading, everyday words
//   - **Irrelevance:** pass: "you" in sentence 2, a pain they have
//   - **Disinterest:** pass: implied contrast (a camera and a weekend, against one sentence)
//
// A verdict is pass, fail or traded (a deliberate trade-off; the reason says why). script-stats.mjs warns on
// the signals (long videos and Shorts), and, when the video has a brief, on a check that is missing or failed
// and on a first sentence that changed after the check.
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readOutline } from './outline.mjs'

export const CHECKS = ['delay', 'confusion', 'irrelevance', 'disinterest']
export const QUESTIONS = {
  delay: 'Does the first sentence name the topic, in about 15 words (≈ 5 s)?',
  confusion:
    'Could the first sentences be understood another way? Would a viewer at this level know every word?',
  irrelevance:
    'Does the viewer see themselves in it: "you" by sentence 2, and a pain they already have?',
  disinterest:
    'Is there a gap between what they believe or do now (A) and what the video shows (B), stated or implied?'
}
// the first sentence names the topic in about 5 s at the voice's rate (≈ 185 words a minute)
export const FIRST_SENTENCE_WORDS = 15

const straight = (s) => String(s ?? '').replace(/[’‘]/g, "'")
const wordCount = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

// Openings that warm up instead of naming the topic ("Picture this.", "Here's the strange part."). Only what
// carries no topic by itself: "Today we…" and "Imagine your…" usually name one, so they aren't here.
const WARMUP = {
  en: /^(picture this|imagine this|here's the (strange|crazy|wild|weird|funny|surprising) (part|thing)|here's the thing|let me tell you|you won't believe|what if i told you|in (this|today's) video|welcome (back|to)|(hey|hi) (guys|everyone|there|folks)|before we (start|begin|get started)|this is (one of )?the (craziest|wildest|most insane|most incredible))\b/i,
  es: /^(imagina esto|imag[ií]nate esto|te cuento algo|d[eé]jame contarte|no te vas a creer|en (este|el) v[ií]deo|bienvenid[oa]s?|hola a todos|hola,? (chicos|amigos|gente)|antes de empezar|esto es (lo|una de las cosas) m[aá]s (loc|incre[ií]bl))/iu
}
// Pronouns and possessives only: Spanish often drops the pronoun ("pregunté"), so a first-person verb alone
// isn't caught. The signal is "I or we, and no you", not "I" by itself: a first-person test is fine as proof
// once the viewer is in the sentence.
const ME = {
  en: /\b(i|i'm|i've|i'd|i'll|me|my|mine|myself|we|we're|we've|we'd|we'll|us|our|ours)\b/i,
  es: /(^|[^\p{L}])(yo|me|mi|mis|m[ií]os?|m[ií]as?|nosotr[oa]s|nuestr[oa]s?|nos|he|hemos)(?=[^\p{L}]|$)/iu
}
const YOU = {
  en: /\b(you|you're|you've|you'd|you'll|your|yours|yourself)\b/i,
  es: /(^|[^\p{L}])(t[uú]|te|ti|tus|tuy[oa]s?|contigo|usted|ustedes|vosotr[oa]s|os|vuestr[oa]s?)(?=[^\p{L}]|$)/iu
}
// a passive with its agent ("was dropped by the model"): the subject comes last and the sentence reads backwards
const PASSIVE = {
  en: /\b(is|are|was|were|been|being|be|gets|got|get)\s+(\w+ed|\w+en|made|done|seen|given|taken|written|built|sent|told|kept|lost|left|found|shown|bought|caught|held|paid|read|run|said|sold|taught|thought|won)\s+by\b/i,
  es: /(^|[^\p{L}])(es|son|fue|fueron|era|eran|ha sido|han sido|ser[aá]n?)\s+\p{L}+(ad|id)(o|a|os|as)\s+por(?=[^\p{L}]|$)/iu
}
const lang = (language) => (/^es/i.test(String(language ?? '')) ? 'es' : 'en')

/** Text split into sentences (on . ! ? …), karaoke `**marks**` dropped. */
export function sentences(text) {
  const clean = straight(text).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
  return (clean.match(/[^.!?…]+(?:[.!?…]+["'»”)]*|$)/g) || []).map((s) => s.trim()).filter(Boolean)
}

/** The hook's first `n` sentences, from its spoken lines. */
export const hookSentences = (lines, n = 3) => sentences((lines || []).join(' ')).slice(0, n)

// the words a slide puts on screen (its text fields), '' when it shows none
const TEXT_KEYS = [
  'text',
  'title',
  'sub',
  'caption',
  'label',
  'word',
  'headline',
  'quote',
  'number'
]
export function slideWords(spec) {
  if (!spec || typeof spec !== 'object') return ''
  const out = []
  for (const k of TEXT_KEYS)
    if (typeof spec[k] === 'string' || typeof spec[k] === 'number') out.push(String(spec[k]))
  for (const k of ['points', 'items', 'cards'])
    for (const p of [].concat(spec[k] ?? []))
      out.push(typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : '')
  return out.join(' ').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * What the words can show about the four checks, before anyone judges them: a list of {check, msg}.
 * `sentences` are the hook's first sentences; `firstSlide` its first SLIDE cue; `short` for a Short (its
 * first line's length is checked by script-stats already).
 */
export function hookSignals({
  sentences: said = [],
  language,
  short = false,
  firstSlide = null
} = {}) {
  const L = lang(language)
  const out = []
  const quote = (s) => `"${s.length > 70 ? s.slice(0, 67) + '…' : s}"`
  said.slice(0, 3).forEach((s, i) => {
    if (WARMUP[L].test(straight(s).replace(/^[¿¡"'«“]+/, '')))
      out.push({
        check: 'delay',
        msg: `sentence ${i + 1} ${quote(s)} is a warm-up: cut it, and open on the line that names the topic`
      })
  })
  const first = said[0] ? wordCount(said[0]) : 0
  if (!short && first > FIRST_SENTENCE_WORDS)
    out.push({
      check: 'delay',
      msg: `the first sentence is ${first} words (≈ ${Math.round((first / 185) * 60)} s): name the topic in about ${FIRST_SENTENCE_WORDS} (≈ 5 s), then carry on`
    })
  if (
    firstSlide &&
    ['scene', 'illustration', 'image'].includes(firstSlide.layout) &&
    !slideWords(firstSlide)
  )
    out.push({
      check: 'delay',
      msg: `the first slide (${firstSlide.layout}) shows no words: there's no face to carry the opening, so give it a line that names the topic or the contrast (feed previews often play muted)`
    })
  const two = straight(said.slice(0, 2).join(' '))
  if (two && ME[L].test(two) && !YOU[L].test(two))
    out.push({
      check: 'irrelevance',
      msg: `the first two sentences say "I" or "we" and never "you": bring the viewer in by sentence 2 ("If you…", "Your…"), and keep your test as the proof`
    })
  const passive = said.slice(0, 2).find((s) => PASSIVE[L].test(straight(s)))
  if (passive)
    out.push({
      check: 'confusion',
      msg: `${quote(passive)} is passive: put the one who acts first ("the model dropped it", not "it was dropped by the model")`
    })
  return out
}

// ---------- the brief's `## Hook check` ----------
const FIELD = /^\s*[-*]\s+\*\*([A-Za-z][A-Za-z ]*?):\*\*\s*(.*)$/
const unquote = (s) =>
  String(s ?? '')
    .trim()
    .replace(/^["'“”«»]+|["'“”«»]+$/g, '')
    .trim()
/** "pass: why" → {verdict: 'pass', reason: 'why'}; ✓ / ✗ count as pass / fail; anything else is 'unknown'. */
function verdictOf(v) {
  const m = String(v)
    .trim()
    .match(/^([^\s:,.—–-]+)[\s:,.—–-]*(.*)$/u)
  const word = (m?.[1] || '').toLowerCase()
  const verdict = ['pass', '✓', '✅'].includes(word)
    ? 'pass'
    : ['fail', '✗', '❌'].includes(word)
      ? 'fail'
      : word === 'traded'
        ? 'traded'
        : 'unknown'
  return { verdict, reason: (m?.[2] || '').trim() }
}

/** The `## Hook check` section of a brief, parsed. found = false when the brief has none. */
export function parseHookCheck(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  const start = lines.findIndex((l) => /^##\s+Hook check\s*$/i.test(l.trim()))
  const out = { found: start >= 0, first: '', checks: {} }
  if (start < 0) return out
  for (let i = start + 1; i < lines.length && !/^#{1,2}\s/.test(lines[i]); i++) {
    const f = lines[i].match(FIELD)
    if (!f) continue
    const key = f[1].trim().toLowerCase()
    if (key === 'first sentence') out.first = unquote(f[2])
    else if (CHECKS.includes(key)) out.checks[key] = verdictOf(f[2])
  }
  return out
}

/** The hook check of a video folder: { brief: true/false, ...parseHookCheck }. */
export function readHookCheck(dir) {
  const file = join(dir, 'brief.md')
  if (!existsSync(file)) return { brief: false, ...parseHookCheck('') }
  return { brief: true, file, ...parseHookCheck(readFileSync(file, 'utf8')) }
}

const norm = (s) =>
  straight(unquote(s))
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
/** Two versions of a sentence are the same line, ignoring case, punctuation and quotes. */
export const sameSentence = (a, b) => norm(a) === norm(b)

/** What the brief's hook check still lacks for the script's first sentence (plain sentences; empty = done). */
export function hookCheckWarnings(hc, firstSentence) {
  if (!hc.found)
    return [
      'brief.md has no "## Hook check": read the hook alone and judge it on the four checks (delay, confusion, irrelevance, disinterest), then record them (SKILL.md §4; `hook.mjs show <$W>`)'
    ]
  const out = []
  for (const c of CHECKS) {
    const v = hc.checks[c]
    if (!v) out.push(`the hook check has no **${c[0].toUpperCase() + c.slice(1)}:** verdict`)
    else if (v.verdict === 'fail')
      out.push(
        `the hook check failed on ${c}${v.reason ? ` (${v.reason})` : ''}: rewrite the hook and check it again, or mark it "traded" with the reason`
      )
    else if (v.verdict === 'unknown')
      out.push(`the hook check's ${c} verdict should start with pass, fail or traded`)
  }
  if (!hc.first) out.push('the hook check has no **First sentence:** (the line it judged)')
  else if (firstSentence && !sameSentence(hc.first, firstSentence))
    out.push(
      `the hook now opens with "${firstSentence}", but the check judged "${hc.first}": check the new one`
    )
  return out
}

// ---------- reading a folder's hook (for `show`) ----------
/** The hook of $W (or a Short's folder): its spoken lines, its first SLIDE cue, the language and the format. */
export function readHook(dir) {
  const file = join(dir, 'script.md')
  if (!existsSync(file)) return null
  let style = {}
  try {
    if (existsSync(join(dir, 'style.json')))
      style = JSON.parse(readFileSync(join(dir, 'style.json'), 'utf8'))
  } catch {}
  const spoken = []
  let firstSlide = null
  let inHook = false
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim()
    const h = line.match(/^##\s*\[([A-Z ]+?)(?:\s+\d+)?\]/)
    if (h) {
      if (inHook) break
      inHook = h[1].trim() === 'HOOK'
      continue
    }
    if (!inHook || !line || line.startsWith('#') || line.startsWith('<!--')) continue
    if (line.startsWith('>')) {
      const m = line.match(/^>\s*SLIDE\s+(\{.*\})\s*$/)
      if (m && !firstSlide && !spoken.length)
        try {
          firstSlide = JSON.parse(m[1])
        } catch {}
      continue
    }
    spoken.push(line)
  }
  return {
    spoken,
    firstSlide,
    language: style.language,
    short: style.format === 'short',
    level: style.level
  }
}

// ---------- CLI ----------
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const [cmd, dirArg] = args
  if (cmd !== 'show' || !dirArg) {
    console.error('usage: hook.mjs show <$W | a Short folder> [--json]')
    process.exit(1)
  }
  const dir = resolve(dirArg)
  const hook = readHook(dir)
  if (!hook) {
    console.error(`hook: no script.md in ${dir}`)
    process.exit(2)
  }
  if (!hook.spoken.length) {
    console.error(`hook: ${join(dir, 'script.md')} has no spoken line under ## [HOOK]`)
    process.exit(2)
  }
  const said = hookSentences(hook.spoken)
  const signals = hookSignals({
    sentences: said,
    language: hook.language,
    short: hook.short,
    firstSlide: hook.firstSlide
  })
  const outline = readOutline(dir)
  const hc = readHookCheck(dir)
  const pending = hc.brief ? hookCheckWarnings(hc, said[0]) : []
  if (args.includes('--json')) {
    console.log(
      JSON.stringify(
        {
          sentences: said,
          firstSlide: hook.firstSlide
            ? { layout: hook.firstSlide.layout || null, words: slideWords(hook.firstSlide) }
            : null,
          promise: outline.promise || null,
          signals,
          check: hc.found ? { first: hc.first, checks: hc.checks } : null,
          pending
        },
        null,
        2
      )
    )
    process.exit(0)
  }
  console.log('The hook, read alone (as someone who never saw the title or the thumbnail):')
  said.forEach((s, i) => console.log(`  ${i + 1}. ${s}`))
  if (hook.firstSlide)
    console.log(
      `  first slide: ${hook.firstSlide.layout || '?'}, ${slideWords(hook.firstSlide) ? `"${slideWords(hook.firstSlide)}"` : 'no words'}`
    )
  if (outline.promise) console.log(`  the promise it keeps: ${outline.promise}`)
  if (hook.level !== undefined && hook.level !== null) console.log(`  viewer level: ${hook.level}`)
  console.log('\nSignals (cheap, from the words; the judgement is yours):')
  if (!signals.length) console.log('  none')
  for (const s of signals) console.log(`  ${s.check}: ${s.msg}`)
  console.log(
    '\nAnswer each with pass, fail or traded, and the reason (script playbook › The hook check):'
  )
  for (const c of CHECKS)
    console.log(`  ${(c[0].toUpperCase() + c.slice(1)).padEnd(12)} ${QUESTIONS[c]}`)
  if (hc.brief) {
    console.log('\nbrief.md › ## Hook check:')
    if (hc.found) {
      console.log(`  First sentence  ${hc.first || '—'}`)
      for (const c of CHECKS) {
        const v = hc.checks[c]
        console.log(
          `  ${(c[0].toUpperCase() + c.slice(1)).padEnd(15)} ${v ? `${v.verdict}${v.reason ? `: ${v.reason}` : ''}` : '—'}`
        )
      }
    }
    for (const p of pending) console.warn('pending: ' + p)
  }
}
