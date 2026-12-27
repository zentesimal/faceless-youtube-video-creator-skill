import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SCRIPT_SKIP = ['Title and description', 'Titles', 'Pinned comment']
const VIDEO_KEEP = [
  'How slides attach to the script',
  'Layouts',
  'Pace',
  'Pictures',
  'Product screens',
  'Story teller mode',
  'Diagrams',
  'Illustrated worlds',
  'Animation',
  'Overlays and pins',
  'Subscribe and end screen',
  'Rules'
]
const CLAUDE_CODE_ONLY = /AskUserQuestion|SendUserFile/

export function splitSections(text) {
  const out = [{ heading: '', lines: [] }]
  let fence = false
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    if (!fence && /^## /.test(line)) out.push({ heading: line.slice(3).trim(), lines: [line] })
    else out.at(-1).lines.push(line)
  }
  return out.map((s) => ({ heading: s.heading, text: s.lines.join('\n').trim() }))
}

export function forApi(text) {
  return text
    .split('\n')
    .filter((line) => !CLAUDE_CODE_ONLY.test(line))
    .join('\n')
    .replaceAll('${CLAUDE_SKILL_DIR}/', '')
}

const startsWithAny = (heading, list) => list.some((h) => heading.startsWith(h))

export function skillStep(text, from, to) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((l) => l.startsWith(from))
  if (start < 0) return ''
  const end = lines.findIndex((l, i) => i > start && l.startsWith(to))
  return lines
    .slice(start, end < 0 ? undefined : end)
    .join('\n')
    .trim()
}

export function readPlaybooks(skillDir) {
  const ref = (name) => readFileSync(join(skillDir, 'references', name), 'utf8')
  const script = splitSections(ref('script-playbook.md')).filter(
    (s) => !startsWithAny(s.heading, SCRIPT_SKIP)
  )
  const video = splitSections(ref('video-playbook.md')).filter(
    (s, i) => i === 0 || startsWithAny(s.heading, VIDEO_KEEP)
  )
  const step4 = skillStep(
    readFileSync(join(skillDir, 'SKILL.md'), 'utf8'),
    '### 4. Script',
    '### 5.'
  )
  const joinSections = (sections) => sections.map((s) => s.text).join('\n\n')
  return {
    step4: forApi(step4),
    script: forApi(joinSections(script)),
    video: forApi(joinSections(video))
  }
}
