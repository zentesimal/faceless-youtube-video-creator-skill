#!/usr/bin/env node
// Renders a look's preview: six sample slides (a headline, a scene, a doc, a number, a table and a dark punch)
// in any preset, as one 3×2 sheet. It is how every styles/<name>/preview.png is made, and a way to try a look
// (yours in styles/my-<name>/ included) before using it in a video. Free and local: slides only, no voice.
//
//   node preview-style.mjs <preset> [--out <file.png>] [--lang es] [--theme '{"main":"#…"}']
//   node preview-style.mjs --all [--sheet <file.png>]   # every preset into styles/<name>/preview.png, and one sheet
//   node preview-style.mjs --sheet <file.png>           # the sheet only, from the previews already there
//
// Default output: styles/<preset>/preview.png. --theme merges into the preset's theme for a quick colour try.
// Needs Playwright's Chromium (npm install && npx playwright install chromium), as the renderer does.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, listPresets } from './style.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const styles = resolve(here, '../styles')
const args = process.argv.slice(2)
const flag = (n, d) => {
  const i = args.indexOf(n)
  return i < 0 ? d : (args[i + 1] ?? d)
}
const stop = (m) => {
  console.error('PROBLEM: ' + m)
  process.exit(2)
}

const DECK = {
  en: [
    [
      'HOOK',
      {
        layout: 'statement',
        text: "Your AI sounds sure.\nThat doesn't make it right.",
        highlight: 'right.'
      },
      'Your AI sounds sure. That does not make it right.'
    ],
    [
      'HOOK',
      {
        layout: 'scene',
        bg: 'office',
        cast: [{ who: 'person', pose: 'shrug', say: 'Where did that come from?' }, 'robot:think'],
        props: ['chart']
      },
      'Where did that come from?'
    ],
    [
      'HOOK',
      {
        layout: 'doc',
        title: 'The notes behind a video',
        file: 'research.md',
        lines: [
          '1. What does the viewer need to know?',
          '   Answered, sources [1][2].',
          '2. Is the number still true?',
          '   UNVERIFIED: left out of the script.'
        ],
        on: [2, 3]
      },
      'Every claim gets a source.'
    ],
    [
      'HOOK',
      { layout: 'number', from: '332', value: '10', label: 'pauses over a third of a second' },
      'From three hundred and thirty two pauses to ten.'
    ],
    [
      'HOOK',
      {
        layout: 'table',
        title: 'Searches a month',
        columns: ['Search', 'Spain', 'Mexico'],
        rows: [
          ['how to make videos with AI', '1,600', '2,900'],
          ['faceless channel', '20', 'no data']
        ],
        mark: [0]
      },
      'Searches a month, by country.'
    ],
    [
      'SUMMARY',
      {
        layout: 'statement',
        text: 'The AI produces.\nYou decide.',
        highlight: 'You decide.',
        theme: 'dark'
      },
      'The AI produces. You decide.'
    ]
  ],
  es: [
    [
      'HOOK',
      {
        layout: 'statement',
        text: 'Tu IA suena segura.\nEso no la hace correcta.',
        highlight: 'correcta.'
      },
      'Tu IA suena segura. Eso no la hace correcta.'
    ],
    [
      'HOOK',
      {
        layout: 'scene',
        bg: 'office',
        cast: [{ who: 'person', pose: 'shrug', say: '¿De dónde ha salido eso?' }, 'robot:think'],
        props: ['chart']
      },
      '¿De dónde ha salido eso?'
    ],
    [
      'HOOK',
      {
        layout: 'doc',
        title: 'Las notas detrás de un vídeo',
        file: 'research.md',
        lines: [
          '1. ¿Qué necesita saber quien lo ve?',
          '   Respondido, fuentes [1][2].',
          '2. ¿Sigue siendo cierto el dato?',
          '   SIN VERIFICAR: fuera del guion.'
        ],
        on: [2, 3]
      },
      'Cada dato lleva su fuente.'
    ],
    [
      'HOOK',
      {
        layout: 'number',
        from: '332',
        value: '10',
        label: 'pausas de más de un tercio de segundo'
      },
      'De trescientas treinta y dos pausas a diez.'
    ],
    [
      'HOOK',
      {
        layout: 'table',
        title: 'Búsquedas al mes',
        columns: ['Búsqueda', 'España', 'México'],
        rows: [
          ['cómo hacer vídeos con IA', '1.600', '2.900'],
          ['canal sin cara', '20', 'sin datos']
        ],
        mark: [0]
      },
      'Búsquedas al mes, por país.'
    ],
    [
      'SUMMARY',
      {
        layout: 'statement',
        text: 'La IA produce.\nTú decides.',
        highlight: 'Tú decides.',
        theme: 'dark'
      },
      'La IA produce. Tú decides.'
    ]
  ]
}

