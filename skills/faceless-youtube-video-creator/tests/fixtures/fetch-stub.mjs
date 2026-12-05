// Preloaded with `node --import` (tests/helpers.mjs run(…, {stub: true})): replaces the global fetch, so a script
// that calls a provider gets canned answers and nothing leaves the machine.
//
//   FETCH_STUB  JSON array of [url substring, status, body]: the first rule whose substring is in the URL answers
//   FETCH_LOG   a file: one JSON line per request ({url, method, headers}), for the test to read
//
// A request no rule matches fails like an unreachable host (TypeError "fetch failed", cause ENOTFOUND).
import { appendFileSync } from 'node:fs'

const rules = JSON.parse(process.env.FETCH_STUB || '[]')
const log = process.env.FETCH_LOG

globalThis.fetch = async (input, init = {}) => {
  const url = String(input?.url ?? input)
  const headers = Object.fromEntries(new Headers(init.headers || {}).entries())
  if (log)
    appendFileSync(log, JSON.stringify({ url, method: init.method || 'GET', headers }) + '\n')
  const rule = rules.find(([part]) => url.includes(part))
  if (!rule) {
    const e = new TypeError('fetch failed')
    e.cause = { code: 'ENOTFOUND' }
    throw e
  }
  const [, status, body = {}] = rule
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}
