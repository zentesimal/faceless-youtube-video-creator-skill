import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { keep, lock, partFor, writeAtomic } from '../scripts/guard.mjs'
import { SCRIPTS, tmpProject, write } from './helpers.mjs'

const GUARD = pathToFileURL(join(SCRIPTS, 'guard.mjs')).href

const node = (dir, body) => {
  const file = write(dir, `child-${Math.random().toString(36).slice(2)}.mjs`, body)
  return spawnSync(process.execPath, [file], { cwd: dir, encoding: 'utf8' })
}

function holder(dir, body = '') {
  const file = write(
    dir,
    'holder.mjs',
    `import { lock } from '${GUARD}'
     const busy = lock(process.argv[2])
     console.log(busy ?? 'locked')
     ${body}
     setInterval(() => {}, 1000)`
  )
  const child = spawn(process.execPath, [file, join(dir, 'video')], {
    stdio: ['ignore', 'pipe', 'inherit']
  })
  const ready = new Promise((ok) => child.stdout.once('data', (d) => ok(String(d).trim())))
  const gone = new Promise((ok) => child.once('exit', ok))
  return { child, ready, gone }
}

describe('guard.mjs files', () => {
  test('writeAtomic puts the file in place and leaves no part file', (t) => {
    const dir = tmpProject({ 'video/x.txt': 'old' }, t)
    writeAtomic(join(dir, 'video/x.txt'), 'new')
    assert.equal(readFileSync(join(dir, 'video/x.txt'), 'utf8'), 'new')
    assert.deepEqual(readdirSync(join(dir, 'video')), ['x.txt'])
  })

  test('a part file keeps the extension, so ffmpeg can pick the format from it', (t) => {
    const dir = tmpProject({}, t)
    const part = partFor(join(dir, 'a-1234.mp4'))
    assert.equal(part, join(dir, `.a-1234.part-${process.pid}.mp4`))
    writeFileSync(part, 'clip')
    keep(part, join(dir, 'a-1234.mp4'))
    assert.deepEqual(readdirSync(dir), ['a-1234.mp4'])
  })

  test('a write cut off by an error or an exit leaves nothing', (t) => {
    const dir = tmpProject({ 'clips/.keep': '' }, t)
    for (const end of ['process.exit(1)', "throw new Error('ffmpeg died')"]) {
      const r = node(
        dir,
        `import { writeFileSync } from 'node:fs'
         import { partFor } from '${GUARD}'
         writeFileSync(partFor('${join(dir, 'clips/a.mp4')}'), 'half a clip')
         ${end}`
      )
      assert.notEqual(r.status, 0)
      assert.deepEqual(readdirSync(join(dir, 'clips')), ['.keep'])
    }
  })
})

describe('guard.mjs lock', () => {
  test('a second render of the same video is refused while the first runs', async (t) => {
    const dir = tmpProject({ 'video/.keep': '' }, t)
    const first = holder(dir)
    t.after(() => first.child.kill('SIGKILL'))
    assert.equal(await first.ready, 'locked')
    const busy = lock(join(dir, 'video'))
    assert.match(
      busy,
      new RegExp(`already running \\(pid ${first.child.pid} since \\d\\d:\\d\\d\\)`)
    )
    assert.match(busy, /delete .*\.render\.lock/)
  })

  test("a dead render's lock is taken over", async (t) => {
    const dir = tmpProject({ 'video/.keep': '' }, t)
    const dead = spawnSync(process.execPath, ['-e', '']).pid
    write(dir, 'video/.render.lock', { pid: dead, started: new Date().toISOString() })
    const r = node(
      dir,
      `import { readFileSync } from 'node:fs'
       import { lock } from '${GUARD}'
       console.log(lock('${join(dir, 'video')}') ?? readFileSync('${join(dir, 'video/.render.lock')}', 'utf8'))`
    )
    assert.equal(r.status, 0, r.stderr)
    assert.notEqual(JSON.parse(r.stdout).pid, dead)
  })

  test('the lock is released on exit, but not one another render has taken since', async (t) => {
    const dir = tmpProject({ 'video/.keep': '' }, t)
    const lockFile = join(dir, 'video/.render.lock')
    const a = holder(dir, 'setTimeout(() => process.exit(0), 200)')
    assert.equal(await a.ready, 'locked')
    await a.gone
    assert.equal(existsSync(lockFile), false)

    const b = holder(dir, 'setTimeout(() => process.exit(0), 400)')
    assert.equal(await b.ready, 'locked')
    write(dir, 'video/.render.lock', { pid: process.pid, started: new Date().toISOString() })
    await b.gone
    assert.equal(JSON.parse(readFileSync(lockFile, 'utf8')).pid, process.pid)
  })
})
