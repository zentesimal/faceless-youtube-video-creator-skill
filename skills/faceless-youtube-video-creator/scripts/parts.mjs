import { createHash } from 'node:crypto'
import { basename } from 'node:path'

export const SUBSCRIBE_SPLIT = [0.4, 0.15, 0.45]

export function layoutFrames(
  slides,
  { fps = 30, voiceLen, gap = 0, sectionGap = 0, beat = 0, chapter = 1.8, endHold = 0 }
) {
  const out = slides.map(() => ({ f0: 0, nf: 0, af0: 0 }))
  const carry = new Map()
  const anchor = new Map()
  let F = 0
  slides.forEach((s, i) => {
    const next = slides[i + 1]
    const o = out[i]
    o.f0 = F
    o.af0 = carry.get(i) ?? F
    let nf
    if (s.auto && next && next.say.length) {
      nf = Math.round(Math.min(chapter, Math.max(0.8, voiceLen(next) * 0.45)) * fps)
      carry.set(i + 1, F)
    } else if (s.say.length) {
      const a = anchor.get(i) ?? { f: o.af0, off: 0 }
      const off = a.off + voiceLen(s)
      let pad = gap + (next && next.sec !== s.sec ? sectionGap : 0)
      if (s.beatEnd && next) pad = Math.max(pad, beat)
      if (s.glueNext) pad = 0
      nf = a.f + Math.round((off + pad) * fps) - F
      if (s.glueNext && next) anchor.set(i + 1, { f: a.f, off })
    } else nf = Math.round((s.hold ?? 2) * fps)
    if (s.layout === 'end' && !next) nf = Math.max(nf, Math.round(endHold * fps))
    o.nf = Math.max(1, nf)
    F += o.nf
  })
  return { slides: out, frames: F }
}

export const tailFrames = (fade, fps = 30) => Math.round(fade * fps)

export function subFrames(nf, split = SUBSCRIBE_SPLIT) {
  const out = split.slice(0, -1).map((x) => Math.round(nf * x))
  out.push(nf - out.reduce((a, x) => a + x, 0))
  return out
}

export function barValues(slides, { off = false } = {}) {
  if (off) return slides.map(() => null)
  const group = []
  let g = -1
  let summary = false
  for (const s of slides) {
    const sum = s.sec?.tag === 'SUMMARY'
    if (g < 0 || s.auto || (sum && !summary)) {
      g++
      summary = sum
    }
    group.push(g)
  }
  const K = g + 1
  const size = Array(K).fill(0)
  const pos = slides.map((s, i) => (s.layout === 'end' ? -1 : size[group[i]]++))
  return slides.map((s, i) =>
    s.layout === 'end' ? 1 : Math.round(((group[i] + pos[i] / size[group[i]]) / K) * 10000) / 10000
  )
}

const POSITION = [
  'id',
  'line',
  'start',
  'dur',
  'astart',
  'audio',
  'carry',
  'f0',
  'nf',
  'af0',
  '_bar'
]

export function drawSpec(spec) {
  const out = { ...spec }
  for (const k of POSITION) delete out[k]
  return out
}

export function splitFrames(frames, chunk = 8) {
  const parts = []
  let count = 0
  frames.forEach((fr, i) => {
    const prev = frames[i - 1]
    if (prev && prev.s === fr.s) return
    const fresh = !prev || prev.s.sec !== fr.s.sec
    if (fresh) count = 0
    if (fresh || count % chunk === 0) parts.push({ from: i, to: frames.length })
    count++
  })
  parts.forEach((p, k) => (p.to = parts[k + 1]?.from ?? frames.length))
  return parts
}

export function partKey({ base = [], head = null, items, captions = [], blank = '' }) {
  const fields = [
    ...base,
    head && [head.id, head.slot, head.tail],
    items.map((it) => [it.id, it.slot, it.tail ?? 0]),
    captions.map((c) => [basename(c.png), c.from, c.to]),
    captions.length ? basename(blank) : ''
  ]
  return createHash('sha1').update(JSON.stringify(fields)).digest('hex').slice(0, 20)
}

export function captionSlices(cues, f0, f1) {
  const out = []
  for (const c of cues) {
    const from = Math.max(c.from, f0)
    const to = Math.min(c.to, f1)
    if (to > from) out.push({ png: c.png, from: from - f0, to: to - f0 })
  }
  return out
}

const secs = (frames, fps) => (frames / fps).toFixed(6)

export function captionList(slices, length, blank, fps = 30) {
  const list = []
  let t = 0
  for (const c of slices) {
    const from = Math.max(c.from, t)
    if (c.to <= from) continue
    if (from > t) list.push(`file '${blank}'`, `duration ${secs(from - t, fps)}`)
    list.push(`file '${c.png}'`, `duration ${secs(c.to - from, fps)}`)
    t = c.to
  }
  list.push(`file '${blank}'`, `duration ${secs(Math.max(1, length - t + 1), fps)}`)
  list.push(`file '${blank}'`)
  return list.join('\n')
}

export function stillList(items, fps = 30) {
  const list = []
  for (const it of items) list.push(`file '${it.png}'`, `duration ${secs(it.slot, fps)}`)
  list.push(`file '${items[items.length - 1].png}'`)
  return list.join('\n')
}

export function partFilter({ fps = 30, head = null, items, captions = false, still = false }) {
  const prep = `fps=${fps},settb=1/${fps},format=yuv420p`
  const f = []
  let prev
  if (still) {
    f.push(`[0:v]${prep}[x0]`)
    prev = '[x0]'
  } else {
    const k = head ? 1 : 0
    if (head) f.push(`[0:v]${prep},trim=start_frame=${head.slot},setpts=PTS-STARTPTS[h]`)
    items.forEach((_, j) => f.push(`[${k + j}:v]${prep}[i${j}]`))
    prev = '[i0]'
    if (head) {
      f.push(`[h][i0]xfade=transition=fade:duration=${secs(head.tail, fps)}:offset=0[x0]`)
      prev = '[x0]'
    }
    let acc = items[0].slot + items[0].tail
    for (let j = 1; j < items.length; j++) {
      const T = items[j - 1].tail
      if (T > 0) {
        f.push(
          `${prev}[i${j}]xfade=transition=fade:duration=${secs(T, fps)}:offset=${secs(acc - T, fps)}[x${j}]`
        )
        acc += items[j].slot + items[j].tail - T
      } else {
        f.push(`${prev}[i${j}]concat=n=2:v=1:a=0,settb=1/${fps}[x${j}]`)
        acc += items[j].slot + items[j].tail
      }
      prev = `[x${j}]`
    }
  }
  if (captions) {
    const ci = still ? 1 : (head ? 1 : 0) + items.length
    f.push(
      `[${ci}:v]fps=${fps},format=rgba[c]`,
      `${prev}[c]overlay=0:0:eof_action=pass,format=yuv420p[v]`
    )
  } else f.push(`${prev}format=yuv420p[v]`)
  return f.join(';')
}

export function voiceTrack(slides, takeLen, total) {
  const out = []
  let at = 0
  const silence = (sec) => {
    const ms = Math.max(1, Math.round(sec * 1000))
    out.push({ silence: ms / 1000 })
    at += ms / 1000
  }
  for (const s of slides) {
    if (!s.takes?.length) continue
    if (s.astart - at > 0.001) silence(s.astart - at)
    for (const k of s.takes) {
      if (k.gap > 0.0005) silence(k.gap)
      out.push({ take: k.id })
      at += takeLen(k)
    }
  }
  if (total - at > 0.001) silence(total - at)
  return out
}
