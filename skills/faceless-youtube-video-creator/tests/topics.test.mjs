import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { run, tmpProject } from './helpers.mjs'

const SHEET = [
  'id,format,status,title,main_keyword,us_monthly_volume,real_proof',
  'yt-001,long,to do,Low volume,low,100,',
  'yt-002,long,to do,High volume,high,9000,',
  'yt-003,long,to do,With proof,proof,10,yes: our own test',
  'yt-004,long,done,Already made,done,50000,',
  'yt-005,short,to do,A Short,short,70000,'
].join('\n')

describe('topics.mjs --json', () => {
  test('lists the best rows as data, proof first, then volume', (t) => {
    const dir = tmpProject(
      { 'faceless-youtube.config.json': {}, 'youtube-topics.csv': SHEET + '\n' },
      t
    )
    const r = run('topics.mjs', ['--json', '--top', '2'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const j = r.json()
    assert.equal(j.example, false)
    assert.equal(j.total, 3)
    assert.deepEqual(
      j.rows.map((x) => x.id),
      ['yt-003', 'yt-002']
    )
  })

  test('one row by id', (t) => {
    const dir = tmpProject(
      { 'faceless-youtube.config.json': {}, 'youtube-topics.csv': SHEET + '\n' },
      t
    )
    const r = run('topics.mjs', ['--id', 'yt-005', '--json'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    assert.equal(r.json().row.title, 'A Short')
  })

  test('without a sheet it says the rows are the examples, and prints only JSON', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const r = run('topics.mjs', ['--json'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    assert.equal(r.json().example, true)
  })
})
