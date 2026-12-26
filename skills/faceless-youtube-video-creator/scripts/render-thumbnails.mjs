#!/usr/bin/env node
// Renders the A/B YouTube thumbnails from a spec.json, locally, with headless Chrome (Playwright).
//
//   node render-thumbnails.mjs <spec.json> [--only A] [--out <dir>] [--vertical] [--pick A] [--gallery]
//
//   → <out>/thumb-<V>.png   1280×720 per variant (JPEG fallback thumb-<V>.jpg if the PNG is over 2 MB)
//   → <out>/compare.png     every variant at 640, 360 and 168 px wide, with the title under it
//
// A Short's cover (spec "format": "short", the Short's style.json "format": "short", or --vertical):
//   → <out>/cover-<V>.png   1080×1920 per variant
//   → <out>/compare.png     every variant on the Shorts shelf (360 px), in a profile grid's 3:4 crop and small
//   --pick A                copies cover-A.png to cover.png (the one that ships) and records "picked" in the spec
//   A `generated` cover draws its headline at the top of a tall picture (cover/gen/<hash>.png, 864×1536, made by
//   `gen-images.mjs <the Short's folder> --thumbs`).
//
// --gallery (or spec "gallery": true): the first round, before the A/B test. The spec holds the same claim drawn in
// 6–8 layouts (thumbs/gallery.json, or cover/gallery.json for a Short; one variant per layout, named after it).
// The pictures go in gallery/ next to it, and instead of compare.png it writes
//   → gallery/gallery.png   every variant at a feed size and at 168 px, labelled, for the user to pick 2–3
// The picks are then copied into thumbs/spec.json as A, B (and C).
// <out> defaults to the spec's folder. Spec fields: ../references/thumbnail-playbook.md.
// A `generated` variant draws its headline over a picture: image.src, else thumbs/gen/<hash>.png made by
// `gen-images.mjs <$W> --thumbs` (thumb-image.mjs). With an OpenAI key that's variant C, next to A and B. A `[name]` token in any headline is drawn as the logo file
// logos/<name>.svg|png|webp|jpg next to the spec (the user supplies it; the skill ships no third-party logos).
// Exit code 2 = a variant overflows or breaks a rule (shorten the copy and re-run). Warnings include the direct-claim
// check (claims.mjs): a headline that asks, labels the topic or hypes instead of stating the video's claim.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { claimWarnings } from './claims.mjs'
import { note, problem, progress, stage, warning, wrote } from './jsonl.mjs'
import { channel, dataUrl, families, fontsCss, launchBrowser, loadStyle, skill } from './style.mjs'
import { thumbImagePath } from './thumb-image.mjs'

const args = process.argv.slice(2)
const stop = (m, code = 1, at) => {
  problem('render-thumbnails: ' + m, at)
  process.exit(code)
}
const flag = (name) => {
  const i = args.indexOf(name)
  return i < 0 ? null : (args[i + 1] ?? '')
}
const specPath = args[0] && resolve(args[0])
if (!specPath || !existsSync(specPath))
  stop('usage: render-thumbnails.mjs <spec.json> [--only A] [--out <dir>] [--vertical] [--pick A]')
const specDir = dirname(specPath)
let out = resolve(flag('--out') || specDir)
const only = flag('--only')
const pick = flag('--pick')
const galleryMode = args.includes('--gallery')

