// theme "css" in the real slide page: a look's own rules apply to the slide, a list of lines works like a string,
// and a slide whose look has none drops them. Skipped when Playwright or a Chromium can't start.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { launchBrowser } from '../scripts/style.mjs'
import { SKILL } from './helpers.mjs'

let browser = null
let skip = false
try {
  browser = await launchBrowser()
} catch (e) {
  skip = `no headless Chromium (${e.message.split('\n')[0]}): npm install, then npx playwright install chromium`
}

const pageFile = (() => {
  if (skip) return null
  const dir = mkdtempSync(join(tmpdir(), 'faceless-css-'))
  const asset = (f) => readFileSync(join(SKILL, 'assets', f), 'utf8')
  const html = asset('slide.html')
    .replace('/*FONTS*/', '')
    .replace('/*DOODLES*/', () => asset('doodles.js'))
    .replace('/*SCENES*/', () => asset('scenes.js'))
    .replace('/*SCREENS*/', () => asset('screens.js'))
  const p = join(dir, 'slide.html')
  writeFileSync(p, html)
  return { p, dir }
})()
after(async () => {
  await browser?.close()
  if (pageFile) rmSync(pageFile.dir, { recursive: true, force: true })
})

describe('theme css', { skip }, () => {
  test('applies a look’s own rules, as a string or a list, and drops them on a look without', async () => {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(pathToFileURL(pageFile.p).href)
    const S = {
      layout: 'statement',
      text: 'Casi nada de esto\nestá en la app gratis.',
      highlight: 'la app gratis'
    }
    const show = (theme) =>
      page.evaluate(([S, C]) => window.show(S, C), [S, { brand: false, lang: 'es', theme }])
    const look = () =>
      page.evaluate(() => {
        const h = document.querySelector('.h')
        const hl = document.querySelector('.h .hl')
        return {
          upper: getComputedStyle(h).textTransform,
          hlColor: getComputedStyle(hl).color,
          tags: document.querySelectorAll('#theme-css').length
        }
      })

    await show({ css: '.h{text-transform:uppercase} .h .hl{color:rgb(255, 255, 255)}' })
    assert.deepEqual(await look(), { upper: 'uppercase', hlColor: 'rgb(255, 255, 255)', tags: 1 })

    await show({ css: ['.h{text-transform:uppercase}', '.h .hl{color:rgb(0, 0, 255)}'] })
    assert.deepEqual(await look(), { upper: 'uppercase', hlColor: 'rgb(0, 0, 255)', tags: 1 })

    await show({})
    const plain = await look()
    assert.equal(plain.upper, 'none')
    assert.equal(plain.tags, 0)
    assert.deepEqual(errors, [])
    await page.close()
  })
})
