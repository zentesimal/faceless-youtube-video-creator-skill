#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadScreen } from './screens.mjs'
import { channel, dataUrl, families, fontsCss, genPath, skill } from './style.mjs'

const USAGE = `usage: slide-spec.mjs <video folder> [--json] [--slide <id>] [render-video.mjs options]`

export function slidePage(style) {
  const ytIcon = join(skill, 'assets/youtube/youtube-icon.svg')
  return readFileSync(join(skill, 'assets/slide.html'), 'utf8')
    .replace('/*FONTS*/', () => fontsCss(style))
    .replace('/*DOODLES*/', () => readFileSync(join(skill, 'assets/doodles.js'), 'utf8'))
    .replace('/*SCENES*/', () => readFileSync(join(skill, 'assets/scenes.js'), 'utf8'))
    .replace('/*SCREENS*/', () => readFileSync(join(skill, 'assets/screens.js'), 'utf8'))
    .replace('__LOGO__', () => (style.brand && style.logo ? dataUrl(style.logo) : ''))
    .replace('__YTICON__', () => (existsSync(ytIcon) ? dataUrl(ytIcon) : ''))
}

export function slideChrome(style) {
  const ch = channel(style)
  return {
    brand: style.brand,
    name: ch.name,
    mascot: style.mascot,
    theme: style.theme,
    fonts: families(style),
    channel: ch,
    lang: style.language === 'es' ? 'es' : 'en',
    treat: style.screenTreat
  }
}

export function slideSpec(W, s, style, { frame = null, camera, onlySlides = false } = {}) {
  const problems = []
  const warnings = []
  const spec = {
    ...s,
    sec: undefined,
    say: undefined,
    beats: undefined,
    beatEnd: undefined,
    takes: undefined,
    tones: undefined,
    over: undefined,
    pin: undefined,
    unpin: undefined,
    _words: undefined,
    _pinList: undefined,
    _glued: undefined,
    glueNext: undefined,
    _over: frame == null && s._over?.length ? s._over : undefined,
    _pins: s._pins?.length
      ? frame == null
        ? s._pins
        : s._pins.map((p) => ({ ...p, _changed: false, _enter: false }))
      : undefined,
    _frame: frame ?? undefined,
    _camera: camera
  }
  if (s.layout === 'screen') {
    const r = loadScreen(W, s, style.language)
    if (r.error) problems.push(r.error)
    else spec._scr = r.scr
  }
  if (s.layout === 'image' && s.src) {
    const p = resolve(W, s.src)
    if (!existsSync(p)) problems.push(`image not found: ${s.src}`)
    else spec._src = dataUrl(p)
  }
  // generated pictures (scripts/gen-images.mjs): an illustration (one picture, or `layers`: a backdrop and
  // cut-outs), or a scene's background. Returns a data URL, or null after reporting it missing.
  const picture = (src, prompt, kind) => {
    const p = src ? resolve(W, src) : prompt ? genPath(W, prompt, style, kind) : null
    if (p && existsSync(p)) return dataUrl(p)
    const msg = src
      ? 'image not found: ' + src
      : 'picture not generated yet: run scripts/gen-images.mjs'
    if (onlySlides) warnings.push(msg + ' (placeholder for now)')
    else problems.push(msg)
    return null
  }
  if (s.layout === 'illustration' && Array.isArray(s.layers) && s.layers.length) {
    const got = s.layers.map((l, j) => ({
      src: picture(l.src, l.prompt, j ? 'layer' : 'backdrop'),
      depth: l.depth ?? (s.layers.length > 1 ? j / (s.layers.length - 1) : 1),
      blur: l.blur,
      // where the cut-out's centre goes in the 1920×1080 frame, and its size (cut-outs come back centred)
      x: l.x,
      y: l.y,
      scale: l.scale
    }))
    if (got.every((l) => l.src)) spec._layers = got
  } else if (s.layout === 'illustration') {
    const u = picture(s.src, s.prompt, 'illustration')
    if (u) spec._src = u
  } else if (s.layout === 'scene' && s.bg && typeof s.bg === 'object') {
    const u = picture(s.bg.src, s.bg.prompt, 'background')
    if (u) spec._bg = u
  }
  return { spec, problems, warnings }
}

function cli(args) {
  const json = args.includes('--json')
  const at = args.indexOf('--slide')
  const only = at >= 0 ? args[at + 1] : null
  const rest = args.filter((a, i) => a !== '--json' && (at < 0 || (i !== at && i !== at + 1)))
  if (!rest[0] || rest[0].startsWith('--') || (at >= 0 && !only)) {
    console.error(USAGE)
    process.exit(1)
  }
  const here = dirname(fileURLToPath(import.meta.url))
  const r = spawnSync(process.execPath, [join(here, 'render-video.mjs'), ...rest, '--specs'], {
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit']
  })
  if (r.error) throw r.error
  if (!r.stdout.trim()) process.exit(r.status ?? 1)
  const out = JSON.parse(r.stdout)
  if (only) {
    out.slides = out.slides.filter((x) => x.id === only)
    out.problems = out.problems.filter((x) => x.slide === only)
    out.warnings = out.warnings.filter((x) => x.slide === only)
    if (!out.slides.length) {
      console.error(`slide-spec: no slide ${only}`)
      process.exit(1)
    }
  }
  if (json) process.stdout.write(JSON.stringify(out) + '\n')
  else {
    for (const x of out.slides)
      console.log(
        `${x.id}${x.frame == null ? '' : '.' + (x.frame + 1)} · ${x.layout}${x.line ? ' · script line ' + x.line : ''}`
      )
    for (const p of out.problems)
      console.error(`PROBLEM [${p.slide}, line ${p.line}]: ${p.message}`)
    for (const w of out.warnings)
      console.error(`warning [${w.slide}, line ${w.line}]: ${w.message}`)
  }
  process.exitCode = out.problems.length ? 2 : 0
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) cli(process.argv.slice(2))
