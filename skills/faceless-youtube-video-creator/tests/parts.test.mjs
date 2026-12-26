import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  barValues,
  captionList,
  captionSlices,
  drawSpec,
  layoutFrames,
  partFilter,
  partKey,
  splitFrames,
  stillList,
  subFrames,
  tailFrames,
  voiceTrack
} from '../scripts/parts.mjs'

const HOOK = { tag: 'HOOK' }
const INTRO = { tag: 'INTRO' }
const IDEA1 = { tag: 'IDEA', n: 1 }
const MID = { tag: 'MID HOOK' }
const IDEA2 = { tag: 'IDEA', n: 2 }
const SUMMARY = { tag: 'SUMMARY' }
const OUTRO = { tag: 'OUTRO' }

const say = (sec, extra = {}) => ({ sec, say: ['line'], ...extra })
const chapter = (sec) => ({ sec, say: [], auto: true, layout: 'chapter', hold: 2.2 })

function video() {
  return [
    say(HOOK),
    say(HOOK),
    say(INTRO),
    say(INTRO),
    chapter(IDEA1),
    say(IDEA1),
    say(IDEA1),
    say(IDEA1),
    say(MID),
    chapter(IDEA2),
    say(IDEA2),
    say(IDEA2),
    say(SUMMARY),
    say(SUMMARY),
    say(OUTRO),
    { sec: OUTRO, say: [], layout: 'end' }
  ]
}

const OPTS = { fps: 30, gap: 0.1, sectionGap: 0.3, beat: 0.6, chapter: 1.8, endHold: 20 }
const lengths = (slides, over = {}) => {
  const len = new Map(slides.map((s, i) => [s, 2 + ((i * 0.737) % 3)]))
  for (const [i, v] of Object.entries(over)) len.set(slides[i], v)
  return (s) => len.get(s) ?? 0
}

describe('layoutFrames', () => {
  test('whole frames: a voice edit shifts the later slides and keeps their lengths', () => {
    const slides = video()
    const a = layoutFrames(slides, { ...OPTS, voiceLen: lengths(slides) })
    const b = layoutFrames(slides, { ...OPTS, voiceLen: lengths(slides, { 2: 4.123 }) })
    for (const o of a.slides) {
      assert.ok(Number.isInteger(o.f0) && Number.isInteger(o.nf) && Number.isInteger(o.af0))
      assert.ok(o.nf >= 1)
    }
    const shift = b.slides[3].f0 - a.slides[3].f0
    assert.ok(shift !== 0)
    for (let i = 3; i < slides.length; i++) {
      assert.equal(b.slides[i].nf, a.slides[i].nf, `slide ${i} keeps its length`)
      assert.equal(b.slides[i].f0 - a.slides[i].f0, shift)
      assert.equal(b.slides[i].af0 - a.slides[i].af0, shift)
    }
    assert.equal(
      a.frames,
      a.slides.reduce((x, o) => x + o.nf, 0)
    )
  })

  test('a chapter card shows over the start of its idea, sized from that idea’s first line', () => {
    const slides = video()
    const voiceLen = lengths(slides, { 5: 3 })
    const { slides: out } = layoutFrames(slides, { ...OPTS, voiceLen })
    assert.equal(out[4].nf, Math.round(Math.min(1.8, Math.max(0.8, 3 * 0.45)) * 30))
    assert.equal(out[5].af0, out[4].f0, 'the voice starts under the card')
    assert.equal(out[4].nf + out[5].nf, Math.round((3 + 0.1) * 30))
  })

  test('the gaps: a section change and a beat lengthen the pause after a slide', () => {
    const slides = [say(HOOK), say(HOOK, { beatEnd: true }), say(INTRO), say(INTRO)]
    const { slides: out } = layoutFrames(slides, { ...OPTS, voiceLen: () => 2 })
    assert.deepEqual(
      out.map((o) => o.nf),
      [63, 78, 63, 63]
    )
  })

  test('a glued run is laid out from its first slide, so rounding never adds up', () => {
    const slides = [say(HOOK, { glueNext: true }), say(HOOK, { glueNext: true }), say(HOOK)]
    const shares = [1.01, 1.02, 1.03]
    const { slides: out } = layoutFrames(slides, {
      ...OPTS,
      voiceLen: (s) => shares[slides.indexOf(s)]
    })
    assert.equal(out[0].nf, Math.round(1.01 * 30))
    assert.equal(out[0].nf + out[1].nf, Math.round(2.03 * 30))
    assert.equal(out[0].nf + out[1].nf + out[2].nf, Math.round((3.06 + 0.1) * 30))
  })

  test('the end slide is held at least endHold seconds', () => {
    const { slides: out } = layoutFrames(video(), { ...OPTS, voiceLen: () => 2 })
    assert.equal(out.at(-1).nf, 600)
  })
})

