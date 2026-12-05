// assets/scenes.js builds the slide backgrounds as SVG strings. It is a browser script (it sets window.scene), but
// uses no DOM, so it runs here in a bare VM context.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import vm from 'node:vm'
import { SKILL } from './helpers.mjs'

const ctx = { window: {} }
vm.runInNewContext(readFileSync(join(SKILL, 'assets', 'scenes.js'), 'utf8'), ctx)
const scene = ctx.window.scene

// every opening tag of an element with the `cloud` class, and the tag right after it
const clouds = (svg) =>
  [...svg.matchAll(/<(\w+)([^>]*\bclass="[^"]*\bcloud\b[^"]*"[^>]*)>\s*(<[^>]+>)?/g)].map((m) => ({
    attrs: m[2],
    inner: m[3] || ''
  }))

describe('scenes.js', () => {
  test('window.scene returns an SVG for a named background', () => {
    const r = scene({ bg: 'city' })
    assert.equal(typeof r.svg, 'string')
    assert.match(r.svg, /<svg|<g/)
  })

  // 0.6.6: the idle drift animates .cloud with a CSS transform, which replaces an SVG transform attribute on the
  // same element, so clouds placed with one jumped off-frame once the loop started ("blinking clouds")
  for (const bg of ['city', 'hills', 'dawn', 'sea'])
    test(`${bg}: clouds keep their position on an inner group, not on .cloud`, () => {
      const found = clouds(scene({ bg }).svg)
      assert.ok(found.length > 0, `${bg} draws clouds`)
      for (const c of found) {
        assert.doesNotMatch(c.attrs, /\stransform=/, `a .cloud element carries its own transform`)
        assert.match(
          c.inner,
          /^<g\s[^>]*transform="translate\(/,
          'the placement sits on an inner <g>'
        )
      }
    })

  test('slide.html still drifts the clouds by their .cloud class', () => {
    const html = readFileSync(join(SKILL, 'assets', 'slide.html'), 'utf8')
    assert.match(html, /svg\.scene \.cloud/)
  })
})
