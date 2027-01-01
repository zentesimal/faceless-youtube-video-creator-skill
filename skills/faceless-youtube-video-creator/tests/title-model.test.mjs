// scripts/title-model.mjs + scripts/title-labels.mjs: the decision model of a niche's titles (titles: model).
// The statistics on synthetic data, then the CLI in a temp project: plan, build from a YouTube tool's saved JSON,
// tag through a stubbed TypeSafe (no network), analyze, rank; and the setting in setup.mjs.
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import {
  SETS,
  capsWords,
  describe as describeLabel,
  guessLang,
  shapeOf
} from '../scripts/title-labels.mjs'
import {
  analyzeHooks,
  analyzeTitles,
  featureStats,
  openingWords,
  pickOffer,
  planDiffers,
  scoreTitle,
  signTest,
  topOutliers,
  verdict,
  withShape
} from '../scripts/title-model.mjs'
import { readJson, run, tmpProject, write } from './helpers.mjs'

const TITLE_LABELS = Object.keys(SETS.title.labels)
const CONFIG = 'faceless-youtube.config.json'

// 8 channels × 10 titles: the 4 "free" ones about 3× the rest of their own channel, whatever the channel's size;
// 2 "money" ones a bit under; the rest around 1×
function synthetic() {
  const rows = []
  for (let c = 0; c < 8; c++) {
    const size = 1 + c // channel size must not matter: everything is relative to the channel
    for (let i = 0; i < 10; i++) {
      const free = i < 4
      const money = i === 8 || i === 9
      const base = free ? 3 : money ? 0.6 : 1
      const outlier = Math.round(base * (0.9 + ((i * 7 + c * 3) % 5) * 0.05) * 100) / 100
      rows.push({
        id: `c${c}v${i}`,
        handle: `ch${c}`,
        outlier,
        views: Math.round(outlier * 1000 * size),
        title: `${free ? 'FREE AI VIDEOS' : 'AI videos'} ${i}`,
        tags: {
          ...Object.fromEntries(TITLE_LABELS.map((l) => [l, false])),
          ...shapeOf(`${free ? 'FREE AI VIDEOS' : 'AI videos'} ${i}`),
          free,
          money
        }
      })
    }
  }
  return rows
}