let spec
try {
  spec = JSON.parse(readFileSync(specPath, 'utf8'))
} catch (e) {
  stop('spec is not valid JSON: ' + e.message)
}
// --pick: the approved cover becomes cover.png (no render)
if (pick) {
  const from = ['png', 'jpg'].map((e) => join(out, `cover-${pick}.${e}`)).find((f) => existsSync(f))
  if (!from) stop(`--pick ${pick}: no cover-${pick}.png in ${out} (render first)`)
  const to = join(out, 'cover' + extname(from))
  copyFileSync(from, to)
  spec.picked = pick
  writeFileSync(specPath, JSON.stringify(spec, null, 2) + '\n')
  console.log(`wrote ${to}  (variant ${pick}; "picked" saved in the spec)`)
  wrote('cover', to, { variant: pick })
  process.exit(0)
}
const variants = Object.entries(spec.variants || {}).filter(([k]) => !only || k === only)
if (!variants.length) stop('spec has no variants' + (only ? ' named ' + only : ''))
const gallery = galleryMode || spec.gallery === true
// the gallery's pictures go in a gallery/ folder next to the spec, apart from the A/B thumbnails
if (gallery && !flag('--out')) out = join(specDir, 'gallery')
mkdirSync(out, { recursive: true })
if (!only && variants.length < 2 && !gallery)
  console.warn('render-thumbnails: an A/B test needs 2 variants')

// the video's look: $W/style.json next to thumbs/ (story = no logo, no mascot, the moodboard's colours and fonts)
const style = loadStyle(dirname(specDir))
// a Short's cover: 1080×1920 (spec in $W/shorts/<n>-<slug>/cover/, next to the Short's style.json)
const VERT = args.includes('--vertical') || spec.format === 'short' || style.format === 'short'
const [TW, TH] = VERT ? [1080, 1920] : [1280, 720]
const prefix = VERT ? 'cover' : 'thumb'
// the channel name under the title on the compare sheet: always the configured channel for the video's
// language (config / channel.md), never a name typed into the spec
const channelName = channel(style).name
if (spec.channel && spec.channel !== channelName)
  console.warn(
    `render-thumbnails: spec "channel" (${spec.channel}) ignored: using the configured channel, ${channelName || '(none configured)'}`
  )
const fonts = fontsCss(style)
const themeCss = (() => {
  const t = style.theme
  const f = families(style)
  return `<style>#stage{--ground:${t.ground};--main:${t.main};--second:${t.second};--accent:${t.accent};${t.marker ? `--marker:${t.marker};` : ''}font-family:${f.body}}#stage .headline{font-family:${f.display}}</style>`
})()
const imgUrl = (p) => {
  if (!/\.(png|jpe?g|webp|svg)$/i.test(p)) stop('pictures must be .png, .jpg, .webp or .svg: ' + p)
  return dataUrl(p)
}
const logo = style.logo ? dataUrl(style.logo) : ''
const template = readFileSync(join(skill, 'assets/thumbnail.html'), 'utf8').replace(
  '<html>',
  VERT ? '<html class="vertical">' : '<html>'
)
const doodlesJs = readFileSync(join(skill, 'assets/doodles.js'), 'utf8')
const scenesJs = readFileSync(join(skill, 'assets/scenes.js'), 'utf8')
// condensed display faces for the feed layouts (question, title, mood), bundled under the OFL
// plus the two hand-drawn faces of the notebook layout, shipped with the paint-explainer and sketch-explainer styles
const feedFonts = [
  ['Anton', 'assets/fonts/Anton.woff2'],
  ['Oswald', 'assets/fonts/Oswald.woff2'],
  ['PermanentMarker', 'styles/paint-explainer/fonts/PermanentMarker.woff2'],
  ['PatrickHand', 'styles/sketch-explainer/fonts/PatrickHand.woff2']
]
  .map(([f, rel]) => {
    const file = join(skill, rel)
    if (!existsSync(file)) return ''
    const src = 'data:font/woff2;base64,' + readFileSync(file).toString('base64')
    return `@font-face{font-family:'${f}';src:url(${src}) format('woff2');font-weight:${f === 'Oswald' ? '200 700' : '400'};font-display:block}`
  })
  .join('')

// ---------- browser ----------
let browser
try {
  browser = await launchBrowser([
    '--font-render-hinting=none',
    '--force-color-profile=srgb',
    '--disable-lcd-text'
  ])
} catch (e) {
  stop(e.message)
}