/** The deck in the look's own terms: a dark look (theme "mode": "dark") gets a night scene and a light punch. */
function script(lang, darkLook) {
  const out = []
  let section = null
  for (const [tag, base, line] of DECK[lang]) {
    const cue = { ...base }
    if (darkLook && cue.layout === 'scene') cue.bg = 'night'
    if (darkLook && cue.theme === 'dark') cue.theme = 'light'
    const head = tag.includes(']') ? `## [${tag}` : `## [${tag}]`
    if (head !== section) out.push(head)
    section = head
    out.push(`> SLIDE ${JSON.stringify(cue)}`, line)
  }
  return out.join('\n') + '\n'
}

async function preview(name, outFile) {
  if (!existsSync(join(styles, name, 'style.json'))) stop(`no styles/${name}/style.json`)
  const lang = flag('--lang', 'en')
  if (!DECK[lang]) stop(`--lang is ${Object.keys(DECK).join(' or ')}`)
  let theme
  try {
    theme = flag('--theme', null) ? JSON.parse(flag('--theme')) : undefined
  } catch {
    stop('--theme is a JSON object, e.g. \'{"main":"#c0392b"}\'')
  }
  const dir = mkdtempSync(join(tmpdir(), 'faceless-preview-'))
  try {
    writeFileSync(join(dir, 'faceless-youtube.config.json'), '{}\n')
    const W = join(dir, 'videos', 'preview')
    mkdirSync(W, { recursive: true })
    const preset = JSON.parse(readFileSync(join(styles, name, 'style.json'), 'utf8'))
    const darkLook = (theme?.mode || preset.theme?.mode) === 'dark'
    writeFileSync(join(W, 'script.md'), script(lang, darkLook))
    writeFileSync(
      join(W, 'style.json'),
      JSON.stringify({ preset: name, language: lang, ...(theme ? { theme } : {}) }, null, 2)
    )
    const r = spawnSync(process.execPath, [join(here, 'render-video.mjs'), W, '--slides'], {
      cwd: dir,
      encoding: 'utf8'
    })
    if (r.status !== 0) stop(`${name}: the slides didn't render\n${r.stderr || r.stdout}`)
    const pngs = [1, 2, 3, 4, 5, 6].map((i) =>
      join(W, 'video', 'slides', `s${String(i).padStart(3, '0')}.png`)
    )
    for (const p of pngs) if (!existsSync(p)) stop(`${name}: ${p} is missing`)
    const imgs = pngs
      .map((p) => `<img src="data:image/png;base64,${readFileSync(p).toString('base64')}">`)
      .join('')
    const browser = await launchBrowser()
    const page = await browser.newPage({ viewport: { width: 1940, height: 750 } })
    await page.setContent(
      `<style>body{margin:0;background:#ddd;display:grid;grid-template-columns:repeat(3,640px);gap:10px;padding:10px;width:1940px;box-sizing:border-box}img{width:640px;height:360px;display:block}</style>${imgs}`
    )
    mkdirSync(dirname(outFile), { recursive: true })
    await page.screenshot({ path: outFile, clip: { x: 0, y: 0, width: 1940, height: 750 } })
    await browser.close()
    console.log(`${name}: ${outFile}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Every preset's preview.png in one image, two columns, each named (the README's docs/styles.png). */
async function sheet(outFile) {
  const items = listPresets().filter((n) => existsSync(join(styles, n, 'preview.png')))
  const cells = items
    .map(
      (n) =>
        `<figure><img src="data:image/png;base64,${readFileSync(join(styles, n, 'preview.png')).toString('base64')}"><figcaption>${n}</figcaption></figure>`
    )
    .join('')
  const rows = Math.ceil(items.length / 2)
  const height = 20 + rows * (375 + 44 + 20)
  const browser = await launchBrowser()
  const page = await browser.newPage({ viewport: { width: 1980, height } })
  await page.setContent(
    `<style>body{margin:0;background:#fff;display:grid;grid-template-columns:repeat(2,970px);gap:20px;padding:20px 10px;width:1980px;box-sizing:border-box;font:600 26px/1 system-ui,sans-serif;color:#222}figure{margin:0}img{width:970px;height:375px;display:block}figcaption{padding:10px 2px 8px}</style>${cells}`
  )
  mkdirSync(dirname(outFile), { recursive: true })
  await page.screenshot({ path: outFile, fullPage: true })
  await browser.close()
  console.log(`sheet: ${outFile} (${items.join(', ')})`)
}

if (args.includes('--all')) {
  for (const name of listPresets()) await preview(name, join(styles, name, 'preview.png'))
  if (flag('--sheet', null)) await sheet(resolve(flag('--sheet')))
} else if (flag('--sheet', null)) {
  await sheet(resolve(flag('--sheet')))
} else {
  const name = args.find(
    (a, i) =>
      !a.startsWith('--') && !['--out', '--lang', '--theme', '--sheet'].includes(args[i - 1])
  )
  if (!name) {
    console.error(
      `usage: preview-style.mjs <preset> [--out <file.png>] [--lang es] | --all\npresets: ${listPresets().join(', ')}`
    )
    process.exit(1)
  }
  await preview(name, resolve(flag('--out', join(styles, name, 'preview.png'))))
}