describe('tailFrames and subFrames', () => {
  test('crossfades in whole frames', () => {
    assert.deepEqual(
      [0.25, 0.2, 0.15, 0.3, 0].map((f) => tailFrames(f)),
      [8, 6, 5, 9, 0]
    )
  })
  test('a subscribe slide is split in three and keeps its length', () => {
    for (const nf of [1, 10, 61, 150]) {
      const f = subFrames(nf)
      assert.equal(f.length, 3)
      assert.equal(
        f.reduce((a, x) => a + x, 0),
        nf
      )
    }
    assert.deepEqual(subFrames(100), [40, 15, 45])
  })
})

describe('barValues', () => {
  test('chapters, then slides: intro, each idea (with the mid hook), summary and outro; end = 1', () => {
    const bar = barValues(video())
    assert.deepEqual(
      bar,
      [
        0, 0.0625, 0.125, 0.1875, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.5833, 0.6667, 0.75, 0.8333,
        0.9167, 1
      ]
    )
  })

  test('a voice edit changes nothing; an added slide changes only its own chapter', () => {
    const before = video()
    const after = video()
    after.splice(11, 0, say(IDEA2))
    const a = barValues(before)
    const b = barValues(after)
    assert.deepEqual(b.slice(0, 10), a.slice(0, 10))
    assert.deepEqual(b.slice(13), a.slice(12))
    assert.notDeepEqual(b.slice(10, 13), a.slice(10, 12))
  })

  test('off (a Short, the story look): null everywhere', () => {
    assert.ok(barValues(video(), { off: true }).every((v) => v === null))
  })
})

describe('drawSpec', () => {
  test('leaves out where the slide sits in the video, keeps what it draws', () => {
    const spec = {
      layout: 'statement',
      text: 'Hi',
      id: 's004',
      line: 12,
      start: 3.2,
      dur: 2,
      astart: 3.2,
      audio: 1.8,
      carry: 1,
      f0: 96,
      nf: 60,
      af0: 96,
      _bar: 0.25,
      _over: [{ type: 'chip', _at: 0.4 }]
    }
    assert.deepEqual(drawSpec(spec), {
      layout: 'statement',
      text: 'Hi',
      _over: [{ type: 'chip', _at: 0.4 }]
    })
    assert.equal(spec.id, 's004', 'the slide itself is untouched')
  })
})

describe('splitFrames', () => {
  const framesOf = (slides) =>
    slides.flatMap((s) => (s.layout === 'subscribe' ? [{ s }, { s }, { s }] : [{ s }]))
  const groups = (slides, frames, parts) =>
    parts.map((p) => [...new Set(frames.slice(p.from, p.to).map((f) => slides.indexOf(f.s)))])

  test('a cut at every section change and every `chunk` slides, always at a slide start', () => {
    const slides = [
      ...Array.from({ length: 5 }, () => say(HOOK)),
      say(INTRO, { layout: 'subscribe' }),
      say(INTRO)
    ]
    const frames = framesOf(slides)
    const parts = splitFrames(frames, 2)
    assert.deepEqual(groups(slides, frames, parts), [[0, 1], [2, 3], [4], [5, 6]])
    assert.equal(parts.at(-1).to, frames.length)
    for (let i = 1; i < parts.length; i++) assert.equal(parts[i].from, parts[i - 1].to)
  })

  test('an inserted slide moves only the cuts after it in its own section', () => {
    const slides = [
      ...Array.from({ length: 6 }, (_, i) => say(HOOK, { id: 'h' + i })),
      ...Array.from({ length: 6 }, (_, i) => say(INTRO, { id: 'i' + i }))
    ]
    const ids = (list) => {
      const frames = framesOf(list)
      return splitFrames(frames, 4).map((p) => frames.slice(p.from, p.to).map((f) => f.s.id))
    }
    const before = ids(slides)
    const after = ids([...slides.slice(0, 2), say(HOOK, { id: 'new' }), ...slides.slice(2)])
    assert.deepEqual(after.slice(-2), before.slice(-2), 'the next section is cut the same way')
    assert.notDeepEqual(after[0], before[0])
  })
})