const page = await browser.newPage({ viewport: { width: TW, height: TH }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const kb = (p) => Math.round(statSync(p).size / 1024)
const rendered = []
let failed = false

stage('thumbnails', variants.length)
for (const [name, v] of variants) {
  if (v.photo && !existsSync(resolve(specDir, v.photo)))
    stop(`variant ${name}: photo not found: ${v.photo}`, 1, { variant: name })
  const photo = v.photo ? imgUrl(resolve(specDir, v.photo)) : ''
  // generated: the picture behind the headline (thumb-image.mjs)
  let genImg = ''
  // the reaction look with no `image` at all: the template draws it from the vector library (no OpenAI key needed)
  if (v.layout === 'generated' && v.look === 'reaction' && !v.image)
    console.log(
      `  [${name}] reaction look, no picture: drawn from the vector library (mascot + objects)`
    )
  else if (v.layout === 'generated') {
    const p = thumbImagePath(v, specDir, style, VERT)
    if (!existsSync(p))
      stop(
        v.image?.src
          ? `variant ${name}: image.src not found: ${v.image.src}`
          : v.image?.prompt
            ? `variant ${name}: no picture yet at ${p.replace(dirname(specDir) + '/', '')}: run gen-images.mjs ${dirname(specDir)} --thumbs (or set image.src)`
            : `variant ${name}: a generated variant needs "image": { "prompt": … } or { "src": … }`,
        1,
        { variant: name }
      )
    genImg = imgUrl(p)
  }
  // [name] tokens: inline logos from logos/<name>.(svg|png|webp|jpg) next to the spec
  const logos = {}
  const missingLogos = []
  for (const [, n] of String(v.text || '').matchAll(/\[([a-z0-9][\w.-]*)\]/gi)) {
    const f = ['svg', 'png', 'webp', 'jpg']
      .map((e) => join(specDir, 'logos', `${n}.${e}`))
      .find((x) => existsSync(x))
    if (f) logos[n] = imgUrl(f)
    else missingLogos.push(`logo [${n}] not found: add logos/${n}.svg (or .png) next to the spec`)
  }
  if (VERT && v.layout === 'generated' && v.textSide && v.textSide !== 'top')
    warning(
      `  warning [${name}]: textSide "${v.textSide}" ignored: a cover's headline always goes at the top`,
      { variant: name }
    )
  const paint = style.story && style.theme.texture === 'paint'
  // the video's language goes along (the news layout's default bar: "Última hora" / "Breaking")
  const variant = {
    lang: style.language,
    ...(style.story ? { logo: false, mascot: 'none', paint, ...v } : v)
  }
  const html = template
    .replace('/*FONTS*/', () => fonts + feedFonts)
    .replace('</head>', () => themeCss + '</head>')
    .replace('/*DOODLES*/', () => doodlesJs)
    .replace('/*SCENES*/', () => scenesJs)
    .replace('/*VARIANT*/ null', () => JSON.stringify(variant).replace(/</g, '\\u003c'))
    .replace('__LOGO__', () => logo)
    .replace('__PHOTO__', () => photo)
    .replace('__GENIMG__', () => genImg)
    .replace('/*LOGOS*/ null', () => JSON.stringify(logos))
  const pagePath = join(out, `.${prefix}-${name}.html`)
  writeFileSync(pagePath, html)
  errors.length = 0
  await page.goto(pathToFileURL(pagePath).href)
  await page.evaluate(() => document.fonts.ready)
  // re-run the fit once the fonts are in (the first pass may have measured a fallback font)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  rmSync(pagePath, { force: true })
  if (errors.length)
    stop(`variant ${name}: template error: ${errors.join(' | ')}`, 2, { variant: name })
  const { issues, warnings, textSize, words } = await page.evaluate(() => window.check())
  let file = join(out, `${prefix}-${name}.png`)
  await page.screenshot({ path: file })
  if (statSync(file).size > 2 * 1024 * 1024) {
    rmSync(file)
    file = join(out, `${prefix}-${name}.jpg`)
    await page.screenshot({ path: file, type: 'jpeg', quality: 90 })
  }
  console.log(
    `wrote ${file}  (${TW}×${TH}, ${kb(file)} KB, ${v.layout || 'bold'}, headline ${words} words` +
      (textSize ? ` at ${textSize}px` : '') +
      ')'
  )
  for (const w of [...claimWarnings(v, { clickbait: style.clickbait }), ...warnings])
    warning(`  warning [${name}]: ${w}`, { variant: name })
  for (const i of [...missingLogos, ...issues])
    problem(`  PROBLEM [${name}]: ${i}`, { variant: name })
  if (issues.length || missingLogos.length) failed = true
  rendered.push({ name, file, hypothesis: v.hypothesis, layout: v.layout || 'bold', look: v.look })
  wrote('thumbnail', file, { variant: name })
  progress({ variant: name })
}

// ---------- gallery: every layout side by side, at a feed size and at 168 px, to pick from ----------
if (gallery && rendered.length) {
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
    )
  const [big, small] = VERT ? [240, 100] : [420, 168]
  const cols = VERT ? 5 : 3
  const cells = rendered
    .map((r) => {
      const img = dataUrl(r.file)
      const h = (w) => Math.round((w * TH) / TW)
      return (
        `<figure><img src="${img}" style="width:${big}px;height:${h(big)}px">` +
        `<div class="cap"><img src="${img}" style="width:${small}px;height:${h(small)}px">` +
        `<div><b>${esc(r.name)}</b><span>${esc(r.layout + (r.look ? ' · ' + r.look : ''))}</span>` +
        (r.hypothesis ? `<i>${esc(r.hypothesis)}</i>` : '') +
        `</div></div></figure>`
      )
    })
    .join('')
  const sheet = `<!doctype html><meta charset="utf-8"><style>${fonts}
    body{margin:0;padding:36px 40px;background:#f2f2f2;font-family:Inter,system-ui,sans-serif;color:#0f0f0f;width:max-content}
    h1{font-size:22px;margin:0 0 6px}p{margin:0 0 24px;color:#555;font-size:16px}
    .grid{display:grid;grid-template-columns:repeat(${cols},${big}px);gap:34px 28px}
    figure{margin:0}img{display:block;border-radius:10px}
    .cap{display:flex;gap:12px;margin-top:10px;align-items:flex-start}
    .cap div{display:flex;flex-direction:column;gap:3px;font-size:14px;line-height:1.3;min-width:0}
    .cap b{font:700 15px JetBrainsMono,monospace;letter-spacing:.06em;text-transform:uppercase}
    .cap span{color:#606060;font-size:13px}.cap i{color:#444;font-size:12.5px;font-style:normal}</style>
    <h1>${esc(spec.title || 'Thumbnail gallery')}</h1><p>${esc(spec.hypothesis || 'Pick 2–3 for the A/B test')}</p><div class="grid">${cells}</div>`
  const sheetPath = join(out, '.gallery.html')
  writeFileSync(sheetPath, sheet)
  const p2 = await browser.newPage({ viewport: { width: 1400, height: 400 }, deviceScaleFactor: 1 })
  await p2.goto(pathToFileURL(sheetPath).href)
  await p2.evaluate(() => document.fonts.ready)
  const galleryPng = join(out, 'gallery.png')
  await p2.screenshot({ path: galleryPng, fullPage: true })
  rmSync(sheetPath, { force: true })
  console.log(
    `wrote ${galleryPng}  (${rendered.length} layouts at ${big} and ${small} px; pick 2–3 and copy them into thumbs/spec.json as A, B, C)`
  )
  wrote('gallery', galleryPng)
}

// ---------- compare sheet: how each variant reads in a feed ----------
if (rendered.length && !gallery) {
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
    )
  const sizes = VERT ? [360, 220, 120] : [640, 360, 168]
  const caption = `<figcaption><b>${esc(spec.title || '')}</b><span>${esc(channelName)}</span></figcaption>`
  const cell = (r, w) =>
    `<figure style="width:${w}px"><img src="${dataUrl(r.file)}" style="width:${w}px;height:${Math.round((w * TH) / TW)}px">` +
    (w >= 300 ? caption : '') +
    `</figure>`
  // a cover: the Shorts shelf (title over the bottom), a profile grid's 3:4 centre crop, and small
  const vcells = (r) => {
    const img = dataUrl(r.file)
    return (
      `<figure style="width:360px"><div class="shelf"><img src="${img}" style="width:360px;height:640px">` +
      `<div class="over"><b>${esc(spec.title || '')}</b></div></div><figcaption><span>Shorts shelf</span></figcaption></figure>` +
      `<figure style="width:220px"><img src="${img}" style="width:220px;height:293px;object-fit:cover">` +
      `<figcaption><span>Profile grid (3:4 crop)</span></figcaption></figure>` +
      `<figure style="width:120px"><img src="${img}" style="width:120px;height:213px"></figure>`
    )
  }
  const rows = rendered
    .map(
      (r) =>
        `<section><h2>Variant ${esc(r.name)}</h2><div class="row">${VERT ? vcells(r) : sizes.map((w) => cell(r, w)).join('')}</div></section>`
    )
    .join('')
  const sheet = `<!doctype html><meta charset="utf-8"><style>${fonts}
    body{margin:0;padding:36px 40px;background:#f2f2f2;font-family:Inter,system-ui,sans-serif;color:#0f0f0f;width:max-content}
    h1{font-size:22px;margin:0 0 6px}p{margin:0 0 24px;color:#555;font-size:16px}
    h2{font:700 15px JetBrainsMono,monospace;letter-spacing:.1em;text-transform:uppercase;color:#555;margin:0 0 10px}
    section{margin-bottom:30px}.row{display:flex;gap:28px;align-items:flex-start}
    figure{margin:0}img{display:block;border-radius:12px}
    figcaption{display:flex;flex-direction:column;gap:4px;margin-top:10px;font-size:15px;line-height:1.3}
    figcaption span{color:#606060;font-size:13px}
    .shelf{position:relative}.shelf .over{position:absolute;left:0;right:0;bottom:0;padding:40px 14px 14px;
    border-radius:0 0 12px 12px;background:linear-gradient(transparent,rgba(0,0,0,.75));color:#fff;font-size:15px;line-height:1.3}</style>
    <h1>${esc(spec.title || 'Thumbnail test')}</h1><p>${esc(spec.hypothesis || '')}</p>${rows}`
  const sheetPath = join(out, '.compare.html')
  writeFileSync(sheetPath, sheet)
  const p2 = await browser.newPage({ viewport: { width: 1400, height: 400 }, deviceScaleFactor: 1 })
  await p2.goto(pathToFileURL(sheetPath).href)
  await p2.evaluate(() => document.fonts.ready)
  const compare = join(out, 'compare.png')
  await p2.screenshot({ path: compare, fullPage: true })
  rmSync(sheetPath, { force: true })
  console.log(
    `wrote ${compare}  (` +
      (VERT
        ? 'each cover on the Shorts shelf, in a 3:4 grid crop and small'
        : `each variant at ${sizes.join(', ')} px wide`) +
      ')'
  )
  wrote('compare', compare)
  if (VERT && !only && !failed && rendered.length > 1)
    console.log(
      `once one is approved: render-thumbnails.mjs ${args[0]} --pick <${rendered.map((r) => r.name).join('|')}>  → cover.png`
    )
}

await browser.close()
if (failed) {
  note('render-thumbnails: fix the problems above and re-run.')
  process.exit(2)
}
