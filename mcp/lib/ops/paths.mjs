import { existsSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { EngineError } from '../engine.mjs'

const bad = (message) => new EngineError('bad-path', message)

export function inside(project, rel) {
  if (typeof rel !== 'string' || !rel.trim()) throw bad('a path inside the project is needed')
  if (isAbsolute(rel)) throw bad(`${rel}: give the path relative to the project`)
  const root = realpathSync(project)
  const outside = (p) => {
    const r = relative(root, p)
    return r === '..' || r.startsWith('..' + sep) || isAbsolute(r)
  }
  const full = resolve(root, rel)
  if (outside(full)) throw bad(`${rel} is outside the project`)
  let probe = full
  while (!existsSync(probe)) probe = dirname(probe)
  if (outside(realpathSync(probe))) throw bad(`${rel} leads outside the project`)
  const clean = relative(root, full) || '.'
  if (clean.startsWith('-')) throw bad(`${rel}: a path can't start with "-"`)
  return clean
}
