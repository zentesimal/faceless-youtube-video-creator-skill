// Smoke test: render-video.mjs --slides turns a one-slide script into a slide PNG and a contact sheet, through the
// real slide template in headless Chromium. Skipped when Playwright or a Chromium can't start (no ffmpeg needed).
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { launchBrowser } from '../scripts/style.mjs'
import { run, tmpProject } from './helpers.mjs'

let skip = false
try {
  const browser = await launchBrowser()
  await browser.close()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install, then npx playwright install chromium`
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const isPng = (p) => readFileSync(p).subarray(0, 8).equals(PNG)

describe('render-video.mjs --slides', { skip }, () => {
  test('renders the slides of a tiny script', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        'videos/x/script.md': [
          '## [HOOK]',
          '> SLIDE {"layout":"statement","text":"Hello"}',
          'Hello there.',
          '> SLIDE {"layout":"points","heading":"Two habits","items":["Say the result","Show an example"],"bg":"city"}',
          'Say the result first, then show an example.',
          ''
        ].join('\n')
      },
      t
    )
    const r = run('render-video.mjs', ['videos/x', '--slides'], { cwd: dir, timeout: 120000 })
    assert.equal(r.code, 0, r.stderr)
    const slides = join(dir, 'videos/x/video/slides')
    for (const f of ['s001.png', 's002.png']) {
      assert.ok(existsSync(join(slides, f)), `${f} rendered`)
      assert.ok(isPng(join(slides, f)), `${f} is a PNG`)
    }
    assert.ok(isPng(join(dir, 'videos/x/video/sheet.png')), 'contact sheet')
    assert.equal(existsSync(join(dir, 'videos/x/video/.slide.html')), false, 'temp page removed')
  })
})

describe('preview-style.mjs', { skip }, () => {
  test("renders a dark look's six sample slides into one 1940×750 sheet", (t) => {
    const dir = tmpProject({}, t)
    const out = join(dir, 'kinetic.png')
    const r = run('preview-style.mjs', ['kinetic-type', '--out', out], {
      cwd: dir,
      timeout: 120000
    })
    assert.equal(r.code, 0, r.stderr)
    assert.ok(isPng(out))
    const b = readFileSync(out)
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1940, 750])
  })
})
