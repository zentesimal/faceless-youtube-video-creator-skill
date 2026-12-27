import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { SKILL } from './helpers.mjs'

const SELF = fileURLToPath(import.meta.url)
const CODE = ['.mjs', '.js', '.cjs']
const SOURCES = [...CODE, '.py', '.html', '.json']

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.name === 'node_modules' || d.name.startsWith('.')) return []
    const p = join(dir, d.name)
    if (d.isDirectory()) return sources(p)
    return SOURCES.includes(extname(d.name)) ? [p] : []
  })
}

const ALL = sources(SKILL)
const JS = ALL.filter((f) => CODE.includes(extname(f)))
const PKG = JSON.parse(readFileSync(join(SKILL, 'package.json'), 'utf8'))
const DEPS = new Set(Object.keys({ ...PKG.dependencies, ...PKG.devDependencies }))
const BUILTIN = new Set(builtinModules)

const inside = (p) => p === SKILL || p.startsWith(SKILL + sep)
const where = (file) => relative(SKILL, file)

const SPECIFIERS = [
  /^\s*(?:import|export)\b[^;'"]*?\bfrom\s*(['"])([^'"\s$]+)\1/gm,
  /^\s*import\s*(['"])([^'"\s$]+)\1/gm,
  /\bimport\(\s*(['"])([^'"\s$]+)\1\s*\)/g,
  /\brequire\(\s*(['"])([^'"\s$]+)\1\s*\)/g
]
const specifiers = (text) => SPECIFIERS.flatMap((re) => [...text.matchAll(re)].map((m) => m[2]))
const URL_PATH = /new URL\(\s*(['"])([^'"\n]+)\1\s*,\s*import\.meta\.url\s*\)/g
const BUILT_PATH =
  /\b(?:resolve|join)\(\s*(here|skill|SKILL|SCRIPTS|FIXTURES)\s*((?:,\s*(['"])[^'"\n]*\3\s*)+)\)/g
const SEGMENT = /(['"])([^'"\n]*)\1/g
const OUTSIDE_NAMES =
  /openvideocreator|studio-ui-web|\.claude-plugin|(?:^|[^\w-])mcp\/|(['"`])mcp\1/

function packageName(spec) {
  const parts = spec.split('/')
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

function base(file, name) {
  if (name === 'here') return dirname(file)
  if (name === 'SCRIPTS') return join(SKILL, 'scripts')
  if (name === 'FIXTURES') return join(SKILL, 'tests', 'fixtures')
  return SKILL
}

describe('the skill folder stands on its own', () => {
  test('every import points inside the skill folder or to a declared dependency', () => {
    const bad = []
    for (const file of JS) {
      for (const spec of specifiers(readFileSync(file, 'utf8'))) {
        if (spec.startsWith('.')) {
          const target = resolve(dirname(file), spec)
          if (!inside(target) || !existsSync(target)) bad.push(`${where(file)}: ${spec}`)
        } else if (spec.startsWith('/')) {
          if (existsSync(spec) && !inside(spec)) bad.push(`${where(file)}: ${spec}`)
        } else if (spec.startsWith('node:') || BUILTIN.has(spec)) continue
        else if (!DEPS.has(packageName(spec))) bad.push(`${where(file)}: ${spec}`)
      }
    }
    assert.deepEqual(bad, [])
  })

  test('paths built from the skill folder stay inside it', () => {
    const bad = []
    for (const file of JS) {
      const text = readFileSync(file, 'utf8')
      for (const [call, name, args] of text.matchAll(BUILT_PATH)) {
        const segments = [...args.matchAll(SEGMENT)].map((m) => m[2])
        if (!inside(resolve(base(file, name), ...segments))) bad.push(`${where(file)}: ${call}`)
      }
      for (const [call, , spec] of text.matchAll(URL_PATH))
        if (!inside(resolve(dirname(file), spec))) bad.push(`${where(file)}: ${call}`)
    }
    assert.deepEqual(bad, [])
  })

  test('no file names the engine, the MCP server or the studio', () => {
    const bad = ALL.filter((f) => f !== SELF)
      .filter((f) => OUTSIDE_NAMES.test(readFileSync(f, 'utf8')))
      .map(where)
    assert.deepEqual(bad, [])
  })

  test('package.json installs from npm only', () => {
    const local = Object.entries({ ...PKG.dependencies, ...PKG.devDependencies }).filter(([, v]) =>
      /^(file:|link:|workspace:|portal:|\.|\/)/.test(v)
    )
    assert.deepEqual(local, [])
  })
})
