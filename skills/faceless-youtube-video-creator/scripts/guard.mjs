import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'

const parts = new Set()
let held = null
let hooked = false

const owner = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function cleanup() {
  for (const part of parts) rmSync(part, { force: true })
  if (held && owner(held)?.pid === process.pid) rmSync(held, { force: true })
}

function hook() {
  if (hooked) return
  hooked = true
  process.on('exit', cleanup)
}

export function partFor(file) {
  const ext = extname(file)
  const part = join(dirname(file), `.${basename(file, ext)}.part-${process.pid}${ext}`)
  parts.add(part)
  hook()
  return part
}

export function keep(part, file) {
  renameSync(part, file)
  parts.delete(part)
}

export function writeAtomic(file, data) {
  const part = partFor(file)
  try {
    writeFileSync(part, data)
    keep(part, file)
  } catch (e) {
    rmSync(part, { force: true })
    parts.delete(part)
    throw e
  }
}

const alive = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === 'EPERM'
  }
}

const clock = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '?' : d.toTimeString().slice(0, 5)
}

export function lock(dir) {
  const file = join(dir, '.render.lock')
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      writeFileSync(file, JSON.stringify({ pid: process.pid, started: new Date().toISOString() }), {
        flag: 'wx'
      })
      held = file
      hook()
      return null
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
    const by = owner(file)
    if (by?.pid === process.pid) {
      held = file
      return null
    }
    if (attempt === 0 && !(Number.isInteger(by?.pid) && alive(by.pid))) {
      rmSync(file, { force: true })
      continue
    }
    return `another render of this video is already running (pid ${by?.pid ?? '?'} since ${clock(by?.started)}); if none is, delete ${file} and run it again`
  }
}
