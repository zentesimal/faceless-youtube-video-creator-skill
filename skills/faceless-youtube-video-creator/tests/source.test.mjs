import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { read, run, tmpProject } from './helpers.mjs'

const PAGE = `# Why bread goes stale

${Array.from({ length: 12 }, (_, i) => `Starch in the crumb sets a little more every hour, and by day ${i + 1} the texture has changed in a way you can feel.`).join('\n\n')}
`

describe('source.mjs --to', () => {
  test('a page read for research goes to its own folder and leaves source/ alone', (t) => {
    const dir = tmpProject({ 'page.md': PAGE, 'videos/v/style.json': {} }, t)
    const r = run(
      'source.mjs',
      ['fetch', 'page.md', 'videos/v', '--to', 'research/sources/1', '--json'],
      {
        cwd: dir
      }
    )
    assert.equal(r.code, 0, r.stderr)
    assert.equal(r.json().title, 'Why bread goes stale')
    for (const f of ['source.md', 'meta.json', 'map.json'])
      assert.ok(existsSync(join(dir, 'videos/v/research/sources/1', f)), f)
    assert.ok(!existsSync(join(dir, 'videos/v/source')))
    const map = run('source.mjs', ['map', 'videos/v', '--to', 'research/sources/1', '--json'], {
      cwd: dir
    })
    assert.equal(map.code, 0, map.stderr)
    assert.match(read(dir, 'videos/v/research/sources/1/source.md'), /Why bread goes stale/)
  })

  test('a folder outside the video folder is refused', (t) => {
    const dir = tmpProject({ 'page.md': PAGE, 'videos/v/style.json': {} }, t)
    for (const to of ['../out', '/tmp/x', 'a/../../b', 'a//b'])
      assert.equal(
        run('source.mjs', ['fetch', 'page.md', 'videos/v', '--to', to], { cwd: dir }).code,
        1,
        to
      )
  })
})
