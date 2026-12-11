// 0.18.0 text entrances (scripts/entrance.mjs): the setting, how "auto" hands them out, a cue's own, and the
// setting as setup.mjs writes it.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  ENTRANCES,
  ENTRANCE_MODES,
  TEXT_LAYOUTS,
  assignEntrances,
  entranceMode,
  entranceProblem
} from '../scripts/entrance.mjs'
import { cueProblems } from '../scripts/overlays.mjs'
import { run, tmpProject } from './helpers.mjs'

const slide = (layout, text = layout, more = {}) => ({ layout, text, ...more })

describe('entrance: the setting', () => {
  test('unset, off or false = rise (the old entrance); true or on = auto', () => {
    for (const v of [undefined, null, false, 'off']) assert.equal(entranceMode(v), 'rise')
    for (const v of [true, 'on', 'auto']) assert.equal(entranceMode(v), 'auto')
    for (const v of ENTRANCES) assert.equal(entranceMode(v), v)
    assert.equal(entranceMode('spin'), null, 'an unknown one is refused')
    assert.deepEqual(ENTRANCE_MODES, [...ENTRANCES, 'auto'])
  })
})

describe('entrance: each text slide gets one', () => {
  test('one entrance for every text slide; other layouts get none', () => {
    const s = assignEntrances(
      [slide('statement'), slide('grid'), slide('word'), slide('image'), slide('quote')],
      'words'
    )
    assert.deepEqual(
      s.map((x) => x._entrance),
      ['words', undefined, 'words', undefined, 'words']
    )
  })

  test('a cue without a layout is a statement', () => {
    const [s] = assignEntrances([{ text: 'Hi' }], 'zoom-in')
    assert.equal(s._entrance, 'zoom-in')
  })

  test('auto: word lands from big, chapter grows in, quote sharpens; statements and points take turns', () => {
    const s = assignEntrances(
      [
        slide('chapter'),
        slide('statement', 'a'),
        slide('word'),
        slide('statement', 'b'),
        slide('point', 'c'),
        slide('statement', 'd'),
        slide('quote'),
        slide('statement', 'e')
      ],
      'auto'
    )
    assert.deepEqual(
      s.map((x) => x._entrance),
      ['zoom-in', 'words', 'zoom-out', 'zoom-in', 'words', 'focus', 'focus', 'words']
    )
  })

  test("auto: a slide continuing the last one keeps its entrance and doesn't use up a turn", () => {
    const s = assignEntrances(
      [slide('statement', 'a'), slide('statement', 'a', { _cont: true }), slide('statement', 'b')],
      'auto'
    )
    assert.deepEqual(
      s.map((x) => x._entrance),
      ['words', 'words', 'zoom-in']
    )
  })

  test("a cue's own entrance wins over the setting, auto included", () => {
    const s = assignEntrances(
      [slide('statement', 'a', { entrance: 'focus' }), slide('word', 'b', { entrance: 'rise' })],
      'auto'
    )
    assert.deepEqual(
      s.map((x) => x._entrance),
      ['focus', 'rise']
    )
  })
})

describe("entrance: a cue's check", () => {
  test('one of the entrances, on a text slide', () => {
    assert.equal(entranceProblem({ layout: 'word', entrance: 'zoom-out' }), null)
    assert.equal(entranceProblem({ text: 'no layout', entrance: 'words' }), null)
    assert.match(
      entranceProblem({ entrance: 'auto' }),
      /one of rise, words/,
      'auto is a setting only'
    )
    assert.match(entranceProblem({ layout: 'grid', entrance: 'words' }), /only on statement/)
    for (const l of TEXT_LAYOUTS)
      assert.equal(entranceProblem({ layout: l, entrance: 'focus' }), null)
  })

  test('script checks report it with the cue', () => {
    assert.deepEqual(cueProblems({ layout: 'statement', text: 'x', entrance: 'words' }), [])
    assert.match(
      cueProblems({ layout: 'statement', text: 'x', entrance: 'spin' })[0],
      /entrance is one of/
    )
  })
})

describe('setup.mjs: the entrance setting', () => {
  test('rise by default; --set takes any entrance; an unknown one stops', (t) => {
    const dir = tmpProject({}, t)
    const def = run('setup.mjs', ['propose', '--json'], { cwd: dir }).json()
    assert.equal(def.settings.entrance, 'rise')
    assert.equal(def.source.entrance, 'default')
    const auto = run('setup.mjs', ['propose', '--set', 'entrance=auto', '--json'], {
      cwd: dir
    }).json()
    assert.equal(auto.settings.entrance, 'auto')
    const on = run('setup.mjs', ['propose', '--set', 'entrance=on', '--json'], { cwd: dir }).json()
    assert.equal(on.settings.entrance, 'auto', 'on means auto')
    const bad = run('setup.mjs', ['propose', '--set', 'entrance=spin'], { cwd: dir })
    assert.notEqual(bad.code, 0)
    assert.match(bad.stderr, /entrance must be rise, words, zoom-in, zoom-out, focus, auto/)
  })
})
