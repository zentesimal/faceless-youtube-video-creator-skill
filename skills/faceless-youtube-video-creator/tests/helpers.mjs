// Shared helpers for the test suite (`npm test`, node:test). Not a test file itself: `node --test` only runs
// *.test.mjs files here.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const SKILL = resolve(here, '..')
export const SCRIPTS = join(SKILL, 'scripts')
export const FIXTURES = join(here, 'fixtures')

// keys and endpoints the scripts read from the environment: a test sets the ones it wants, never the shell's
const SCRUB = [
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
  'ELEVENLABS_API_KEY',
  'ZERNIO_API_KEY',
  'ZERNIO_API_URL',
  'ZERNIO_PROFILE_ID',
  'YOUTUBE_API_KEY',
  'TYPESAFE_API_KEY',
  'TYPESAFE_BASE_URL',
  'TYPESAFE_MODEL',
  'NODE_OPTIONS'
]

/**
 * A fresh project folder in the OS temp dir, filled from `files` ({relative path: text, or an object written as
 * JSON}). Removed after the test when `t` (the test context) is given.
 */
export function tmpProject(files = {}, t) {
  // the real path: on macOS the temp dir is a symlink, and the scripts report paths from their resolved cwd
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'faceless-test-')))
  for (const [rel, body] of Object.entries(files)) write(dir, rel, body)
  t?.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

/** Writes one file under `dir` (parents created); an object is written as JSON. */
export function write(dir, rel, body) {
  const p = join(dir, rel)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body, null, 2) + '\n')
  return p
}

export const read = (dir, rel) => readFileSync(join(dir, rel), 'utf8')
export const readJson = (dir, rel) => JSON.parse(read(dir, rel))

/**
 * Runs scripts/<script> with node in `cwd`, the way a user would. `env` adds variables on top of a scrubbed copy
 * of the environment; `stub` preloads tests/fixtures/fetch-stub.mjs (no real network). Returns
 * {code, stdout, stderr, json()}.
 */
export function run(script, args = [], { cwd, env = {}, stub = false, timeout = 60000 } = {}) {
  const base = { ...process.env }
  for (const k of SCRUB) delete base[k]
  const pre = stub ? ['--import', pathToFileURL(join(FIXTURES, 'fetch-stub.mjs')).href] : []
  const r = spawnSync(process.execPath, [...pre, join(SCRIPTS, script), ...args], {
    cwd,
    env: { ...base, ...env },
    encoding: 'utf8',
    timeout
  })
  if (r.error) throw r.error
  return {
    code: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    json() {
      try {
        return JSON.parse(r.stdout)
      } catch {
        throw new Error(`not JSON (exit ${r.status}):\n${r.stdout}\n${r.stderr}`)
      }
    }
  }
}
