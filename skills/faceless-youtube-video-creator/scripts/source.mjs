#!/usr/bin/env node
// A video from something that already exists (SKILL.md §2c): a blog post, a web page, a doc, a PDF or a
// podcast or video transcript, read into the video's folder and mapped, so the brief starts from it.
//
//   node source.mjs fetch <url | file> <$W> [--kind post|page|doc|pdf|transcript] [--browser] [--json]
//        reads it into $W/source/: source.md (clean markdown: headings, paragraphs, lists, tables, quotes, code,
//        images as ![alt](url); a transcript as paragraphs that start with their [mm:ss]), meta.json (title,
//        author, date, language, where it came from) and map.json, then prints the map.
//        A URL is fetched as HTML (a PDF link is read as a PDF). --browser renders the page in Chromium first, for
//        pages built by JavaScript; it's tried by itself when the plain fetch finds almost no text.
//        Files: .md .markdown .txt .html .htm .srt .vtt, .pdf (needs `pdftotext`, from poppler) and .docx
//        (needs `pandoc`). Without the tool it stops with exit 3: read the file yourself, save its text as
//        $W/source/source.md, then run `map`.
//   node source.mjs map <$W> [--json]
//        (re)builds map.json from $W/source/source.md (after you cleaned it, or saved a file's text there
//        yourself) and prints it.
//   --to <folder>   both commands: a folder inside $W instead of source/, e.g. research/sources/3 for a page
//        opened during research (SKILL.md §2b), so the video's own source stays as it is.
//
// The map: title, author, date, language, words, the sections (headings with their words), the figures (each
// sentence with a number, with its section, or its [mm:ss] in a transcript), the images, tables, code blocks and
// quotes (candidates for proof on screen), the links, and a recommendation: the length, how many ideas, whether
// to research, with notes (a thin source, one that holds more than one video, no headings to follow).
// Exit 2 = nothing readable or a bad input; 3 = a tool that isn't installed (the message says what to do).
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// ---------- HTML → markdown (no dependencies; good enough for articles, docs and help pages) ----------
const ENT = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  middot: '·',
  bull: '•',
  copy: '©',
  reg: '®',
  trade: '™',
  euro: '€',
  pound: '£',
  times: '×',
  deg: '°',
  iexcl: '¡',
  iquest: '¿',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  ntilde: 'ñ',
  uuml: 'ü',
  Aacute: 'Á',
  Eacute: 'É',
  Iacute: 'Í',
  Oacute: 'Ó',
  Uacute: 'Ú',
  Ntilde: 'Ñ',
  ccedil: 'ç',
  agrave: 'à',
  egrave: 'è',
  ouml: 'ö',
  auml: 'ä',
  szlig: 'ß'
}
export const decode = (s) =>
  String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m
    }
    return ENT[e] ?? ENT[e.toLowerCase()] ?? m
  })
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
  return m ? decode(m[2] ?? m[3] ?? m[4] ?? '') : null
}
const absolute = (u, base) => {
  try {
    return new URL(u, base || undefined).href
  } catch {
    return u
  }
}
const inline = (s) =>
  decode(String(s).replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
const countWords = (s) => (String(s).match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).length

// the main content: the <article> (or <main>) when it holds the text, else the <body>
function mainHtml(html) {
  const body = (html.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [null, html])[1]
  for (const tag of ['article', 'main']) {
    const a = body.search(new RegExp(`<${tag}[\\s>]`, 'i'))
    const b = body.toLowerCase().lastIndexOf(`</${tag}>`)
    if (a >= 0 && b > a) {
      const inner = body.slice(a, b)
      if (countWords(inline(inner)) >= 150) return inner
    }
  }
  return body
}

export function htmlToMarkdown(html, base) {
  const keep = []
  const hold = (s) => `\u0000${keep.push(s) - 1}\u0000`
  let h = mainHtml(String(html))
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(
      /<(script|style|noscript|svg|template|iframe|form|button|select|nav|footer|aside|dialog)\b[\s\S]*?<\/\1>/gi,
      ''
    )
  // code blocks and tables first, held out of the whitespace clean-up
  h = h.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner) => {
    const code = decode(inner.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(
      /\n+$/,
      ''
    )
    return `\n\n${hold('```\n' + code + '\n```')}\n\n`
  })
  h = h.replace(/<table\b[\s\S]*?<\/table>/gi, (t) => {
    const rows = [...t.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)]
      .map((r) =>
        [...r[0].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) =>
          inline(c[1]).replace(/\|/g, '\\|')
        )
      )
      .filter((r) => r.length)
    if (!rows.length) return ''
    const n = Math.max(...rows.map((r) => r.length))
    const line = (r) => `| ${[...r, ...Array(n - r.length).fill('')].join(' | ')} |`
    const md = [
      line(rows[0]),
      `| ${Array(n).fill('---').join(' | ')} |`,
      ...rows.slice(1).map(line)
    ]
    return `\n\n${hold(md.join('\n'))}\n\n`
  })
  h = h.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = attr(tag, 'data-src') || attr(tag, 'src') || ''
    if (!src || src.startsWith('data:') || attr(tag, 'width') === '1') return ''
    return ` ![${(attr(tag, 'alt') || '').replace(/[[\]]/g, '')}](${absolute(src, base)}) `
  })
  h = h.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_, a, inner) => {
    const text = inline(inner.replace(/!\[/g, '\u0001['))
    const href = attr(`<a ${a}>`, 'href')
    const out =
      href && /^(https?:|\/|\.)/i.test(href) && text && !/^https?:/.test(text)
        ? `[${text}](${absolute(href, base)})`
        : text
    return out.replace(/\u0001/g, '!')
  })
  h = h.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, inner) => {
    const t = inline(inner)
    return t ? `\n\n${'#'.repeat(Number(n))} ${t}\n\n` : ''
  })
  h = h.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
    const t = inline(inner.replace(/<\/(p|div)>/gi, '\n'))
    return t ? `\n\n${hold('> ' + t)}\n\n` : ''
  })
  h = h
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, t) =>
      inline(t) ? ` **${inline(t)}** ` : ''
    )
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, t) =>
      inline(t) ? ` _${inline(t)}_ ` : ''
    )
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, t) => (inline(t) ? ` \`${inline(t)}\` ` : ''))
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/(ul|ol)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|header|li|figure|figcaption|dd|dt)>/gi, '\n\n')
    .replace(/<hr\b[^>]*>/gi, '\n\n---\n\n')
    .replace(/<[^>]+>/g, ' ')
  h = decode(h)
    .split('\n')
    .map((l) =>
      l
        .replace(/[ \t ]+/g, ' ')
        .replace(/ ([,.;:!?)])/g, '$1')
        .replace(/\*\* +/g, '** ')
        .trim()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^- *$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return h.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[Number(i)]) + '\n'
}

