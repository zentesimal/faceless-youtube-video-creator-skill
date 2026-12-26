import { execFile } from 'node:child_process'

export const delay = (ms) => new Promise((ok) => setTimeout(ok, ms))

export function processes() {
  return new Promise((ok) =>
    execFile('ps', ['-A', '-o', 'pid=,ppid=,pgid=,stat='], (err, stdout) => {
      if (err) return ok(null)
      const rows = []
      for (const line of stdout.split('\n')) {
        const [pid, ppid, pgid, stat = ''] = line.trim().split(/\s+/)
        if (!pid || stat.startsWith('Z')) continue
        rows.push({ pid: Number(pid), ppid: Number(ppid), pgid: Number(pgid) })
      }
      ok(rows)
    })
  )
}

export function family(pgid, rows) {
  const found = new Map()
  const todo = rows.filter((r) => r.pid === pgid || r.pgid === pgid)
  while (todo.length) {
    const r = todo.pop()
    if (found.has(r.pid)) continue
    found.set(r.pid, r)
    for (const child of rows) if (child.ppid === r.pid) todo.push(child)
  }
  return [...found.values()]
}

export function signalGroup(pgid, signal) {
  try {
    process.kill(-pgid, signal)
    return true
  } catch {
    return false
  }
}

export async function stopGroup(pgid, { graceMs = 5000, exited } = {}) {
  const before = (await processes()) ?? []
  const own = before.find((r) => r.pid === process.pid)?.pgid
  const groups = new Set([pgid, ...family(pgid, before).map((r) => r.pgid)])
  for (const g of groups) if (g <= 1 || g === own) groups.delete(g)
  const alive = (rows) =>
    rows ? [...groups].filter((g) => rows.some((r) => r.pgid === g)) : [...groups]

  signalGroup(pgid, 'SIGTERM')
  let timer
  await Promise.race([
    exited ?? new Promise(() => {}),
    new Promise((ok) => (timer = setTimeout(ok, graceMs)))
  ])
  clearTimeout(timer)
  for (const g of alive(await processes())) signalGroup(g, 'SIGKILL')
  for (const until = Date.now() + 2000; Date.now() < until; await delay(50)) {
    const rows = await processes()
    if (!rows || !alive(rows).length) break
  }
  return [...groups]
}
