// scripts/providers.mjs: which paid keys are set and whether they work. `--check` runs against a stubbed fetch
// (tests/fixtures/fetch-stub.mjs), so nothing reaches OpenAI, ElevenLabs or Zernio.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { run, tmpProject } from './helpers.mjs'

const OK_MODELS = ['api.openai.com/v1/models/', 200, { id: 'model' }]

/** providers.mjs in a fresh project with `env` and fetch answering `rules`; returns the result and the requests. */
function providers(t, args, { env = {}, rules = [], files = {} } = {}) {
  const dir = tmpProject({ 'faceless-youtube.config.json': {}, ...files }, t)
  const log = join(dir, 'fetch.log')
  writeFileSync(log, '')
  const r = run('providers.mjs', args, {
    cwd: dir,
    stub: true,
    env: { ...env, FETCH_STUB: JSON.stringify(rules), FETCH_LOG: log }
  })
  const requests = readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
  return { ...r, dir, requests }
}

describe('providers.mjs', () => {
  test('no keys: says so for each provider, checks nothing, exit 0', (t) => {
    const r = providers(t, ['--check'])
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /openai: no key \(OPENAI_API_KEY\)/)
    assert.match(r.stdout, /elevenlabs: no key \(ELEVENLABS_API_KEY\)/)
    assert.match(r.stdout, /zernio: no key \(ZERNIO_API_KEY\)/)
    assert.deepEqual(r.requests, [])
  })

  test('without --check a key is only reported, never sent', (t) => {
    const r = providers(t, [], { env: { OPENAI_API_KEY: 'test-key' } })
    assert.equal(r.code, 0)
    assert.match(r.stdout, /openai: key found \(OPENAI_API_KEY, from environment\)/)
    assert.deepEqual(r.requests, [])
  })

  test("a key in the project's .env is found, and its value never printed", (t) => {
    const r = providers(t, ['--json'], { files: { '.env': 'OPENAI_API_KEY=test-key-from-file\n' } })
    const j = r.json()
    assert.equal(j.envFileExists, true)
    assert.equal(j.openai.found, true)
    assert.equal(j.openai.source, join(r.dir, '.env'))
    assert.doesNotMatch(r.stdout, /test-key-from-file/)
  })

  test('--check: a working OpenAI key can use both models (exit 0)', (t) => {
    const r = providers(t, ['--check', '--json'], {
      env: { OPENAI_API_KEY: 'test-key' },
      rules: [OK_MODELS]
    })
    assert.equal(r.code, 0, r.stderr)
    const checks = r.json().openai.checks
    assert.deepEqual(Object.keys(checks), ['gpt-4o-mini-tts', 'gpt-image-2.5-sunburst'])
    assert.ok(Object.values(checks).every((c) => c.ok))
    assert.equal(r.requests.length, 2)
    assert.equal(r.requests[0].headers.authorization, 'Bearer test-key')
  })

  test("--check uses the config's models", (t) => {
    const r = providers(t, ['--check', '--json'], {
      env: { OPENAI_API_KEY: 'test-key' },
      rules: [OK_MODELS],
      files: { 'faceless-youtube.config.json': { models: { speech: 'my-tts' } } }
    })
    assert.ok(r.json().openai.checks['my-tts'])
    assert.match(r.requests[0].url, /\/v1\/models\/my-tts$/)
  })

  test('--check: a rejected key says what to do (exit 2)', (t) => {
    const r = providers(t, ['--check'], {
      env: { OPENAI_API_KEY: 'test-key' },
      rules: [['api.openai.com', 401, { error: { code: 'invalid_api_key' } }]]
    })
    assert.equal(r.code, 2)
    assert.match(r.stdout, /✗ gpt-4o-mini-tts \(OpenAI voices\): the key was rejected/)
  })

  test('--check: a model retiring soon is a warning, not a failure', (t) => {
    const soon = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)
    const r = providers(t, ['--check'], {
      env: { OPENAI_API_KEY: 'test-key' },
      rules: [['api.openai.com/v1/models/', 200, { id: 'm', shutdown_date: soon }]]
    })
    assert.equal(r.code, 0)
    assert.match(r.stdout, new RegExp(`✓ gpt-4o-mini-tts \\(OpenAI voices\\): retires on ${soon}`))
  })

  test('--check: ElevenLabs and Zernio keys', (t) => {
    const r = providers(t, ['--check', '--json'], {
      env: { ELEVENLABS_API_KEY: 'test-el', ZERNIO_API_KEY: 'test-zn' },
      rules: [
        ['api.elevenlabs.io/v1/user', 200, { subscription: {} }],
        ['zernio.com/api/v1/profiles', 401, {}]
      ]
    })
    assert.equal(r.code, 2)
    const j = r.json()
    assert.equal(j.elevenlabs.checks.account.ok, true)
    assert.equal(j.zernio.checks.profiles.ok, false)
    assert.match(j.zernio.checks.profiles.hint, /Zernio › Settings › API keys/)
    const el = r.requests.find((q) => q.url.includes('elevenlabs'))
    assert.equal(el.headers['xi-api-key'], 'test-el')
  })

  test('--check --live also makes one speech request', (t) => {
    const r = providers(t, ['--check', '--live', '--json'], {
      env: { OPENAI_API_KEY: 'test-key' },
      rules: [
        OK_MODELS,
        ['api.openai.com/v1/audio/speech', 429, { error: { code: 'insufficient_quota' } }]
      ]
    })
    assert.equal(r.code, 2)
    const speech = r.json().openai.checks['speech request']
    assert.equal(speech.ok, false)
    assert.match(speech.hint, /no credit left/)
    assert.equal(r.requests.at(-1).method, 'POST')
  })
})
