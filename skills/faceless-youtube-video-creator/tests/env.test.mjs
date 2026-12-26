import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import {
  KNOWN,
  env,
  envFile,
  envSource,
  keyStatus,
  openaiHint,
  parseEnv,
  projectDir
} from '../scripts/env.mjs'
import { tmpProject } from './helpers.mjs'

describe('env.mjs parseEnv', () => {
  test('reads NAME=value lines, skipping blanks and comments', () => {
    const text = '# keys\n\nA=1\nexport B=two\n  C = three  \nnot a line\n'
    assert.deepEqual(parseEnv(text), { A: '1', B: 'two', C: 'three' })
  })

  test('unquotes values; double quotes understand \\n, single quotes keep it as is', () => {
    const text = 'A="x y # not a comment"\nB=\'raw\\n\'\nC="line\\nbreak"\n'
    const v = parseEnv(text)
    assert.equal(v.A, 'x y # not a comment')
    assert.equal(v.B, 'raw\\n')
    assert.equal(v.C, 'line\nbreak')
  })

  test('an unquoted value ends at " #"; a # inside a value stays', () => {
    assert.deepEqual(parseEnv('A=abc # comment\nB=a#b\n'), { A: 'abc', B: 'a#b' })
  })

  test('CRLF files and a repeated name (the last wins)', () => {
    assert.deepEqual(parseEnv('A=1\r\nA=2\r\n'), { A: '2' })
  })
})

describe('env.mjs lookup', () => {
  test('projectDir walks up to the folder holding the config', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {}, 'videos/a/x.txt': '' }, t)
    assert.equal(projectDir(join(dir, 'videos', 'a')), dir)
  })

  test("the project's .env is read; the real environment wins over it", (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        '.env': 'FACELESS_TEST_A=from-file\nFACELESS_TEST_B=file-b\n',
        'videos/a/x.txt': ''
      },
      t
    )
    const W = join(dir, 'videos', 'a')
    process.env.FACELESS_TEST_B = 'from-env'
    t.after(() => delete process.env.FACELESS_TEST_B)
    assert.equal(envFile(W).path, join(dir, '.env'))
    assert.equal(env('FACELESS_TEST_A', W), 'from-file')
    assert.equal(envSource('FACELESS_TEST_A', W), join(dir, '.env'))
    assert.equal(env('FACELESS_TEST_B', W), 'from-env')
    assert.equal(envSource('FACELESS_TEST_B', W), 'environment')
    assert.equal(env('FACELESS_TEST_MISSING', W), undefined)
    assert.equal(envSource('FACELESS_TEST_MISSING', W), null)
  })

  test('a caller can name the folder that stands in for the cwd', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        '.env': 'FACELESS_TEST_HOME=from-home\n',
        'videos/a/x.txt': ''
      },
      t
    )
    const loose = tmpProject({ '.env': 'FACELESS_TEST_HOME=loose\n' }, t)
    assert.equal(projectDir(undefined, join(dir, 'videos')), dir)
    assert.equal(projectDir(join(dir, 'videos', 'a'), loose), dir)
    assert.equal(projectDir(undefined, loose), loose)
    assert.equal(env('FACELESS_TEST_HOME', undefined, join(dir, 'videos', 'a')), 'from-home')
    assert.equal(envSource('FACELESS_TEST_HOME', undefined, loose), join(loose, '.env'))
  })

  test('keyStatus says where each key comes from, reads the .env as it is now and never holds a value', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {}, 'videos/a/x.txt': '' }, t)
    const secret = 'sk-test-keystatus-0123456789'
    const before = keyStatus(join(dir, 'videos', 'a'), { YOUTUBE_API_KEY: secret })
    assert.deepEqual(Object.keys(before), Object.keys(KNOWN))
    assert.deepEqual(before.OPENAI_API_KEY, { set: false, source: null })
    assert.deepEqual(before.YOUTUBE_API_KEY, { set: true, source: 'environment' })
    writeFileSync(join(dir, '.env'), `OPENAI_API_KEY=${secret}\n`)
    const after = keyStatus(dir, {})
    assert.deepEqual(after.OPENAI_API_KEY, { set: true, source: join(dir, '.env') })
    assert.deepEqual(after.YOUTUBE_API_KEY, { set: false, source: null })
    assert.ok(!JSON.stringify([before, after]).includes(secret))
  })

  test('KNOWN documents every key the skill reads', () => {
    for (const k of ['OPENAI_API_KEY', 'ELEVENLABS_API_KEY', 'YOUTUBE_API_KEY', 'ZERNIO_API_KEY'])
      assert.ok(KNOWN[k], k)
  })
})

describe('env.mjs openaiHint', () => {
  test('explains each status', () => {
    assert.match(openaiHint(401), /key was rejected/)
    assert.match(openaiHint(403, { message: 'Your organization must be verified' }), /verified/)
    assert.match(openaiHint(403), /project isn't allowed/)
    assert.match(openaiHint(404), /model isn't available/)
    assert.match(openaiHint(429, { code: 'insufficient_quota' }), /no credit left/)
    assert.match(openaiHint(429), /rate-limited/)
    assert.match(openaiHint(503), /trouble right now/)
  })

  test('infers the status from the error code when there is none', () => {
    assert.match(openaiHint(0, { code: 'invalid_api_key' }), /key was rejected/)
    assert.match(openaiHint(0, { code: 'model_not_found' }), /model isn't available/)
    assert.match(openaiHint(0, { code: 'insufficient_quota' }), /no credit left/)
    assert.equal(openaiHint(0, { message: 'odd' }), 'odd')
    assert.equal(openaiHint(0), 'unknown error')
  })
})