describe('title-model statistics', () => {
  test('a feature that wins inside every channel: lift ≈ 3, ahead in 8 of 8, verdict wins', () => {
    const s = featureStats(synthetic(), 'free')
    assert.equal(s.n, 32)
    assert.equal(s.channels, 8)
    assert.equal(s.withinChannels, 8)
    assert.equal(s.withinPos, 8)
    assert.ok(s.withinLift > 2.5 && s.withinLift < 3.5, `lift ${s.withinLift}`)
    assert.equal(verdict(s), 'wins')
  })

  test('a feature under its channel: verdict loses; a rare one: thin', () => {
    assert.equal(verdict(featureStats(synthetic(), 'money')), 'loses')
    const rows = synthetic().map((r, i) => ({ ...r, tags: { ...r.tags, rare: i < 4 } }))
    const s = featureStats(rows, 'rare')
    assert.equal(verdict(s), 'thin', 'only 4 titles, all in one channel')
    assert.equal(
      featureStats(
        rows.map((r) => ({ ...r, tags: { x: true } })),
        'x'
      ),
      null,
      'no title without it'
    )
  })

  test('a big lift in one channel and nothing in the rest stays neutral', () => {
    // every title around 1× its channel, except the two "odd" ones in ch0 at 40×
    const rows = synthetic().map((r, i) => {
      const t = { ...r.tags, odd: r.id.endsWith('v5') || r.id.endsWith('v6') }
      const outlier = r.handle === 'ch0' && t.odd ? 40 : 1 + (i % 3) * 0.05
      return { ...r, outlier, tags: t }
    })
    const s = featureStats(rows, 'odd')
    assert.ok(s.withinLift > 1)
    assert.equal(verdict(s), 'neutral')
  })

  test('top outliers: the biggest first, at most 2 per channel, with the features they carry', () => {
    const rows = synthetic()
    rows.find((r) => r.id === 'c0v1').outlier = 90 // one channel's hits shouldn't fill the list
    rows.find((r) => r.id === 'c0v2').outlier = 80
    rows.find((r) => r.id === 'c0v3').outlier = 70
    const t = analyzeTitles(rows, TITLE_LABELS)
    const top = t.topOutliers
    assert.equal(top.length, 15)
    assert.equal(top[0].id, 'c0v1')
    assert.equal(top.filter((o) => o.channel === 'ch0').length, 2)
    assert.ok(top[0].wins.includes('free'))
    assert.ok(!top[0].other.includes('free'))
    assert.equal(topOutliers(rows, t.features, 3, 1).length, 3)
    assert.equal(new Set(topOutliers(rows, t.features, 3, 1).map((o) => o.channel)).size, 3)
  })

  test('the sign test matches the binomial', () => {
    assert.equal(signTest(0, 0), 1)
    assert.equal(Math.round(signTest(8, 2) * 1000) / 1000, 0.109)
    assert.equal(signTest(5, 0), 0.0625)
    assert.equal(signTest(3, 3), 1)
  })

  test('analyzeTitles ranks the features and finds the pairs', () => {
    const t = analyzeTitles(synthetic(), TITLE_LABELS)
    assert.equal(t.n, 80)
    assert.equal(t.channels, 8)
    assert.equal(t.features[0].label, 'free')
    assert.equal(
      t.features.find((f) => f.label === 'caps_ge2').verdict,
      'wins',
      'the shape features are read too'
    )
    assert.ok(t.features.every((f) => f.describe && f.verdict))
  })

  test('hooks, paired: winners, losers, mixed', () => {
    const pairs = {}
    for (let i = 0; i < 10; i++)
      pairs[`ch${i}`] = {
        top: { topic_first_sentence: i < 6, story: false, question: i % 2 === 0 },
        bottom: { topic_first_sentence: false, story: i < 5, question: i % 2 === 1 }
      }
    const h = analyzeHooks(pairs, ['topic_first_sentence', 'story', 'question'])
    assert.equal(h.pairs, 10)
    const by = Object.fromEntries(h.features.map((f) => [f.label, f]))
    assert.equal(by.topic_first_sentence.verdict, 'winners')
    assert.equal(by.topic_first_sentence.topOnly, 6)
    assert.equal(by.story.verdict, 'losers')
    assert.equal(by.question.verdict, 'mixed')
    assert.equal(h.features[0].label, 'topic_first_sentence')
  })

  test('scoreTitle: the winning and losing features, the pairs, the honesty checks', () => {
    const model = analyzeTitles(synthetic(), TITLE_LABELS)
    const tags = { ...shapeOf('FREE AI VIDEOS FOR YOUR CHANNEL'), free: true }
    const r = scoreTitle('FREE AI VIDEOS FOR YOUR CHANNEL', tags, model)
    assert.ok(r.plus.includes('free'))
    assert.ok(r.signal > 2)
    assert.ok(r.checks.some((c) => /^free:/.test(c)))
    const plain = scoreTitle('ai videos', shapeOf('ai videos'), model)
    assert.ok(plain.signal < r.signal)
    assert.ok(plain.missing.includes('free'), 'it says which winning feature is missing')
    const long = scoreTitle('x'.repeat(70), {}, model)
    assert.ok(long.checks.some((c) => /over 60/.test(c)))
  })
})

