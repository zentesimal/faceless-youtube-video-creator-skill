import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { claimWarnings } from '../scripts/claims.mjs'

const claim = 'It miscounts letters because it reads tokens; shown in IDEA 1'
const has = (out, re) => out.some((w) => re.test(w))

describe('claims.mjs', () => {
  test('a flat, specific claim with its sentence passes', () => {
    assert.deepEqual(claimWarnings({ text: "IT CAN'T COUNT", claim }), [])
    assert.deepEqual(claimWarnings({ text: '3 PROMPTS = 2× ANSWERS', claim }), [])
  })

  test('an empty headline has nothing to check', () => {
    assert.deepEqual(claimWarnings({}), [])
  })

  test('asks for the claim sentence when it is missing', () => {
    assert.ok(has(claimWarnings({ text: "IT CAN'T COUNT" }), /no "claim"/))
  })

  test('flags a topic label, in English and Spanish', () => {
    assert.ok(has(claimWarnings({ text: 'HOW LLMS WORK', claim }), /topic label/))
    assert.ok(has(claimWarnings({ text: 'CÓMO FUNCIONA', claim }), /topic label/))
  })

  test('flags hype that claims nothing', () => {
    assert.ok(has(claimWarnings({ text: 'THIS CHANGES EVERYTHING', claim }), /is hype/))
  })

  test('a question only passes for a curiosity variant', () => {
    assert.ok(has(claimWarnings({ text: 'NO MEMORY?', claim }), /is a question/))
    assert.deepEqual(claimWarnings({ text: 'NO MEMORY?', claim, angle: 'curiosity' }), [])
  })

  test('flags a bare noun that says nothing about it', () => {
    assert.ok(has(claimWarnings({ text: 'TOKENS', claim }), /names a thing/))
    assert.deepEqual(claimWarnings({ text: 'TOKENS', claim, angle: 'proof' }), [])
  })

  test('a number layout reads its figure with the text', () => {
    assert.deepEqual(claimWarnings({ layout: 'number', number: '90%', text: 'OF CODE', claim }), [])
  })

  test('a meme reads its two panels as a contrast', () => {
    const v = {
      layout: 'meme',
      panels: [{ text: 'CODING 3 MONTHS' }, { text: 'ASKING CLAUDE' }],
      claim
    }
    assert.deepEqual(claimWarnings(v), [])
  })

  // 0.6.5: a generated joke sentence is judged by its punchline, so a set-up that opens like a label passes
  test('a joke sentence is judged by its punchline, not its set-up', () => {
    const joke = {
      layout: 'generated',
      text: 'The best place to hide a dead body\nis page 2 of Google',
      highlight: 'page 2 of Google',
      claim
    }
    assert.deepEqual(claimWarnings(joke), [])
    const hype = { ...joke, text: 'The best place to hide it\nis this secret', highlight: 'secret' }
    assert.ok(has(claimWarnings(hype), /in the punchline is hype/))
    const asks = { ...joke, text: 'Where do you hide a body?' }
    assert.ok(has(claimWarnings(asks), /ends on a question/))
  })
})

describe('claims.mjs at each click-bait level', () => {
  test('0–1 (informational): a topic label or a plain question is fine', () => {
    for (const clickbait of [0, 1]) {
      assert.deepEqual(claimWarnings({ text: 'PROMPT CACHING', claim }, { clickbait }), [])
      assert.deepEqual(claimWarnings({ text: 'WHAT IS PROMPT CACHING?', claim }, { clickbait }), [])
      assert.deepEqual(claimWarnings({ text: 'HOW LLMS WORK', claim }, { clickbait }), [])
    }
  })

  test('2–3 keep the topic-label and question rules (3 is the default)', () => {
    for (const clickbait of [2, 3]) {
      assert.ok(has(claimWarnings({ text: 'HOW LLMS WORK', claim }, { clickbait }), /topic label/))
      assert.ok(has(claimWarnings({ text: 'NO MEMORY?', claim }, { clickbait }), /is a question/))
    }
    assert.deepEqual(
      claimWarnings({ text: 'HOW LLMS WORK', claim }),
      claimWarnings({ text: 'HOW LLMS WORK', claim }, { clickbait: 3 })
    )
  })

  test('4–5 (bold, clickbait): hype is fine; below that it is flagged', () => {
    for (const clickbait of [4, 5])
      assert.deepEqual(claimWarnings({ text: 'THE SECRET TIP', claim }, { clickbait }), [])
    assert.ok(has(claimWarnings({ text: 'THE SECRET TIP', claim }, { clickbait: 3 }), /is hype/))
  })

  test('every level still asks for the claim the video pays off', () => {
    for (const clickbait of [0, 3, 5])
      assert.ok(
        has(claimWarnings({ text: 'THE SECRET TIP' }, { clickbait }), /no "claim"/),
        `${clickbait}`
      )
  })
})
