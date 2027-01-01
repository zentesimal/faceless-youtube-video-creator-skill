#!/usr/bin/env node
// The outline checkpoint (SKILL.md §3b): the `## Outline` block at the top of $W/brief.md, shown to the user and
// approved before the script is written, while changing the ideas, the proof or the order still costs nothing.
//
//   node outline.mjs show <$W> [--json]
//        prints the outline (promise, hook opening, the ideas in order with their proof and catch, where the mid
//        hook goes, the summary form, approved or pending) and what's missing from it. Exit 2 = no outline.
//   node outline.mjs approve <$W> [--how asked|autopilot]
//        writes today's date on the outline's **Approved:** line (`2026-12-05 (asked)`), once the user says go
//        (or, in autopilot, once you've shown it in your message). Re-run it after a change the user approved.
//   node outline.mjs set <$W> --fields '<json>' [--json]
//        writes the outline from fields (promise, hook or {opening, first, contrast}, ideas as lines or
//        {title, claim, proof, catch}, midHook or {after, tease}, summary); the fields left out keep their value.
//        The **Approved:** line goes back to pending. Creates brief.md when there is none. Exit 2 = bad fields.
//
// The block brief.md carries (labels in English, whatever the video's language; the checker reads them):
//
//   ## Outline
//
//   - **Promise:** the one sentence the hook, title and thumbnails keep
//   - **Hook:** result: "the first sentence, as the voice says it" · contrast: what they believe or do now → what the video shows
//   - **Ideas:**
//     1. Working chapter title: the claim · proof: the real artifact on screen · catch: the honest limit
//     2. …
//   - **Mid hook:** after idea 2: the tease
//   - **Summary:** checklist
//   - **Approved:** pending
//
// script-stats.mjs reads the same block: a script whose outline is still pending fails in checkpoints and
// hands-on (not in autopilot), and a script whose ideas or mid hook moved away from the outline warns.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const FIELD = /^\s*[-*]\s+\*\*([A-Za-z][A-Za-z ]*?):\*\*\s*(.*)$/
const ITEM = /^\s*(\d+)[.)]\s+(.+)$/
const HOWS = ['asked', 'autopilot']

// The `## Outline` section of a brief, parsed. found = false when the brief has none.
export function parseOutline(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  const start = lines.findIndex((l) => /^##\s+Outline\s*$/i.test(l.trim()))
  const out = {
    found: start >= 0,
    promise: '',
    hook: '',
    hookFirst: '',
    contrast: false,
    ideas: [],
    midAfter: null,
    midHook: '',
    summary: '',
    approved: null,
    how: null,
    start,
    end: start
  }
  if (start < 0) return out
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++)
    if (/^#{1,2}\s/.test(lines[i])) {
      end = i
      break
    }
  out.end = end
  let field = null
  for (let i = start + 1; i < end; i++) {
    const l = lines[i]
    const f = l.match(FIELD)
    if (f) {
      field = f[1].trim().toLowerCase()
      const v = f[2].trim()
      if (field === 'promise') out.promise = v
      else if (field === 'hook') {
        out.hook = v
        out.hookFirst = (v.match(/["“«](.+?)["”»](?=\s*(?:·|$))/) || [])[1]?.trim() || ''
        out.contrast = /\bcontrast\s*:/i.test(v)
      } else if (field === 'summary') out.summary = v
      else if (field === 'mid hook') {
        out.midHook = v
        const n = v.match(/after\s+idea\s+(\d+)/i)
        out.midAfter = n ? Number(n[1]) : null
      } else if (field === 'approved') {
        const m = v.match(/^(\d{4}-\d{2}-\d{2})(?:\s*\(([\w-]+)\))?/)
        out.approved = m ? m[1] : null
        out.how = m ? m[2] || null : null
        out.approvedLine = i
      }
      continue
    }
    const it = l.match(ITEM)
    if (it && field === 'ideas') {
      const text = it[2].trim()
      const title = text.split(/:\s|\s[—–]\s/)[0].trim()
      out.ideas.push({
        n: Number(it[1]),
        title,
        text,
        proof: /\bproof\s*:/i.test(text),
        catch: /\bcatch\s*:/i.test(text)
      })
    }
  }
  return out
}

