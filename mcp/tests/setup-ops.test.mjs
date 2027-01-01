import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { describe, test } from 'node:test'
import { EngineError, createEngine, findSkill } from '../lib/engine.mjs'
import { createOps } from '../lib/ops/index.mjs'

const SKILL = findSkill()
const KEY = 'sk-setup-ops-0123456789'
const ENV = { PATH: process.env.PATH, HOME: process.env.HOME }

function setup(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'setup-ops-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const engine = createEngine({ skillDir: SKILL, env: ENV })
  t.after(() => engine.close())
  return { dir, engine, ops: createOps({ engine, project: dir }) }
}

const fails = (code, message) => (e) =>
  e instanceof EngineError && e.code === code && (!message || message.test(e.message))

const config = (dir) => JSON.parse(readFileSync(join(dir, 'faceless-youtube.config.json'), 'utf8'))

describe('ops: a new project', () => {
  test('initProject writes the config and the kit; a bad value is a bad-value error', async (t) => {
    const { dir, ops } = setup(t)
    await assert.rejects(
      ops.initProject({ set: { 'identity.languages': 'fr' } }),
      fails('bad-value', /English or Spanish/)
    )
    assert.equal(existsSync(join(dir, 'faceless-youtube.config.json')), false)
    const r = await ops.initProject({
      set: {
        'identity.name': 'Cooking Lab',
        'identity.pillars': ['Basics', 'Fast dinners'],
        'identity.languages': ['es-ES'],
        credit: true
      }
    })
    assert.deepEqual(r.wrote, [
      'faceless-youtube.config.json',
      'channel/channel.md',
      'channel/youtube-settings.md'
    ])
    assert.equal(config(dir).identity.language, 'es')
    await assert.rejects(ops.initProject({ set: { 'identity.name': 'Again' } }), fails('bad-value'))
    await ops.initProject({ set: { 'identity.name': 'Again' }, force: true })
    assert.equal(config(dir).identity.name, 'Again')
  })

  test('saveDefaults, profiles without a video, and removeProfile', async (t) => {
    const { dir, ops } = setup(t)
    await ops.initProject({ set: { 'identity.name': 'A' } })
    await ops.saveDefaults({ preset: 'editorial', pace: 4 })
    assert.equal(config(dir).look.preset, 'editorial')
    assert.deepEqual(config(dir).video, { pace: 4 })
    await assert.rejects(ops.saveDefaults({ pace: 9 }), fails('bad-value', /pace must be 1–6/))
    await assert.rejects(ops.saveDefaults({}), fails('bad-args'))
    assert.deepEqual(await ops.saveProfile({ name: 'quick', set: { minutes: 8 } }), {
      name: 'quick',
      profile: { minutes: 8 }
    })
    assert.deepEqual(await ops.profiles(), { quick: { minutes: 8 } })
    const proposed = await ops.proposeSettings({ profile: 'quick' })
    assert.equal(proposed.settings.minutes, 8)
    await assert.rejects(ops.saveProfile({ name: 'a b', set: { minutes: 8 } }), fails('bad-args'))
    await ops.removeProfile('quick')
    assert.deepEqual(await ops.profiles(), {})
    await assert.rejects(ops.removeProfile('quick'), fails('bad-value', /no profile/))
  })
})

describe('ops: keys', () => {
  test('setKey writes the private .env; status and masking follow; errors never hold the value', async (t) => {
    const { dir, engine, ops } = setup(t)
    assert.deepEqual(await ops.setKey('OPENAI_API_KEY', KEY), { name: 'OPENAI_API_KEY', set: true })
    assert.equal(statSync(join(dir, '.env')).mode & 0o777, 0o600)
    assert.equal((await ops.keyStatus()).OPENAI_API_KEY.set, true)
    assert.equal(await engine.mask(dir, `x ${KEY} y`), 'x *** y')
    const bad = `${KEY}"`
    await assert.rejects(
      ops.setKey('OPENAI_API_KEY', bad),
      (e) => fails('bad-value')(e) && !e.message.includes(KEY)
    )
    await assert.rejects(ops.setKey('NOT_A_KEY', 'value'), fails('bad-value', /not a setting/))
    await ops.removeKey('OPENAI_API_KEY')
    assert.equal((await ops.keyStatus()).OPENAI_API_KEY.set, false)
  })

  test('checkKeys reports each provider without calling one that has no key', async (t) => {
    const { ops } = setup(t)
    const r = await ops.checkKeys()
    assert.equal(r.openai.found, false)
    assert.equal(r.openai.checks, undefined)
    assert.equal(r.elevenlabs.variable, 'ELEVENLABS_API_KEY')
  })
})

describe('ops: looks and voice samples', () => {
  test('looks gives no paths; lookPreview gives the picture of a known look only', async (t) => {
    const { ops } = setup(t)
    const all = await ops.looks()
    const clean = all.find((l) => l.name === 'clean')
    assert.equal(clean.preview, true)
    assert.ok(!JSON.stringify(all).includes(sep + 'styles' + sep))
    const p = await ops.lookPreview('clean')
    assert.equal(p, join(SKILL, 'styles', 'clean', 'preview.png'))
    assert.equal(await ops.lookPreview('../clean'), null)
    assert.equal(await ops.lookPreview('nope'), null)
  })

  test('voiceSamples checks its language and provider before running anything', async (t) => {
    const { ops } = setup(t)
    await assert.rejects(ops.voiceSamples({ lang: 'fr' }), fails('bad-args'))
    await assert.rejects(ops.voiceSamples({ provider: 'acme' }), fails('bad-args'))
  })
})
