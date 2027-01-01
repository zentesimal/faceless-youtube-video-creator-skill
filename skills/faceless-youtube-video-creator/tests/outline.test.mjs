import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import {
  formatHook,
  formatIdea,
  formatMidHook,
  outlineGaps,
  parseHook,
  parseIdea,
  parseMidHook,
  parseOutline,
  setOutline
} from '../scripts/outline.mjs'
import { read, run, tmpProject, write } from './helpers.mjs'

const BRIEF = `## Outline

- **Promise:** bread goes stale from water moving, not drying
- **Hook:** result: "Your fridge makes bread stale three times faster." · contrast: people refrigerate bread → the fridge is the worst place
- **Ideas:**
  1. Starch sets: the crumb hardens as starch crystallises · proof: a texture test at 1, 2 and 3 days · catch: crust and crumb differ
  2. The fridge trap: cold speeds it up · proof: two loaves side by side · catch: freezing is different
  3. Bringing it back: heat undoes it for a while · proof: an oven test · catch: it only lasts an hour
- **Mid hook:** after idea 2: the trick that undoes it
- **Summary:** checklist
- **Approved:** 2026-12-20 (asked)

## Topic

Why bread goes stale.
`

describe('outline.mjs parts', () => {
  test('an idea line splits into title, claim, proof and catch, and back', () => {
    const idea = parseIdea(
      'Starch sets: the crumb hardens · proof: a texture test · catch: crust and crumb differ'
    )
    assert.deepEqual(idea, {
      title: 'Starch sets',
      claim: 'the crumb hardens',
      proof: 'a texture test',
      catch: 'crust and crumb differ',
      extra: []
    })
    assert.equal(
      formatIdea(idea),
      'Starch sets: the crumb hardens · proof: a texture test · catch: crust and crumb differ'
    )
    assert.equal(formatIdea({ title: 'Only a title' }), 'Only a title')
  })

  test('the hook and the mid hook keep the format the checker reads', () => {
    const hook = parseHook('result: "Your fridge makes bread stale." · contrast: fridge → counter')
    assert.deepEqual(hook, {
      opening: 'result',
      first: 'Your fridge makes bread stale.',
      contrast: 'fridge → counter'
    })
    assert.equal(
      formatHook(hook),
      'result: "Your fridge makes bread stale." · contrast: fridge → counter'
    )
    assert.deepEqual(parseMidHook('after idea 2: the trick'), { after: 2, tease: 'the trick' })
    assert.equal(formatMidHook({ after: 1, tease: 'next' }), 'after idea 1: next')
  })
})

describe('setOutline', () => {
  test('replaces the outline, keeps the rest of the brief and puts approval back to pending', () => {
    const next = setOutline(BRIEF, {
      ideas: [
        {
          title: 'The fridge trap',
          claim: 'cold speeds it up',
          proof: 'two loaves',
          catch: 'freezing'
        },
        'Starch sets: it hardens · proof: a test · catch: crust differs',
        'Bringing it back: heat · proof: oven · catch: an hour'
      ],
      midHook: { after: 1, tease: 'why the freezer is different' }
    })
    const o = parseOutline(next)
    assert.equal(o.ideas[0].title, 'The fridge trap')
    assert.equal(o.ideas[1].n, 2)
    assert.equal(o.midAfter, 1)
    assert.equal(o.approved, null)
    assert.equal(o.promise, 'bread goes stale from water moving, not drying')
    assert.ok(o.hookFirst)
    assert.deepEqual(outlineGaps(o), [])
    assert.match(next, /## Topic\n\nWhy bread goes stale\.\n$/)
  })

  test('a brief without an outline gets one at the top', () => {
    const next = setOutline('## Topic\n\nBread.\n', {
      promise: 'p',
      hook: { opening: 'claim', first: 'First.', contrast: 'a → b' },
      ideas: ['A: x · proof: y · catch: z', 'B: x · proof: y · catch: z'],
      midHook: { after: 1, tease: 't' },
      summary: 'checklist'
    })
    assert.match(next, /^## Outline\n/)
    assert.match(next, /\n## Topic\n\nBread\.\n$/)
    assert.deepEqual(outlineGaps(parseOutline(next)), [])
  })

  test('fields it does not know, or ideas that are not a list, are refused', () => {
    assert.throws(() => setOutline(BRIEF, { title: 'x' }), /unknown field title/)
    assert.throws(() => setOutline(BRIEF, { ideas: 'one' }), /ideas must be a list/)
  })
})

describe('outline.mjs set', () => {
  test('writes brief.md, prints the outline and its gaps', (t) => {
    const dir = tmpProject({ 'videos/v/brief.md': BRIEF }, t)
    const r = run(
      'outline.mjs',
      ['set', 'videos/v', '--fields', JSON.stringify({ summary: 'questions' }), '--json'],
      { cwd: dir }
    )
    assert.equal(r.code, 0, r.stderr)
    const out = r.json()
    assert.equal(out.summary, 'questions')
    assert.equal(out.approved, null)
    assert.deepEqual(out.gaps, [])
    assert.match(read(dir, 'videos/v/brief.md'), /- \*\*Approved:\*\* pending/)
    const approve = run('outline.mjs', ['approve', 'videos/v'], { cwd: dir })
    assert.equal(approve.code, 0, approve.stderr)
  })

  test('creates brief.md in a video folder that has none', (t) => {
    const dir = tmpProject({}, t)
    write(dir, 'videos/new/style.json', {})
    const r = run(
      'outline.mjs',
      ['set', 'videos/new', '--fields', JSON.stringify({ promise: 'p' }), '--json'],
      { cwd: dir }
    )
    assert.equal(r.code, 0, r.stderr)
    assert.ok(existsSync(join(dir, 'videos/new/brief.md')))
    assert.ok(r.json().gaps.length > 0)
  })

  test('bad JSON or a bad field stops with exit 2 and writes nothing', (t) => {
    const dir = tmpProject({ 'videos/v/brief.md': BRIEF }, t)
    assert.equal(run('outline.mjs', ['set', 'videos/v', '--fields', '{nope'], { cwd: dir }).code, 2)
    assert.equal(
      run('outline.mjs', ['set', 'videos/v', '--fields', '{"x":1}'], { cwd: dir }).code,
      2
    )
    assert.equal(read(dir, 'videos/v/brief.md'), BRIEF)
    assert.equal(run('outline.mjs', ['set', 'videos/v'], { cwd: dir }).code, 1)
  })
})