// What a shown outline still lacks (a list of plain sentences; empty = complete).
export function outlineGaps(o) {
  if (!o.found) return ['no "## Outline" section in brief.md']
  const gaps = []
  if (!o.promise)
    gaps.push('no **Promise:** (the one sentence the hook, title and thumbnails keep)')
  if (!o.hook) gaps.push('no **Hook:** (which opening, and what the first seconds show)')
  else {
    if (!o.hookFirst)
      gaps.push(
        '**Hook:** has no first sentence in quotes (the line the video opens on; script playbook › The hook check)'
      )
    if (!o.contrast)
      gaps.push(
        '**Hook:** has no "contrast:" (what the viewer believes or does now → what the video shows)'
      )
  }
  if (o.ideas.length < 2)
    gaps.push(
      `${o.ideas.length} idea${o.ideas.length === 1 ? '' : 's'} under **Ideas:** (a long video needs 2–5)`
    )
  o.ideas.forEach((idea, i) => {
    if (idea.n !== i + 1) gaps.push(`ideas are not numbered 1..${o.ideas.length} in order`)
    if (!idea.proof) gaps.push(`idea ${idea.n} has no "proof:" (the real artifact on screen)`)
    if (!idea.catch) gaps.push(`idea ${idea.n} has no "catch:" (the honest limit)`)
  })
  if (!o.midHook) gaps.push('no **Mid hook:** ("after idea N: the tease")')
  else if (o.midAfter === null)
    gaps.push('**Mid hook:** should say where it goes ("after idea 2: …")')
  else if (o.midAfter < 1 || o.midAfter >= o.ideas.length)
    gaps.push(
      `the mid hook goes after idea ${o.midAfter}, but it must sit between ideas (after 1 to ${Math.max(1, o.ideas.length - 1)})`
    )
  if (!o.summary) gaps.push('no **Summary:** (the summary form)')
  return gaps
}

// The outline of a video folder: { brief: true/false, ...parseOutline }.
export function readOutline(dir) {
  const file = join(dir, 'brief.md')
  if (!existsSync(file)) return { brief: false, ...parseOutline('') }
  return { brief: true, file, ...parseOutline(readFileSync(file, 'utf8')) }
}

const oneLine = (v) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()

export function parseIdea(text) {
  const [head = '', ...parts] = oneLine(text).split(/\s+·\s+/)
  const m = head.match(/^(.*?)(?::\s|\s[—–]\s)(.*)$/)
  const idea = {
    title: m ? m[1].trim() : head,
    claim: m ? m[2].trim() : '',
    proof: '',
    catch: '',
    extra: []
  }
  for (const part of parts) {
    const k = part.match(/^(proof|catch)\s*:\s*(.*)$/i)
    if (k) idea[k[1].toLowerCase()] = k[2].trim()
    else idea.extra.push(part)
  }
  return idea
}

export function formatIdea(idea) {
  if (typeof idea === 'string') return oneLine(idea)
  const head = oneLine(idea.claim)
    ? `${oneLine(idea.title)}: ${oneLine(idea.claim)}`
    : oneLine(idea.title)
  return [
    head,
    ...(oneLine(idea.proof) ? [`proof: ${oneLine(idea.proof)}`] : []),
    ...(oneLine(idea.catch) ? [`catch: ${oneLine(idea.catch)}`] : []),
    ...(idea.extra ?? []).map(oneLine).filter(Boolean)
  ].join(' · ')
}

export function parseHook(text) {
  const t = oneLine(text)
  const opening = (t.match(/^([a-z][\w -]*?):\s/i) || [])[1]?.trim() || ''
  const first = (t.match(/["“«](.+?)["”»](?=\s*(?:·|$))/) || [])[1]?.trim() || ''
  const contrast = (t.match(/\bcontrast\s*:\s*(.*)$/i) || [])[1]?.trim() || ''
  return { opening, first, contrast }
}

export function formatHook(hook) {
  if (typeof hook === 'string') return oneLine(hook)
  const first = oneLine(hook.first).replace(/^["“«]|["”»]$/g, '')
  const head = [oneLine(hook.opening), first ? `"${first}"` : ''].filter(Boolean).join(': ')
  return [head, ...(oneLine(hook.contrast) ? [`contrast: ${oneLine(hook.contrast)}`] : [])]
    .filter(Boolean)
    .join(' · ')
}

export function parseMidHook(text) {
  const t = oneLine(text)
  const m = t.match(/^after\s+idea\s+(\d+)\s*:?\s*(.*)$/i)
  return m ? { after: Number(m[1]), tease: m[2].trim() } : { after: null, tease: t }
}

export function formatMidHook(mid) {
  if (typeof mid === 'string') return oneLine(mid)
  const tease = oneLine(mid.tease)
  return mid.after ? `after idea ${mid.after}: ${tease}` : tease
}

export function formatOutline({
  promise,
  hook,
  ideas = [],
  midHook,
  summary,
  approved = 'pending'
}) {
  return [
    '## Outline',
    '',
    `- **Promise:** ${oneLine(promise)}`,
    `- **Hook:** ${formatHook(hook ?? '')}`,
    '- **Ideas:**',
    ...ideas.map((idea, i) => `  ${i + 1}. ${formatIdea(idea)}`),
    `- **Mid hook:** ${formatMidHook(midHook ?? '')}`,
    `- **Summary:** ${oneLine(summary)}`,
    `- **Approved:** ${approved}`
  ].join('\n')
}

const FIELDS = ['promise', 'hook', 'ideas', 'midHook', 'summary']

