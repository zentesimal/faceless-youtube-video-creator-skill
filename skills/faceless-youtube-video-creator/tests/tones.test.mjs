import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { NARRATOR, TONES, TONE_NAMES, delivery, parseTone } from '../scripts/tones.mjs'

describe('tones.mjs', () => {
  test('TONE_NAMES lists every tone, each fully described', () => {
    assert.deepEqual(TONE_NAMES, Object.keys(TONES))
    for (const [name, t] of Object.entries(TONES)) {
      for (const k of ['use', 'speed', 'before', 'maxPause', 'say', 'tag'])
        assert.ok(t[k] !== undefined, `${name}.${k}`)
      assert.match(t.tag, /^\[.+\]$/, `${name}.tag is an audio tag`)
    }
    assert.ok(NARRATOR.en && NARRATOR.es)
  })

  test('parseTone reads a TONE cue in any case, with or without ">" and ":"', () => {
    assert.equal(parseTone('> TONE suspense'), 'suspense')
    assert.equal(parseTone('>TONE: Surprise'), 'surprise')
    assert.equal(parseTone('tone warm'), 'warm')
  })

  test('parseTone: "" for an unknown tone, null for another cue', () => {
    assert.equal(parseTone('> TONE grumpy'), '')
    assert.equal(parseTone('> TONE'), '')
    assert.equal(parseTone('> SLIDE {"layout":"statement"}'), null)
    assert.equal(parseTone('> TONES suspense'), null)
  })

  test('delivery at the default scale uses the tone as written', () => {
    const d = delivery('suspense')
    assert.equal(d.speedFactor, TONES.suspense.speed)
    assert.equal(d.before, TONES.suspense.before)
    assert.equal(d.instructions, TONES.suspense.say)
    assert.equal(d.tag, TONES.suspense.tag)
    // maxPause: the base 0.2 plus how much longer the tone lets its pauses stay
    assert.ok(Math.abs(d.maxPause - TONES.suspense.maxPause) < 1e-9)
  })

  test('delivery scales with `expressive` and turns off at 0', () => {
    const half = delivery('suspense', { scale: 0.5 })
    assert.ok(Math.abs(half.speedFactor - (1 + (TONES.suspense.speed - 1) * 0.5)) < 1e-9)
    assert.equal(half.before, Math.round(TONES.suspense.before * 0.5 * 100) / 100)
    assert.equal(delivery('suspense', { scale: 0 }), null)
    assert.equal(delivery('nope'), null)
  })

  test("delivery never shortens the video's own maxPause", () => {
    // excited allows shorter pauses than the base 0.2: the style's maxPause still wins
    assert.equal(delivery('excited', { maxPause: 0.4 }).maxPause, 0.4)
    assert.ok(delivery('suspense', { maxPause: 0.4 }).maxPause > 0.4)
  })

  test('ElevenLabs style grows with the scale but stays ≤ 1', () => {
    assert.equal(delivery('warm', { scale: 1 }).settings.style, 0.45)
    assert.equal(delivery('warm', { scale: 5 }).settings.style, 1)
  })
})
