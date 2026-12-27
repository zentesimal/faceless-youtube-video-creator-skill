// The `--jsonl` option of render-video, script-stats, render-thumbnails, youtube-meta, gen-images and setup-check: standard output
// carries one JSON object per line (../references/json-lines.md) and the text for a person goes to standard error.
// Without the option these functions print the text they are given, or nothing.
import { writeSync } from 'node:fs'
import { format } from 'node:util'
import { KNOWN, env } from './env.mjs'

const at = process.argv.indexOf('--jsonl', 2)
export const JSONL = at > 0
// taken out, so a script finds its folder wherever `--jsonl` was
if (JSONL) process.argv.splice(at, 1)

/** Standard output for a child process: never ours when it carries JSON. */
export const CHILD_OUT = JSONL ? 2 : 'inherit'

export const CANCELLED =
  'cancelled: stopped before the end; run it again to go on, what was finished is kept'

let keys = null
function mask(text) {
  keys ??= Object.keys(KNOWN)
    .filter((name) => name.endsWith('_KEY'))
    .map((name) => env(name, process.argv[2]))
    // a placeholder such as "x" would be masked inside file paths
    .filter((key) => key?.length >= 8)
  return keys.reduce((t, key) => t.split(key).join('***'), text)
}

// written synchronously: process.exit() can drop what process.stdout still has queued
function emit(type, fields) {
  if (!JSONL) return
  const safe = (_, v) => (typeof v === 'string' ? mask(v) : v)
  let rest = Buffer.from(JSON.stringify({ type, ...fields }, safe) + '\n')
  while (rest.length)
    try {
      rest = rest.subarray(writeSync(1, rest))
    } catch (e) {
      if (e.code === 'EPIPE') return
      if (e.code !== 'EAGAIN') throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)
    }
}
const toStderr = (...a) => process.stderr.write(mask(format(...a)) + '\n')

const LABEL =
  /^(?:(?:warning|PROBLEM|note)\b:?|(?:render-video|script-stats|render-thumbnails|youtube-meta):)\s*/
function tell(type, text, where) {
  toStderr(text)
  let message = text.trim().replace(LABEL, '')
  // the place goes in the fields: "[s004, line 12]: …" and "line 12: …" lose it, "line 12 has …" is a sentence
  if (where)
    message = message.replace(/^(?:\[[^\]]*\]:?\s*)?(?:(?:slide|variant|thumbnail) \S+: )?/, '')
  const line = message.match(/^(?:script )?line (\d+)\b(?:: )?/)
  if (line?.[0].endsWith(': ')) message = message.slice(line[0].length)
  emit(type, { message, ...(line ? { line: Number(line[1]) } : {}), ...where })
}

/** Something to fix, or that needs a look; `where` is any of {slide, line, variant}. */
export const problem = JSONL ? (t, where) => tell('problem', t, where) : (t) => console.error(t)
export const warning = JSONL ? (t, where) => tell('warning', t, where) : (t) => console.warn(t)
/** Closing advice, once every problem is out. */
export const note = JSONL ? toStderr : (t) => console.error(t)

let current = {}
/** A step starts; `total` is how many times `progress` will be called in it. */
export function stage(name, total) {
  current = { stage: name, done: 0, total }
  emit('stage', { stage: name, total })
}
export function progress(where) {
  current.done++
  emit('progress', { ...current, ...where })
}
/** A finished file. */
export const wrote = (kind, path, where) => emit('file', { kind, path, ...where })

if (JSONL) {
  console.log = toStderr
  console.warn = (...a) => tell('warning', format(...a))
  console.error = (...a) => tell('problem', format(...a))
  let cancelled = false
  const cancel = () => {
    if (cancelled) return
    cancelled = true
    emit('problem', { message: CANCELLED })
    process.exit(1)
  }
  process.on('SIGTERM', cancel)
  process.on('SIGHUP', cancel)
  const crash = (e) =>
    setTimeout(() => {
      if (cancelled) return
      toStderr(e?.stack ?? e)
      emit('problem', { message: String(e?.message ?? e).trim() })
      process.exit(1)
    }, 50)
  process.on('uncaughtException', crash)
  process.on('unhandledRejection', crash)
}