export function setOutline(brief, fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields))
    throw new Error('the fields must be an object')
  const unknown = Object.keys(fields).filter((k) => !FIELDS.includes(k))
  if (unknown.length)
    throw new Error(`unknown field ${unknown.join(', ')} (use ${FIELDS.join(', ')})`)
  if (fields.ideas !== undefined && !Array.isArray(fields.ideas))
    throw new Error('ideas must be a list')
  const text = String(brief ?? '')
  const o = parseOutline(text)
  const block = formatOutline({
    promise: fields.promise ?? o.promise,
    hook: fields.hook ?? o.hook,
    ideas: fields.ideas ?? o.ideas.map((idea) => idea.text),
    midHook: fields.midHook ?? o.midHook,
    summary: fields.summary ?? o.summary
  })
  const lines = text.split(/\r?\n/)
  if (o.found) {
    lines.splice(o.start, o.end - o.start, ...block.split('\n'), '')
    return (
      lines
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trimEnd() + '\n'
    )
  }
  const rest = text.trim()
  return `${block}\n${rest ? `\n${rest}\n` : ''}`
}

// ---------- CLI ----------
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const [cmd, dirArg] = args
  const flag = (name, d) => {
    const i = args.indexOf(name)
    return i < 0 ? d : (args[i + 1] ?? d)
  }
  const stop = (m, code = 2) => {
    console.error('outline: ' + m)
    process.exit(code)
  }
  if (!['show', 'approve', 'set'].includes(cmd) || !dirArg)
    stop(
      "usage: outline.mjs show <$W> [--json] · outline.mjs approve <$W> [--how asked|autopilot] · outline.mjs set <$W> --fields '<json>' [--json]",
      1
    )
  const dir = resolve(dirArg)
  if (cmd === 'set') {
    if (!existsSync(dir)) stop(`no folder ${dir}`)
    const raw = flag('--fields', null)
    if (!raw) stop("set needs --fields '<json>'", 1)
    let fields
    try {
      fields = JSON.parse(raw)
    } catch (e) {
      stop(`--fields is not JSON: ${e.message}`)
    }
    const file = join(dir, 'brief.md')
    let next
    try {
      next = setOutline(existsSync(file) ? readFileSync(file, 'utf8') : '', fields)
    } catch (e) {
      stop(e.message)
    }
    writeFileSync(file, next)
    const o = readOutline(dir)
    const gaps = outlineGaps(o)
    if (args.includes('--json')) {
      const { start, end, approvedLine, ...rest } = o
      console.log(JSON.stringify({ ...rest, gaps }, null, 2))
    } else {
      console.log(`outline written to ${file} (approval back to pending)`)
      for (const g of gaps) console.warn('missing: ' + g)
    }
    process.exit(0)
  }
  const o = readOutline(dir)
  if (!o.brief) stop(`no brief.md in ${dir}: write the brief first (SKILL.md §3)`)
  if (!o.found)
    stop(`${o.file} has no "## Outline" section: add it at the top of the brief (SKILL.md §3)`)

  if (cmd === 'show') {
    const gaps = outlineGaps(o)
    if (args.includes('--json')) {
      const { start, end, approvedLine, ...rest } = o
      console.log(JSON.stringify({ ...rest, gaps }, null, 2))
      process.exit(0)
    }
    console.log(`Promise   ${o.promise || '—'}`)
    console.log(`Hook      ${o.hook || '—'}`)
    o.ideas.forEach((idea) => {
      console.log(`Idea ${idea.n}    ${idea.text}`)
      if (o.midAfter === idea.n) console.log(`Mid hook  ${o.midHook}`)
    })
    if (o.midHook && !o.ideas.some((idea) => idea.n === o.midAfter))
      console.log(`Mid hook  ${o.midHook}`)
    console.log(`Summary   ${o.summary || '—'}`)
    console.log(
      `Approved  ${o.approved ? `${o.approved}${o.how ? ` (${o.how})` : ''}` : 'pending'}`
    )
    for (const g of gaps) console.warn('missing: ' + g)
    process.exit(0)
  }

  // approve
  const how = flag('--how', 'asked')
  if (!HOWS.includes(how)) stop(`--how must be ${HOWS.join(' or ')}, got ${how}`)
  const gaps = outlineGaps(o)
  if (gaps.length) stop(`the outline isn't complete yet:\n  - ${gaps.join('\n  - ')}`)
  const raw = readFileSync(o.file, 'utf8')
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  const lines = raw.split(/\r?\n/)
  const today = new Date().toISOString().slice(0, 10)
  const line = `- **Approved:** ${today} (${how})`
  if (o.approvedLine !== undefined) lines[o.approvedLine] = line
  else {
    // after the outline's last non-empty line
    let at = o.end
    while (at > o.start + 1 && !lines[at - 1].trim()) at--
    lines.splice(at, 0, line)
  }
  writeFileSync(o.file, lines.join(eol))
  console.log(`outline approved: ${today} (${how}) in ${o.file}`)
}