describe('title-labels', () => {
  test('capitals, shape and language', () => {
    assert.deepEqual(capsWords('Crea vídeos GRATIS e ILIMITADO con IA y Veo'), [
      'GRATIS',
      'ILIMITADO'
    ])
    const s = shapeOf('🔥 Cómo crear VIDEOS GRATIS (paso a paso)!')
    assert.equal(s.emoji, true)
    assert.equal(s.caps_ge2, true)
    assert.equal(s.brackets, true)
    assert.equal(s.exclamation, true)
    assert.equal(s.starts_how, true, "an emoji before it doesn't count")
    assert.equal(shapeOf('Cómo crear vídeos').starts_how, true)
    assert.equal(guessLang('Cómo crear vídeos con IA gratis'), 'es')
    assert.equal(guessLang('How to make free AI videos for your channel'), 'en')
  })

  test('every label has a short description', () => {
    for (const set of ['title', 'hook'])
      for (const l of Object.keys(SETS[set].labels)) {
        const d = describeLabel(set, l)
        assert.ok(d.length > 5 && d.length <= 80, `${set}.${l}: "${d}"`)
        assert.doesNotMatch(d, /e\.g/, `${set}.${l}`)
      }
  })

  test('openingWords: 80 spoken words of a long script, the [HOOK] of a Short', () => {
    const md =
      '# T\n\n## [HOOK]\n\n> SLIDE {"layout":"title"}\nFree AI videos are everywhere.\n<!-- [1] -->\n## [INTRO]\n' +
      'word '.repeat(100)
    const long = openingWords(md)
    assert.equal(long.split(' ').length, 80)
    assert.match(long, /^Free AI videos are everywhere\./)
    assert.equal(openingWords(md, true), 'Free AI videos are everywhere.')
  })
})

// ---------- the CLI ----------
const TM = (args, cwd, env = {}, stub = false) => run('title-model.mjs', args, { cwd, env, stub })
const W = 'videos/2026-12-11-free-ai-videos'

function plan(over = {}) {
  return {
    topic: 'free AI video tools',
    icp: 'Founder, level 2',
    keyword: 'free ai video',
    language: 'en',
    regionCode: 'US',
    queries: ['free ai video', 'ai video generator', 'make videos with ai', 'ai shorts'],
    niche: 'video|shorts',
    excludeChannels: [],
    since: 365,
    formats: ['long'],
    minViews: 1000,
    maxChannels: 10,
    ...over
  }
}

// a YouTube tool's saved listing for one channel: 6 long videos, two of them "FREE" and well above the rest
function listing(c) {
  const day = 86400000
  return Array.from({ length: 6 }, (_, i) => ({
    id: `ch${c}v${i}`,
    url: `https://www.youtube.com/watch?v=ch${c}v${i}`,
    text: i < 2 ? `FREE AI video generator ${c}${i}` : `My AI video workflow ${c}${i}`,
    author: `@chan${c}`,
    author_name: `Chan ${c}`,
    author_url: `https://www.youtube.com/@chan${c}`,
    author_followers: 50000,
    views: (i < 2 ? 30000 : 10000) + i * 100 + c * 10,
    created_at: new Date(Date.now() - (10 + i) * day).toISOString(),
    duration_s: 600
  }))
}

// TypeSafe's answer: P(yes) for each title label by index (free = l7)
const answers = (yes) => ({
  answers: Object.fromEntries(
    TITLE_LABELS.map((l, i) => [`l${i}`, { noul: yes.includes(l) ? 0.92 : 0.04 }])
  ),
  usage: { input_tokens: 100, output_tokens: 10 }
})

