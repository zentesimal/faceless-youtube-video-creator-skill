#!/usr/bin/env node
// Copies the skills into .claude/ of a project (or of your home folder).
// Works offline and sends nothing.
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  rmdirSync,
  writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const NAME = 'faceless-youtube-video-creator'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const HELP = `${NAME} ${version}
Installs the Faceless YouTube Video Creator skill for Claude Code.

Usage: ${NAME} [install | uninstall] [options]

  install      add or update the skills (default)
  uninstall    remove them; files you changed stay

  --global     use ~/.claude (every project) instead of ./.claude
  --dir <path> use the .claude folder of another project
  --force      also replace or remove files you changed
  --dry-run    show what would happen, change nothing
  --version, --help`

const fail = (message) => {
  console.error(message)
  process.exit(1)
}

const opts = { command: 'install', dir: '.' }
const args = process.argv.slice(2)
let named = false
while (args.length) {
  const a = args.shift()
  if (a === '--help' || a === '-h') {
    console.log(HELP)
    process.exit(0)
  } else if (a === '--version' || a === '-v') {
    console.log(version)
    process.exit(0)
  } else if (a === '--global') opts.global = true
  else if (a === '--force') opts.force = true
  else if (a === '--dry-run') opts.dry = true
  else if (a === '--dir') {
    opts.dir = args.shift()
    if (!opts.dir) fail('--dir needs a folder.')
  } else if (!named && (a === 'install' || a === 'uninstall')) {
    opts.command = a
    named = true
  } else fail(`Unknown option: ${a}\n\n${HELP}`)
}
if (!opts.global && !existsSync(opts.dir)) fail(`No such folder: ${opts.dir}`)

const target = join(opts.global ? homedir() : resolve(opts.dir), '.claude')
const record = join(target, `${NAME}.json`)
const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')

// Only paths this package could have written: the record is a file in the project, so don't trust it.
const ours = (p) => /^(skills|templates)\//.test(p) && !/(^|[\\/])\.\.([\\/]|$)/.test(p)
let before = {}
if (existsSync(record)) {
  try {
    before = Object.fromEntries(
      Object.entries(JSON.parse(readFileSync(record, 'utf8')).files).filter(([p]) => ours(p))
    )
  } catch {
    fail(`Can't read ${record}. Delete it and run this again.`)
  }
}

const source = {}
if (opts.command === 'install') {
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, e.name)
      if (e.isDirectory()) walk(file)
      else if (e.name !== '.DS_Store') source[relative(ROOT, file).replaceAll('\\', '/')] = file
    }
  }
  walk(join(ROOT, 'skills'))
}

const after = {}
const count = { added: 0, updated: 0, unchanged: 0, removed: 0 }
const kept = []

for (const [path, from] of Object.entries(source)) {
  const to = join(target, path)
  const now = existsSync(to) ? hash(to) : null
  const next = hash(from)
  if (now === next) count.unchanged++
  else if (now && now !== before[path] && !opts.force) {
    kept.push(path)
    if (before[path]) after[path] = before[path]
    continue
  } else {
    count[now ? 'updated' : 'added']++
    if (!opts.dry) {
      mkdirSync(dirname(to), { recursive: true })
      writeFileSync(to, readFileSync(from))
    }
  }
  after[path] = next
}

// What an earlier version installed and this one doesn't have (everything, on uninstall).
for (const [path, was] of Object.entries(before)) {
  if (path in source) continue
  const file = join(target, path)
  if (!existsSync(file)) continue
  if (hash(file) !== was && !opts.force) {
    kept.push(path)
    continue
  }
  count.removed++
  if (opts.dry) continue
  rmSync(file)
  for (let d = dirname(file); d !== target; d = dirname(d)) {
    if (readdirSync(d).length) break
    rmdirSync(d)
  }
}

if (!opts.dry) {
  if (opts.command === 'install') {
    mkdirSync(target, { recursive: true })
    writeFileSync(record, JSON.stringify({ version, files: after }, null, 2) + '\n')
  } else rmSync(record, { force: true })
}

const summary = Object.entries(count)
  .filter(([, n]) => n)
  .map(([k, n]) => `${n} ${k}`)
console.log(
  `${opts.dry ? 'Dry run, nothing changed. ' : ''}${target}: ${summary.join(', ') || 'nothing to do'}`
)
if (kept.length)
  console.log(
    `\nKept ${kept.length} with your changes (--force to include them):\n  ${kept.join('\n  ')}`
  )
if (opts.command === 'install' && !opts.dry)
  console.log(
    '\nOpen Claude Code in your project and ask:\n  make a faceless YouTube video about <your topic>'
  )