export function htmlMeta(html, base) {
  const meta = {}
  for (const tag of String(html).match(/<meta\b[^>]*>/gi) || []) {
    const k = (attr(tag, 'property') || attr(tag, 'name') || '').toLowerCase()
    const v = attr(tag, 'content')
    if (k && v && meta[k] === undefined) meta[k] = v.trim()
  }
  const ld = (key) => {
    const m = String(html).match(
      new RegExp(`"${key}"\\s*:\\s*(\\{[^}]*?"name"\\s*:\\s*"([^"]+)"|"([^"]+)")`)
    )
    return m ? decode(m[2] || m[3]) : null
  }
  const title =
    meta['og:title'] ||
    inline((String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '') ||
    inline((String(html).match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '')
  const canonical = (String(html).match(/<link\b[^>]*rel=["']?canonical["']?[^>]*>/i) || [])[0]
  const time = (String(html).match(/<time\b[^>]*datetime=["']([^"']+)["']/i) || [])[1]
  return {
    title: title || null,
    description: meta.description || meta['og:description'] || null,
    author: meta.author || meta['article:author'] || ld('author') || null,
    published: meta['article:published_time'] || ld('datePublished') || time || null,
    language: (String(html).match(/<html\b[^>]*\blang=["']?([a-z]{2})/i) || [])[1] || null,
    canonical: canonical ? absolute(attr(canonical, 'href'), base) : null,
    type: meta['og:type'] || null
  }
}

// ---------- transcripts (.srt, .vtt) → paragraphs with their [mm:ss] ----------
const mmss = (t) =>
  t >= 3600
    ? `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`
    : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
export function subtitlesToMarkdown(text, every = 45) {
  const cues = []
  let t = 0
  for (const raw of String(text).replace(/\r/g, '').split('\n')) {
    const l = raw.trim()
    const time = l.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,]\d{1,3}\s*-->/)
    if (time) {
      t = Number(time[1] || 0) * 3600 + Number(time[2]) * 60 + Number(time[3])
      continue
    }
    if (
      !l ||
      /^WEBVTT/.test(l) ||
      /^\d+$/.test(l) ||
      /^(NOTE|STYLE|REGION|Kind:|Language:)/.test(l)
    )
      continue
    const txt = decode(l.replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, ''))
      .replace(/\s+/g, ' ')
      .trim()
    if (!txt) continue
    const prev = cues[cues.length - 1]
    if (prev && (prev.text === txt || prev.text.endsWith(' ' + txt))) continue // rolling auto-captions repeat lines
    cues.push({ t, text: txt })
  }
  const paras = []
  for (const c of cues) {
    const p = paras[paras.length - 1]
    const speaker = /^(>>|-\s|[A-ZÁÉÍÓÚÑ][\p{L} .'-]{0,30}:\s)/u.test(c.text)
    if (!p || speaker || c.t - p.t >= every) paras.push({ t: c.t, text: c.text })
    else p.text += ' ' + c.text
  }
  return paras.map((p) => `[${mmss(p.t)}] ${p.text}`).join('\n\n') + '\n'
}

// ---------- PDF and DOCX through command-line tools ----------
const NEEDS = {
  pdftotext:
    'reading a PDF needs `pdftotext` (poppler: `brew install poppler` · `sudo apt install poppler-utils` · `winget install poppler`)',
  pandoc:
    'reading a .docx needs `pandoc` (`brew install pandoc` · `sudo apt install pandoc` · `winget install pandoc`)'
}
class NeedsTool extends Error {}
function run(tool, args) {
  const r = spawnSync(tool, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (r.error && r.error.code === 'ENOENT') throw new NeedsTool(NEEDS[tool])
  if (r.status !== 0) throw new Error(`${tool} failed: ${(r.stderr || '').trim().slice(0, 300)}`)
  return r.stdout
}
export function pdfTextToMarkdown(text) {
  return (
    String(text)
      .replace(/\r/g, '')
      .replace(/\f/g, '\n\n')
      .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2') // words hyphenated across lines
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
      .filter((p) => p && !/^\d{1,4}$/.test(p)) // page numbers
      .join('\n\n') + '\n'
  )
}

// ---------- the map ----------
const SKIP_SECTION =
  /^(intro|introduc|conclusi|summary|resumen|in short|tl;?dr|faq|frequently asked|preguntas|related|relacionad|table of contents|contents|índice|indice|sources|fuentes|references|referencias|about the author|sobre el autor|share|comparte)/i
const LANG_WORDS = {
  en: /\b(the|and|of|to|is|that|for|with|you|it|this|are)\b/gi,
  es: /\b(el|la|de|que|y|los|las|para|con|una|por|es|del)\b/gi
}
export function guessLanguage(text) {
  const sample = String(text).slice(0, 20000)
  const score = Object.fromEntries(
    Object.entries(LANG_WORDS).map(([k, re]) => [k, (sample.match(re) || []).length])
  )
  const [best, n] = Object.entries(score).sort((a, b) => b[1] - a[1])[0]
  return n >= 20 ? best : null
}
const ideasFor = (minutes) => (minutes <= 9 ? [2, 3] : minutes <= 13 ? [3, 4] : [4, 5])

export function buildMap(md, meta = {}) {
  const lines = String(md).replace(/\r/g, '').split('\n')
  const sections = []
  let cur = { level: 0, title: '(before the first heading)', words: 0 }
  const figures = []
  const quotes = []
  const images = []
  const links = new Set()
  let tables = 0
  let code = 0
  let inCode = false
  let inTable = false
  let words = 0
  for (const line of lines) {
    if (/^```/.test(line)) {
      if (!inCode) code++
      inCode = !inCode
      continue
    }
    if (inCode) continue
    if (/^\|.*\|\s*$/.test(line)) {
      if (!inTable) tables++
      inTable = true
      continue
    }
    inTable = false
    const h = line.match(/^(#{1,6})\s+(.+)$/)
    if (h) {
      sections.push(cur)
      cur = { level: h[1].length, title: h[2].trim(), words: 0 }
      continue
    }
    for (const m of line.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g))
      images.push({ alt: m[1], src: m[2], section: cur.title })
    for (const m of line.matchAll(/(?<!!)\[[^\]]+\]\((https?:[^)\s]+)\)/g)) {
      try {
        links.add(new URL(m[1]).hostname.replace(/^www\./, ''))
      } catch {}
    }
    const text = line
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .trim()
    if (!text || text === '---') continue
    const n = countWords(text)
    cur.words += n
    words += n
    if (/^>\s/.test(line) && quotes.length < 10)
      quotes.push({ text: text.replace(/^>\s*/, ''), section: cur.title })
    const at = (text.match(/^\[(\d+:\d{2}(?::\d{2})?)\]/) || [])[1] || null
    for (const s of text
      .replace(/^>\s*/, '')
      .replace(/^\[\d+:\d{2}(?::\d{2})?\]\s*/, '')
      .split(/(?<=[.!?…])\s+(?=[\p{Lu}¿¡"“(\d])/u))
      if (/\d/.test(s) && countWords(s) >= 4 && figures.length < 60)
        figures.push({
          text: s.length > 240 ? s.slice(0, 237) + '…' : s,
          section: cur.title,
          ...(at ? { at } : {})
        })
  }
  sections.push(cur)
  const real = sections.filter((s) => s.level > 0 || s.words > 0)
  const top = Math.min(...real.filter((s) => s.level > 1).map((s) => s.level), 7)
  const body = real.filter((s) => s.level === top && !SKIP_SECTION.test(s.title) && s.words >= 60)
  const transcript = meta.kind === 'transcript'
  const minutes = Math.max(8, Math.min(20, Math.round(words / 150)))
  const [lo, hi] = ideasFor(minutes)
  const ideas = Math.max(lo, Math.min(hi, body.length || lo))
  const notes = []
  if (words < 900)
    notes.push(
      `a short source (${words} words) for a video of 8 minutes or more: it needs examples and proof the source doesn't have, so research is on`
    )
  if (words > 3500)
    notes.push(
      `a long source (${words.toLocaleString('en')} words): more than one video. Pick the part with the strongest promise; the rest can be another video or Shorts`
    )
  if (body.length > hi)
    notes.push(
      `${body.length} body sections for ${lo}–${hi} ideas: merge the close ones or drop the weakest`
    )
  if (!body.length)
    notes.push(
      transcript
        ? 'a transcript has no headings: group what is said into ideas yourself, citing the [mm:ss]'
        : 'no headings to follow: group the text into ideas yourself'
    )
  if (!images.length && !tables && !code)
    notes.push(
      'no images, tables or code to show: plan the proof on screen in the brief (screens, a table you build, a demo)'
    )
  return {
    ...meta,
    words,
    readMinutes: Math.max(1, Math.round(words / 230)),
    language: meta.language || guessLanguage(lines.join(' ')),
    sections: real.map((s) => ({ level: s.level, title: s.title, words: s.words })),
    bodySections: body.map((s) => s.title),
    figures,
    images: images.slice(0, 40),
    tables,
    code,
    quotes,
    links: [...links].slice(0, 30),
    recommend: { minutes, ideas, research: words < 900 },
    notes
  }
}

// the figures most likely to be proof first: percentages, money, multipliers, big or several numbers; a bare date last
export function rankFigures(figures) {
  const score = (t) =>
    (/%|€|\$|£|×|\b\d+x\b|\btimes\b|percent|por ciento|veces/i.test(t) ? 3 : 0) +
    (/\d[\d,.]{2,}/.test(t) ? 1 : 0) +
    ((t.match(/\d+/g) || []).length >= 2 ? 1 : 0) -
    (/\b(19|20)\d{2}\b/.test(t) && !/%|€|\$|£/.test(t) && (t.match(/\d+/g) || []).length <= 2
      ? 2
      : 0) -
    (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|ene|abr|ago|dic)[a-z]*\.?\s+\d{1,2},?\s+(19|20)\d{2}\b|\b\d+\s*min(ute)?s?\s+read\b|·\s*\d+\s*min\b/i.test(
      t
    )
      ? 4
      : 0)
  return figures
    .map((f, i) => ({ f, i, s: score(f.text) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.f)
}

function printMap(m) {
  const pad = (s) => String(s).padEnd(13)
  console.log(`${pad('Source')}${m.title || '(no title)'} · ${m.kind} · ${m.ref}`)
  const by = [m.author, m.published && String(m.published).slice(0, 10), m.language].filter(Boolean)
  if (by.length) console.log(`${pad('By')}${by.join(' · ')}`)
  console.log(
    `${pad('Size')}${m.words.toLocaleString('en')} words (≈ ${m.readMinutes} min to read) · ${m.sections.filter((s) => s.level > 0).length} headings · ${m.images.length} images · ${m.tables} tables · ${m.code} code blocks · ${m.figures.length} figures`
  )
  const secs = m.sections.filter((s) => s.level > 1)
  if (secs.length) {
    console.log(
      'Sections (✓ = an idea candidate; the others are the intro, the ending, an FAQ or too thin)'
    )
    for (const s of secs)
      console.log(
        `${m.bodySections.includes(s.title) ? '✓ ' : '  '}${'  '.repeat(s.level - 2)}${'#'.repeat(s.level)} ${s.title} (${s.words} words)`
      )
  }
  if (m.figures.length) {
    console.log(
      `Figures${m.figures.length > 12 ? ` (12 of ${m.figures.length}; all in map.json)` : ''}`
    )
    for (const f of rankFigures(m.figures).slice(0, 12))
      console.log(`  [${f.at || f.section}] ${f.text}`)
  }
  if (m.images.length) {
    console.log('Images')
    for (const i of m.images.slice(0, 10)) console.log(`  ${i.alt || '(no alt)'} · ${i.src}`)
  }
  console.log(
    `${pad('Recommended')}${m.recommend.minutes} min · ${m.recommend.ideas} ideas · research ${m.recommend.research ? 'on' : 'off (the source is the fact base; its claims are still checked)'}`
  )
  for (const n of m.notes) console.log('note: ' + n)
}

// ---------- reading a source ----------
const UA = 'Mozilla/5.0 (compatible; faceless-youtube-video-creator)'
async function getUrl(url, dir) {
  const res = await fetch(url, {
    redirect: 'follow',
    headers: {
      'user-agent': UA,
      accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5'
    }
  })
  if (!res.ok) throw new Error(`${url} answered ${res.status} ${res.statusText}`)
  const type = res.headers.get('content-type') || ''
  if (/application\/pdf/i.test(type) || /\.pdf($|\?)/i.test(new URL(res.url).pathname)) {
    const file = join(dir, 'original.pdf')
    writeFileSync(file, Buffer.from(await res.arrayBuffer()))
    return { pdf: file, finalUrl: res.url }
  }
  return { html: await res.text(), finalUrl: res.url, plain: /text\/plain/i.test(type) }
}
async function renderUrl(url) {
  const { launchBrowser } = await import('./style.mjs')
  const browser = await launchBrowser()
  try {
    const page = await browser.newPage({ userAgent: UA })
    await page
      .goto(url, { waitUntil: 'networkidle', timeout: 45000 })
      .catch(() => page.goto(url, { waitUntil: 'load', timeout: 45000 }))
    return { html: await page.content(), finalUrl: page.url() }
  } finally {
    await browser.close()
  }
}

export async function readSource(ref, dir, { kind = null, browser = false, log = () => {} } = {}) {
  const isUrl = /^https?:\/\//i.test(ref)
  let md = ''
  let meta = { ref, fetched: new Date().toISOString() }
  const fromHtml = (html, base) => {
    const m = htmlMeta(html, base)
    writeFileSync(join(dir, 'original.html'), html)
    meta = { ...meta, ...m, kind: kind || (m.type === 'article' ? 'post' : 'page') }
    return htmlToMarkdown(html, base)
  }
  const fromPdf = (file) => {
    meta.kind = kind || 'pdf'
    return pdfTextToMarkdown(run('pdftotext', ['-enc', 'UTF-8', file, '-']))
  }
  if (isUrl) {
    let r = browser ? await renderUrl(ref) : await getUrl(ref, dir)
    meta.url = r.finalUrl
    if (r.pdf) md = fromPdf(r.pdf)
    else if (r.plain) {
      meta.kind = kind || 'doc'
      md = r.html
    } else {
      md = fromHtml(r.html, r.finalUrl)
      if (!browser && countWords(md) < 150) {
        log(`only ${countWords(md)} words in the plain page: rendering it in Chromium (--browser)`)
        try {
          r = await renderUrl(ref)
          const again = fromHtml(r.html, r.finalUrl)
          if (countWords(again) > countWords(md)) md = again
        } catch (e) {
          log(
            `the browser couldn't render it (${e.message.split('\n')[0]}); keeping the plain page`
          )
        }
      }
    }
  } else {
    const file = resolve(ref)
    if (!existsSync(file)) throw new Error(`no such file: ${file}`)
    meta.ref = file
    const ext = extname(file).toLowerCase()
    if (['.html', '.htm'].includes(ext)) md = fromHtml(readFileSync(file, 'utf8'), null)
    else if (['.srt', '.vtt'].includes(ext)) {
      meta.kind = kind || 'transcript'
      md = subtitlesToMarkdown(readFileSync(file, 'utf8'))
    } else if (ext === '.pdf') md = fromPdf(file)
    else if (ext === '.docx') {
      meta.kind = kind || 'doc'
      md = run('pandoc', [file, '-t', 'gfm', '--wrap=none'])
    } else if (['.md', '.markdown', '.txt', ''].includes(ext)) {
      meta.kind = kind || 'doc'
      md = readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '') // front matter
    } else
      throw new Error(
        `can't read ${ext} files: give a .md, .txt, .html, .srt, .vtt, .pdf or .docx (or export it to one)`
      )
    if (!meta.title) {
      const h1 = md.match(/^#\s+(.+)$/m)
      meta.title = h1 ? h1[1].trim() : basename(file, ext).replace(/[-_]+/g, ' ')
    }
  }
  if (!meta.title) {
    const h1 = md.match(/^#\s+(.+)$/m)
    const first = md.split('\n').find((l) => l.trim())
    meta.title = h1 ? h1[1].trim() : first && first.trim().length <= 120 ? first.trim() : null
  }
  return { md, meta }
}

// ---------- CLI ----------
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const flag = (name, d) => {
    const i = args.indexOf(name)
    return i < 0 ? d : (args[i + 1] ?? d)
  }
  const stop = (m, code = 2) => {
    console.error('source: ' + m)
    process.exit(code)
  }
  const positional = args.filter(
    (a, i) => !a.startsWith('--') && args[i - 1] !== '--kind' && args[i - 1] !== '--to'
  )
  const cmd = positional[0]
  const KINDS = ['post', 'page', 'doc', 'pdf', 'transcript']
  const kind = flag('--kind', null)
  if (kind && !KINDS.includes(kind)) stop(`--kind must be ${KINDS.join(', ')}, got ${kind}`)
  const to = flag('--to', 'source')
  if (isAbsolute(to) || to.split(/[\\/]/).some((part) => !part || part === '.' || part === '..'))
    stop(`--to must be a folder inside the video folder, like research/sources/1, got ${to}`, 1)
  const done = (dir, md, meta) => {
    if (countWords(md) < 50)
      stop(
        `only ${countWords(md)} readable words in ${meta.ref}: ${/^https?:/i.test(meta.ref) ? 'try --browser for a page built by JavaScript, or ' : ''}save the text yourself as ${join(dir, 'source.md')} and run \`source.mjs map\``
      )
    const map = buildMap(md, meta)
    writeFileSync(join(dir, 'map.json'), JSON.stringify(map, null, 2) + '\n')
    if (args.includes('--json')) console.log(JSON.stringify(map, null, 2))
    else {
      printMap(map)
      console.log(`\nwrote ${join(dir, 'source.md')}, meta.json and map.json`)
    }
  }

  if (cmd === 'fetch') {
    const [, ref, W] = positional
    if (!ref || !W)
      stop(
        'usage: source.mjs fetch <url | file> <$W> [--kind …] [--browser] [--to <folder>] [--json]',
        1
      )
    const dir = join(resolve(W), to)
    mkdirSync(dir, { recursive: true })
    try {
      const { md, meta } = await readSource(ref, dir, {
        kind,
        browser: args.includes('--browser'),
        log: (m) => console.error('source: ' + m)
      })
      if (
        !/^https?:/i.test(ref) &&
        ['.md', '.txt', '.markdown'].includes(extname(ref).toLowerCase())
      )
        copyFileSync(resolve(ref), join(dir, 'original' + extname(ref).toLowerCase()))
      writeFileSync(join(dir, 'source.md'), md)
      writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n')
      done(dir, md, meta)
    } catch (e) {
      if (e instanceof NeedsTool) {
        const ext = extname(ref).toLowerCase()
        const meta = {
          ref: /^https?:/i.test(ref) ? ref : resolve(ref),
          kind: kind || (ext === '.pdf' || /^https?:/i.test(ref) ? 'pdf' : 'doc'),
          title: /^https?:/i.test(ref) ? null : basename(ref, ext).replace(/[-_]+/g, ' '),
          fetched: new Date().toISOString()
        }
        writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n')
        stop(
          `${e.message}. Or read the file yourself and save its text as ${join(dir, 'source.md')}, then: source.mjs map ${W}${to === 'source' ? '' : ` --to ${to}`}`,
          3
        )
      }
      stop(e.message)
    }
  } else if (cmd === 'map') {
    const W = positional[1]
    if (!W) stop('usage: source.mjs map <$W> [--json]', 1)
    const dir = join(resolve(W), to)
    const file = join(dir, 'source.md')
    if (!existsSync(file))
      stop(`no ${file}: run \`source.mjs fetch <url | file> ${W}\` first, or save the text there`)
    const metaFile = join(dir, 'meta.json')
    let meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : null
    const md = readFileSync(file, 'utf8')
    if (!meta) {
      const h1 = md.match(/^#\s+(.+)$/m)
      meta = {
        ref: file,
        kind: kind || 'doc',
        title: h1 ? h1[1].trim() : null,
        fetched: new Date().toISOString()
      }
      writeFileSync(metaFile, JSON.stringify(meta, null, 2) + '\n')
    } else if (kind) meta.kind = kind
    done(dir, md, meta)
  } else
    stop(
      'usage: source.mjs fetch <url | file> <$W> [--kind …] [--browser] [--json] · source.mjs map <$W> [--json]',
      1
    )
}