describe('title-model.mjs CLI', () => {
  test('plan --init writes a plan to fill; plan checks it and prints the cost', (t) => {
    const dir = tmpProject(
      { [CONFIG]: {}, [`${W}/style.json`]: { language: 'es', topic: 'vídeos con IA gratis' } },
      t
    )
    let r = TM(['plan', W, '--init'], dir)
    assert.equal(r.code, 0, r.stderr)
    const p = readJson(dir, `${W}/analysis/plan.json`)
    assert.equal(p.language, 'es')
    assert.equal(p.regionCode, 'ES')
    assert.equal(p.topic, 'vídeos con IA gratis')
    r = TM(['plan', W], dir)
    assert.equal(r.code, 2, 'an empty plan is refused')
    assert.match(r.stderr, /icp is empty/)
    assert.match(r.stderr, /queries/)
    write(dir, `${W}/analysis/plan.json`, plan())
    r = TM(['plan', W], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /quota units/)
    assert.match(r.stdout, /JEV/)
  })

  test('fetch --dry-run: the searches the plan needs, in its formats and region, without spending anything', (t) => {
    // the channel kit's watchlist has its own channels: the plan's searches must not pull them in
    const dir = tmpProject(
      {
        [CONFIG]: {},
        'channel/trends.json': { keywords: ['other'], channels: ['@watchlisted'] },
        [`${W}/analysis/plan.json`]: plan({ regionCode: 'GB' })
      },
      t
    )
    const r = TM(['fetch', W, '--dry-run'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /dry run: .*quota units/)
    assert.match(r.stdout, /regionCode=GB/)
    assert.match(r.stdout, /videoDuration=medium/)
    assert.doesNotMatch(r.stdout, /videoDuration=short/, 'long only, as the plan says')
    assert.match(r.stdout, /then the uploads of up to 10 channels/)
    assert.doesNotMatch(r.stdout, /watchlisted/)
    assert.doesNotMatch(r.stdout, /q=other/)
  })

  test('plan --fields fills the plan, and --json gives it with its problems and cost', (t) => {
    const dir = tmpProject(
      { [CONFIG]: {}, [`${W}/style.json`]: { topic: 'free AI video tools' } },
      t
    )
    const fields = {
      icp: 'Founder, level 2',
      keyword: 'free ai video',
      queries: [
        'free ai video',
        'ai video generator',
        ' ai video generator ',
        'make videos with ai',
        'ai shorts'
      ],
      niche: 'video|shorts'
    }
    let r = TM(['plan', W, '--fields', JSON.stringify(fields), '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const out = JSON.parse(r.stdout)
    assert.deepEqual(out.problems, [])
    assert.equal(out.plan.topic, 'free AI video tools', 'the rest comes from --init')
    assert.deepEqual(out.plan.queries, [
      'free ai video',
      'ai video generator',
      'make videos with ai',
      'ai shorts'
    ])
    assert.equal(out.cost.units, 4 * 2 * 100 + 40 * 2 + 20)
    assert.equal(readJson(dir, `${W}/analysis/plan.json`).keyword, 'free ai video')

    r = TM(['plan', W, '--fields', JSON.stringify({ keyword: 'ai video' })], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.equal(readJson(dir, `${W}/analysis/plan.json`).icp, 'Founder, level 2', 'kept')
    assert.equal(readJson(dir, `${W}/analysis/plan.json`).keyword, 'ai video')

    r = TM(['plan', W, '--fields', JSON.stringify({ queries: ['one'] })], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /queries: 4–20/)
    assert.equal(readJson(dir, `${W}/analysis/plan.json`).queries.length, 4, 'nothing written')
    r = TM(['plan', W, '--fields', JSON.stringify({ price: 3 })], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /no field price/)
    r = TM(['plan', W, '--fields', 'not json'], dir)
    assert.equal(r.code, 2)
  })

  test('status --json: the steps done and the next one', (t) => {
    const dir = tmpProject({ [CONFIG]: {}, [`${W}/analysis/plan.json`]: plan() }, t)
    const r = TM(['status', W, '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const s = JSON.parse(r.stdout)
    assert.equal(s.key, false)
    assert.equal(s.next, 'data')
    assert.deepEqual(
      s.steps.filter((x) => x.done).map((x) => x.name),
      ['plan']
    )
    assert.equal(s.steps.find((x) => x.name === 'hook tags').optional, true)
  })

  test('reuse --json: the sibling models, and the one that fits', (t) => {
    const other = 'videos/2026-12-01-older-video'
    const dir = tmpProject(
      {
        [CONFIG]: {},
        [`${W}/analysis/plan.json`]: plan(),
        [`${other}/analysis/model.json`]: {
          createdAt: new Date().toISOString(),
          plan: { keyword: 'Free AI video', icp: 'founder, level 2' }
        }
      },
      t
    )
    let r = TM(['reuse', W, '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    let out = JSON.parse(r.stdout)
    assert.equal(out.fit, '2026-12-01-older-video')
    assert.equal(out.found[0].fits, true)
    write(dir, `${W}/analysis/plan.json`, plan({ keyword: 'something else' }))
    r = TM(['reuse', W, '--json'], dir)
    assert.equal(r.code, 1)
    out = JSON.parse(r.stdout)
    assert.equal(out.fit, null)
    assert.equal(out.found.length, 1)
  })

  test('a bad niche regex is refused', (t) => {
    const dir = tmpProject({ [CONFIG]: {}, [`${W}/analysis/plan.json`]: plan({ niche: '(' }) }, t)
    const r = TM(['plan', W], dir)
    assert.equal(r.code, 2)
    assert.match(r.stderr, /niche is not a valid regex/)
  })

  test("build → tag (stubbed JEV) → analyze → show → rank, from a YouTube tool's saved listings", (t) => {
    const dir = tmpProject({ [CONFIG]: {}, [`${W}/analysis/plan.json`]: plan() }, t)
    // the agent saved each channel's listing from a YouTube tool, then imported it into the scan folder
    for (let c = 0; c < 6; c++) {
      const f = write(dir, `in/chan${c}.json`, { rows: listing(c) })
      const r = run('trends.mjs', ['import', '--dir', `${W}/analysis/scan`, f, '--listing'], {
        cwd: dir
      })
      assert.equal(r.code, 0, r.stderr)
    }
    let r = TM(['build', W, '--no-oembed'], dir)
    assert.equal(r.code, 0, r.stderr)
    const ds = readJson(dir, `${W}/analysis/dataset.json`)
    assert.equal(ds.length, 36)
    assert.ok(ds.every((d) => d.outlier > 0 && d.handle))
    const picks = readJson(dir, `${W}/analysis/hook-picks.json`)
    assert.equal(picks.length, 12, 'best and worst of each channel with 4+ titles')
    assert.deepEqual([...new Set(picks.map((p) => p.side))].sort(), ['bottom', 'top'])

    // no key: the model can't be built, and it says what to do instead
    r = TM(['tag', W, '--set', 'titles'], dir)
    assert.equal(r.code, 1)
    assert.match(r.stderr, /no TYPESAFE_API_KEY/)
    assert.match(r.stderr, /default way/)
    // dry run: counts only, no key needed
    r = TM(['tag', W, '--set', 'titles', '--dry-run'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /36 of 36 to tag, 16 labels/)
    r = TM(['tag', W, '--set', 'titles', '--dry-run', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(JSON.parse(r.stdout), {
      key: false,
      jobs: [{ file: 'jev-titles.json', set: 'title', todo: 36, total: 36, labels: 16 }],
      calls: 36
    })

    // tag with a stubbed TypeSafe: every title says "free"; the analysis needs variety, so overwrite after
    const log = join(mkdtempSync(join(tmpdir(), 'tm-log-')), 'fetch.log')
    const env = {
      TYPESAFE_API_KEY: 'ts-test',
      FETCH_STUB: JSON.stringify([['/v1/systemone', 200, answers(['free', 'concrete_result'])]]),
      FETCH_LOG: log
    }
    r = TM(['tag', W, '--set', 'titles'], dir, env, true)
    assert.equal(r.code, 0, r.stderr)
    const calls = readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    assert.equal(calls.length, 36, 'one call per title')
    assert.equal(calls[0].method, 'POST')
    assert.equal(calls[0].headers.authorization, 'Bearer ts-test')
    assert.ok(
      !r.stdout.includes('ts-test') && !r.stderr.includes('ts-test'),
      'the key is never printed'
    )
    const jt = readJson(dir, `${W}/analysis/jev-titles.json`)
    assert.equal(Object.keys(jt.items).length, 36)
    assert.equal(jt.items[ds[0].id].scores.free, 0.92)
    // resumable: a second run calls nothing
    r = TM(['tag', W, '--set', 'titles', '--dry-run'], dir)
    assert.match(r.stdout, /0 of 36 to tag/)

    // the real tags would differ per title: "free" only on the FREE ones
    for (const [id, it] of Object.entries(jt.items))
      for (const l of TITLE_LABELS)
        it.scores[l] = l === 'free' && /FREE/.test(it.text) ? 0.95 : 0.02
    write(dir, `${W}/analysis/jev-titles.json`, jt)
    r = TM(['sample', W, '--n', '3'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /Read each/)
    r = TM(['sample', W, '--n', '3', '--json'], dir)
    assert.equal(r.code, 0, r.stderr)
    const sample = JSON.parse(r.stdout)
    assert.equal(sample.set, 'titles')
    assert.equal(sample.items.length, 3)
    assert.equal(sample.definitions.free, SETS.title.labels.free)
    for (const it of sample.items)
      assert.deepEqual(it.labels, /FREE/.test(it.text) ? ['free'] : [], it.text)

    r = TM(['analyze', W], dir)
    assert.equal(r.code, 0, r.stderr)
    const m = readJson(dir, `${W}/analysis/model.json`)
    const free = m.titles.long.features.find((f) => f.label === 'free')
    assert.equal(free.verdict, 'wins')
    assert.equal(free.withinPos, 6)
    assert.ok(existsSync(join(dir, W, 'analysis', 'report.md')))
    assert.ok(existsSync(join(dir, W, 'analysis', 'tags.csv')))
    assert.match(r.stdout, /\+ free/)
    assert.match(readFileSync(join(dir, W, 'analysis', 'report.md'), 'utf8'), /within the channel/)
    assert.match(
      readFileSync(join(dir, W, 'analysis', 'report.md'), 'utf8'),
      /### Top outliers \(long\)/
    )
    assert.ok(m.titles.long.topOutliers.length > 0)
    assert.match(
      m.titles.long.topOutliers[0].title,
      /^FREE/,
      'the free titles are the outliers here'
    )
    assert.match(r.stdout, /top outliers/)

    r = TM(['show', W], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /hooks: not measured/)

    // rank: tags the candidates (stubbed: all "free"), scores them, writes titles.md
    write(
      dir,
      'cands.txt',
      '1. FREE AI video tools that make Shorts\n2. I tried every AI video tool\n'
    )
    r = TM(
      ['rank', W, '--file', 'cands.txt'],
      dir,
      { ...env, FETCH_STUB: JSON.stringify([['/v1/systemone', 200, answers(['free'])]]) },
      true
    )
    assert.equal(r.code, 0, r.stderr)
    const rank = readJson(dir, `${W}/analysis/rank.json`)
    assert.equal(rank.ranked.length, 2)
    assert.equal(
      rank.ranked[0].title,
      'FREE AI video tools that make Shorts',
      'the list number is dropped'
    )
    assert.ok(rank.ranked[0].plus.includes('free'))
    assert.ok(rank.ranked[0].checks.some((c) => /^free:/.test(c)))
    assert.match(readFileSync(join(dir, W, 'analysis', 'titles.md'), 'utf8'), /Signal/)

    r = TM(['status', W], dir)
    assert.equal(r.code, 0)
    assert.match(r.stdout, /✓ titles ranked/)
  })

  test('reuse: no plan yet means nothing is reusable; another viewer level does not match', (t) => {
    const fresh = () => ({ version: 1, createdAt: new Date().toISOString(), titles: {} })
    const dir = tmpProject(
      {
        [CONFIG]: {},
        ['videos/2026-12-01-jev/analysis/model.json']: {
          ...fresh(),
          plan: { keyword: 'jev ia', icp: 'founder, level 3', level: 3 }
        },
        ['videos/2026-12-02-same/analysis/model.json']: {
          ...fresh(),
          plan: { keyword: 'free ai video', icp: 'Founder, level 2', level: 3 }
        }
      },
      t
    )
    // no plan.json: the siblings are listed, none is offered
    let r = TM(['reuse', W], dir)
    assert.equal(r.code, 1, r.stdout + r.stderr)
    assert.doesNotMatch(r.stdout, /^✓/m)
    assert.match(r.stdout, /no plan yet/)
    // same keyword and viewer, but the model was built for level 3 and this video is level 2
    write(dir, `${W}/analysis/plan.json`, plan({ level: 2 }))
    r = TM(['reuse', W], dir)
    assert.equal(r.code, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /none fits/)
    // --from still copies on request, keeps this video's plan and says why the signal is weak
    r = TM(['reuse', W, '--from', 'videos/2026-12-01-jev'], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.equal(readJson(dir, `${W}/analysis/plan.json`).keyword, 'free ai video')
    assert.match(r.stdout, /viewer level 3, not 2/)
    assert.match(r.stdout, /another keyword/)
  })

  test('pickOffer: the level decides which titles are offered, the signal orders them', () => {
    const r = (title, signal) => withShape({ title, signal, chars: title.length, checks: [] }, 3)
    const ranked = [
      r('This skill BUILDS and PUBLISHES your website', 2.4),
      r('Website builder explained', 2.2),
      r('Your website live in 17 minutes', 1.1),
      r('The one setting that makes your site show on Google', 1.0),
      r('A website from your README', 0.9)
    ]
    const three = pickOffer(ranked, 3).map((x) => x.title)
    assert.equal(three[0], 'This skill BUILDS and PUBLISHES your website', 'best signal first')
    assert.ok(three.includes('Your website live in 17 minutes'), 'one with a number')
    assert.ok(
      three.some((t) => /one setting/.test(t)),
      'one with a curiosity gap'
    )
    assert.ok(!three.includes('Website builder explained'), 'no topic label from level 2')
    const four = pickOffer(ranked, 4).map((x) => x.title)
    assert.ok(
      four.every((t) => /17|one setting/.test(t)),
      'level 4: each one carries a number or a gap'
    )
    assert.ok(pickOffer(ranked, 1).some((x) => x.title === 'Website builder explained'))
    assert.ok(r('Website builder explained', 1).checks.some((c) => /topic label/.test(c)))
  })

  test('planDiffers: level, viewer and keyword', () => {
    const mine = { icp: 'solo founder, no code', keyword: 'web con claude code', level: 2 }
    const theirs = { icp: 'technical founder', keyword: 'jev ia', level: 3 }
    const d = planDiffers(mine, theirs)
    assert.equal(d.length, 3)
    assert.match(d[0], /viewer level 3, not 2/)
    assert.deepEqual(planDiffers(mine, { ...mine }), [])
    assert.deepEqual(planDiffers(null, theirs, { level: 3 }), [])
  })

  test('reuse: finds a sibling with the same keyword and viewer, and copies its analysis', (t) => {
    const other = 'videos/2026-12-01-older'
    const model = {
      version: 1,
      createdAt: new Date().toISOString(),
      plan: { keyword: 'Free AI video', icp: 'founder, level 2' },
      titles: {}
    }
    const dir = tmpProject(
      {
        [CONFIG]: {},
        [`${other}/analysis/model.json`]: model,
        [`${other}/analysis/dataset.json`]: [],
        [`${other}/analysis/titles.md`]: 'theirs',
        [`${W}/analysis/plan.json`]: plan()
      },
      t
    )
    let r = TM(['reuse', W], dir)
    assert.equal(r.code, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /✓ 2026-12-01-older/)
    r = TM(['reuse', W, '--from', other], dir)
    assert.equal(r.code, 0, r.stderr)
    assert.ok(existsSync(join(dir, W, 'analysis', 'dataset.json')))
    assert.ok(
      !existsSync(join(dir, W, 'analysis', 'titles.md')),
      "the other video's titles stay there"
    )
    assert.match(readJson(dir, `${W}/analysis/model.json`).reusedFrom, /2026-12-01-older$/)
  })
})

describe('setup.mjs titles', () => {
  test('default without a key; model falls back to default without one, and stays model with one', (t) => {
    const dir = tmpProject({ [CONFIG]: { video: { titles: 'model' } } }, t)
    let r = run('setup.mjs', ['propose', '--json'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    let out = r.json()
    assert.equal(out.settings.titles, 'default')
    assert.match(out.source.titles, /no TypeSafe key/)
    assert.ok(out.notes.some((n) => /TYPESAFE_API_KEY/.test(n)))
    r = run('setup.mjs', ['propose', '--json'], { cwd: dir, env: { TYPESAFE_API_KEY: 'x' } })
    out = r.json()
    assert.equal(out.settings.titles, 'model')
    assert.ok(out.estimate.some((l) => /^titles:/.test(l)))
  })

  test('a bad value stops; with a key, the default suggests the model', (t) => {
    const dir = tmpProject({ [CONFIG]: {} }, t)
    let r = run('setup.mjs', ['propose', '--set', 'titles=smart'], { cwd: dir })
    assert.equal(r.code, 2)
    assert.match(r.stderr, /titles must be default or model/)
    r = run('setup.mjs', ['propose', '--json'], { cwd: dir, env: { TYPESAFE_API_KEY: 'x' } })
    assert.ok(r.json().notes.some((n) => /--set titles=model/.test(n)))
  })
})