describe('partKey', () => {
  const base = ['part1', 'ffmpeg version 9', 1920, 1080, 30, 'move', ['-crf', '20']]
  const items = [
    { id: 'a-1.mp4', slot: 60, tail: 8 },
    { id: 'a-2.mp4', slot: 45, tail: 0 }
  ]
  const head = { id: 'a-0.mp4', slot: 50, tail: 8 }
  const cues = [{ png: '/v/captions/x.png', from: 1000, to: 1030 }]

  test('stable under a shift; changed by the previous tail or by captions', () => {
    const at = (f0) => ({
      base,
      head,
      items,
      captions: captionSlices(
        cues.map((c) => ({ ...c, from: c.from + f0, to: c.to + f0 })),
        990 + f0,
        1095 + f0
      ),
      blank: '/v/captions/blank.png'
    })
    assert.equal(partKey(at(0)), partKey(at(37)))
    assert.notEqual(partKey(at(0)), partKey({ ...at(0), head: { ...head, tail: 6 } }))
    assert.notEqual(partKey(at(0)), partKey({ ...at(0), head: null }))
    assert.notEqual(partKey(at(0)), partKey({ ...at(0), captions: [] }))
    assert.notEqual(
      partKey(at(0)),
      partKey({ ...at(0), items: [items[0], { ...items[1], slot: 46 }] })
    )
    assert.equal(
      partKey({ base, items, captions: at(0).captions, blank: '/v/captions/blank.png' }),
      partKey({ base, items, captions: at(0).captions, blank: '/elsewhere/captions/blank.png' }),
      'file names, not folders'
    )
  })
})

describe('captions per part', () => {
  test('captionSlices: a cue across a join is split, times relative to the part', () => {
    const cues = [
      { png: 'a.png', from: 10, to: 40 },
      { png: 'b.png', from: 40, to: 70 },
      { png: 'c.png', from: 90, to: 120 }
    ]
    assert.deepEqual(captionSlices(cues, 0, 50), [
      { png: 'a.png', from: 10, to: 40 },
      { png: 'b.png', from: 40, to: 50 }
    ])
    assert.deepEqual(captionSlices(cues, 50, 100), [
      { png: 'b.png', from: 0, to: 20 },
      { png: 'c.png', from: 40, to: 50 }
    ])
  })

  test('captionList: blanks between cues, a tail past the end', () => {
    const list = captionList(
      [
        { png: 'a.png', from: 0, to: 15 },
        { png: 'b.png', from: 30, to: 45 }
      ],
      60,
      'blank.png'
    )
    assert.equal(
      list,
      [
        "file 'a.png'",
        'duration 0.500000',
        "file 'blank.png'",
        'duration 0.500000',
        "file 'b.png'",
        'duration 0.500000',
        "file 'blank.png'",
        'duration 0.533333',
        "file 'blank.png'"
      ].join('\n')
    )
  })

  test('stillList: one PNG a slide for its frames', () => {
    assert.equal(
      stillList([
        { png: '1.png', slot: 30 },
        { png: '2.png', slot: 45 }
      ]),
      [
        "file '1.png'",
        'duration 1.000000',
        "file '2.png'",
        'duration 1.500000',
        "file '2.png'"
      ].join('\n')
    )
  })
})

describe('partFilter', () => {
  test('the previous clip’s tail crossfades into the first clip; cuts and fades inside', () => {
    const f = partFilter({
      head: { slot: 50, tail: 8 },
      items: [
        { slot: 60, tail: 0 },
        { slot: 45, tail: 8 },
        { slot: 30, tail: 8 }
      ]
    })
    const P = 'fps=30,settb=1/30,format=yuv420p'
    assert.equal(
      f,
      [
        `[0:v]${P},trim=start_frame=50,setpts=PTS-STARTPTS[h]`,
        `[1:v]${P}[i0]`,
        `[2:v]${P}[i1]`,
        `[3:v]${P}[i2]`,
        '[h][i0]xfade=transition=fade:duration=0.266667:offset=0[x0]',
        '[x0][i1]concat=n=2:v=1:a=0,settb=1/30[x1]',
        '[x1][i2]xfade=transition=fade:duration=0.266667:offset=3.500000[x2]',
        '[x2]format=yuv420p[v]'
      ].join(';')
    )
  })

  test('captions are the last input, laid over the part', () => {
    const f = partFilter({ items: [{ slot: 30, tail: 0 }], captions: true })
    assert.match(
      f,
      /\[1:v\]fps=30,format=rgba\[c\];\[i0\]\[c\]overlay=0:0:eof_action=pass,format=yuv420p\[v\]$/
    )
    const s = partFilter({ items: [{ slot: 30 }, { slot: 20 }], captions: true, still: true })
    assert.match(
      s,
      /^\[0:v\]fps=30,settb=1\/30,format=yuv420p\[x0\];\[1:v\]fps=30,format=rgba\[c\]/
    )
  })
})

describe('voiceTrack', () => {
  test('follows what was written: a glued slide adds no silence, a gap does', () => {
    const takeLen = (k) => k.len
    const slides = [
      { astart: 0, takes: [{ id: 's001', gap: 0, len: 2.5 }] },
      { astart: 2.4667, takes: [] },
      { astart: 3, takes: [{ id: 's003', gap: 0.2, len: 1 }] },
      { astart: 5, takes: [] }
    ]
    assert.deepEqual(voiceTrack(slides, takeLen, 6), [
      { take: 's001' },
      { silence: 0.5 },
      { silence: 0.2 },
      { take: 's003' },
      { silence: 1.8 }
    ])
  })
})
