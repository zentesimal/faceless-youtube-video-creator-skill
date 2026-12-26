// The one reader of script.md. It decides nothing: each caller words its own problems. The browser loads it too, so
// neither this file nor tones.mjs may import anything from Node.
import { parseTone } from './tones.mjs'

const SECTION = /^##\s*\[([A-Z ]+?)(?:\s+(\d+))?\]\s*(.*)$/

/**
 * Reads the text of a script.md. Everything returned is plain data (JSON.stringify works on it), and sections and
 * slides are referred to by their index:
 *
 * - `sections`: `{tag, n, title, line}`: `## [IDEA 2] Show an example` is `{tag: 'IDEA', n: 2, title: 'Show an example'}`.
 * - `slides`: `{section, line, spec, error, say, beats}`. `spec` is the cue's JSON; a broken cue still starts its slide,
 *   with `spec: null` and the reason in `error`. `say` holds its spoken lines, `{line, text, tone}`; `beats` the
 *   indexes in `say` that a `> BEAT` follows.
 * - `lines`: every line that counts, in order: `{kind, line, text, section, slide}`. `text` has no `> `, and `slide` is
 *   null before a section's first SLIDE cue. Kinds:
 *     `section`
 *     `say`      a spoken line, with its `tone` (or null)
 *     `slide`    a `> SLIDE …` cue
 *     `tone`     a `> TONE …` cue: `tone` is its name ('' when unknown). `spoken` says whether a spoken line took it;
 *                `replaced`, that another TONE came first
 *     `beat`     a `> BEAT` cue; `spoken` says whether it follows a spoken line of its slide
 *     `comment`  a `> COMMENT` cue
 *     `cue`      any other `>` line (CHANNEL, SUBSCRIBE, DEMO (5s), VISUAL: …)
 *
 * Blank lines, other headings, `<!--` lines and anything before the first section don't count.
 */
export function readScript(md) {
  const sections = []
  const slides = []
  const lines = []
  let section = null
  let slide = null
  let tone = null

  String(md ?? '')
    .split('\n')
    .forEach((raw, i) => {
      const line = i + 1
      const row = raw.trim()
      const head = row.match(SECTION)
      if (head) {
        section = sections.length
        slide = null
        tone = null
        const [, tag, n, title] = head
        sections.push({ tag: tag.trim(), n: n ? Number(n) : null, title: title.trim(), line })
        lines.push({ kind: 'section', line, text: row, section, slide })
        return
      }
      if (section === null || !row || row.startsWith('#') || row.startsWith('<!--')) return

      if (!row.startsWith('>')) {
        const name = tone?.tone ?? null
        if (tone) tone.spoken = true
        tone = null
        if (slide !== null) slides[slide].say.push({ line, text: row, tone: name })
        lines.push({ kind: 'say', line, text: row, section, slide, tone: name })
        return
      }

      const text = row.replace(/^>\s*/, '')
      const cue = { kind: 'cue', line, text, section, slide }
      lines.push(cue)
      const json = text.match(/^SLIDE\b\s*(.*)$/)
      const toned = parseTone(text)
      if (json) {
        slides.push({ section, line, ...readSpec(json[1]), say: [], beats: [] })
        slide = slides.length - 1
        Object.assign(cue, { kind: 'slide', slide })
      } else if (toned !== null) {
        Object.assign(cue, { kind: 'tone', tone: toned, spoken: false, replaced: false })
        if (toned) {
          if (tone) tone.replaced = true
          tone = cue
        }
      } else if (/^BEAT$/i.test(text)) {
        const said = slide === null ? 0 : slides[slide].say.length
        if (said) slides[slide].beats.push(said - 1)
        Object.assign(cue, { kind: 'beat', spoken: said > 0 })
      } else if (/^COMMENT$/i.test(text)) cue.kind = 'comment'
    })
  return { sections, slides, lines }
}

function readSpec(json) {
  try {
    const spec = JSON.parse(json)
    if (spec && typeof spec === 'object' && !Array.isArray(spec)) return { spec, error: null }
    return { spec: null, error: 'it must be a {…} object' }
  } catch (e) {
    return { spec: null, error: e.message }
  }
}
