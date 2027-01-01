#!/usr/bin/env node
// The title model (SKILL.md §3 and §6, references/title-model-playbook.md): before titles are proposed, measure
// which title and hook features go with outlier views in the video's niche, for its viewer and topic, and rank
// the candidate titles against that. Everything lives in the video's own folder, $W/analysis/, so a re-title,
// the Shorts or the next video in the same niche reuse it instead of paying again.
//
//   node title-model.mjs status  <$W> [--json]            # what's there and the next step
//   node title-model.mjs plan    <$W> [--init | --fields '<json>'] [--json]   # --init: a plan.json to fill; --fields: fills it; then: checks it, prints the cost
//   node title-model.mjs reuse   <$W> [--from <other $W>] [--days 30] [--json]   # a sibling's analysis of the same niche
//   node title-model.mjs fetch   <$W> [--min-views N] [--dry-run]   # YOUTUBE_API_KEY: searches, then the channels' uploads
//   node title-model.mjs build   <$W> [--no-oembed]      # scores outliers → dataset.json, hook-picks.json
//   node title-model.mjs tag     <$W> [--set titles|hooks|own|all] [--only a,b] [--limit N] [--dry-run [--json]]
//   node title-model.mjs sample  <$W> [--set titles|hooks] [--n 10] [--seed N] [--json]   # read before you trust it
//   node title-model.mjs analyze <$W>                    # → model.json, tags.csv, report.md
//   node title-model.mjs show    <$W> [--json]           # the findings, short, for the brief and the titles
//   node title-model.mjs rank    <$W> [--format long|short] [--file titles.txt | "title" …] [--json]
//
// Tagging is JEV (TypeSafe.ai `POST /v1/systemone`, one `noul` yes/no question per label, a tag at P ≥ 0.7), with
// TYPESAFE_API_KEY (TYPESAFE_BASE_URL and TYPESAFE_MODEL optional) read through env.mjs (the internal copy: tts-setup.mjs) and never printed.
// Without the key there is no model mode: the titles are written the default way (script playbook › Titles).
// Outlier × comes from trends.mjs (views ÷ the channel's own median); the YouTube data from YOUTUBE_API_KEY
// (`fetch`) or from a connected YouTube tool's saved JSON (`trends.mjs import --dir $W/analysis/scan`).
// Exit codes: 0 ok · 1 something to do first (no key, no data yet) · 2 a bad input (the message says which).
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CLICKBAIT_LEVELS,
  hasCuriosity,
  hasNumber,
  isDefinitional,
  isHype,
  titleWarnings
} from './packaging.mjs'
import { readScript } from './script-reader.mjs'
import * as S from './style.mjs'
import {
  SETS,
  SHAPE,
  THRESHOLD,
  UNRELIABLE,
  describe,
  guessLang,
  shapeOf
} from './title-labels.mjs'

// Where things live. The open-source copy reads the project's config and its .env through env.mjs. The internal
// copy has no env.mjs: it reads the repo's .env files through tts-setup.mjs and keeps its videos in
// <repo>/.youtube-videos.
let env, projectDir, loadConfig
try {
  ;({ env, projectDir } = await import('./env.mjs'))
  loadConfig = S.loadConfig
} catch {
  const T = await import('./tts-setup.mjs')
  env = (name) => T.envKey(name) || undefined
  projectDir = () => S.repo
  loadConfig = () => ({ workspace: join(S.repo, '.youtube-videos'), identity: {} })
}

const here = dirname(fileURLToPath(import.meta.url))
const DAY = 86400000

// ---------- statistics (exported for the tests) ----------
export const median = (xs) => {
  const v = xs.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b)
  if (!v.length) return null
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
const lo = (x) => Math.log(Math.max(x, 0.01))
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100)
const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000)

/**
 * One feature against outlier ×. `rows`: [{handle, outlier, tags: {label: bool}}]. Pooled medians with and
 * without it, the share of each that doubles its channel (≥ 2×), and the reading that counts: within each
 * channel, the median log-outlier of its titles with the feature minus those without, averaged over the
 * channels that have both (withinLift = e^mean), and in how many of them the feature was ahead.
 */
export function featureStats(rows, label) {
  const w = rows.filter((d) => d.tags[label])
  const wo = rows.filter((d) => !d.tags[label])
  if (w.length < 3 || wo.length < 3) return null
  const mw = median(w.map((d) => d.outlier))
  const mo = median(wo.map((d) => d.outlier))
  const hit = (g) => g.filter((d) => d.outlier >= 2).length / g.length
  const byChannel = new Map()
  for (const d of rows) {
    if (!byChannel.has(d.handle)) byChannel.set(d.handle, [[], []])
    byChannel.get(d.handle)[d.tags[label] ? 0 : 1].push(lo(d.outlier))
  }
  const diffs = [...byChannel.values()]
    .filter(([a, b]) => a.length && b.length)
    .map(([a, b]) => median(a) - median(b))
  return {
    label,
    n: w.length,
    channels: new Set(w.map((d) => d.handle)).size,
    share: r3(w.length / rows.length),
    medWith: r2(mw),
    medWithout: r2(mo),
    lift: mo ? r2(mw / mo) : null,
    hitWith: r3(hit(w)),
    hitWithout: r3(hit(wo)),
    withinChannels: diffs.length,
    withinLift: diffs.length ? r2(Math.exp(mean(diffs))) : null,
    withinPos: diffs.filter((x) => x > 0).length
  }
}

/**
 * wins · loses · neutral · thin. Thin: fewer than 8 titles, 4 channels or 5 channels with both. Wins: ahead
 * inside its own channel more often than not (55 %+) and either by a lot (×1.25+) or very consistently (65 %+);
 * loses is the mirror. A feature that is big in one channel and absent in the rest stays neutral.
 */
export function verdict(s) {
  if (!s || s.withinLift == null) return 'thin'
  if (s.n < 8 || s.channels < 4 || s.withinChannels < 5) return 'thin'
  const pos = s.withinPos / s.withinChannels
  if (s.withinLift > 1 && (s.withinLift >= 1.25 || pos >= 0.65) && pos >= 0.55) return 'wins'
  if (s.withinLift < 1 && (s.withinLift <= 0.8 || pos <= 0.35) && pos <= 0.45) return 'loses'
  return 'neutral'
}

/** Two-sided sign test: k = the smaller side's count, n = both sides' total. */
export function signTest(a, b) {
  const n = a + b
  if (!n) return 1
  const k = Math.min(a, b)
  let s = 0
  for (let i = 0; i <= k; i++) s += comb(n, i)
  return Math.min(1, (2 * s) / 2 ** n)
}
function comb(n, k) {
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return r
}

/** Every title feature (JEV labels + shape), its stats and verdict; pairs of JEV labels (8+ titles, 4+ channels). */
export function analyzeTitles(rows, jevLabels) {
  const all = [...jevLabels, ...Object.keys(SHAPE)]
  const sorted = rows.map((d) => d.outlier).sort((a, b) => a - b)
  const cut = sorted[Math.floor(sorted.length * 0.75)] ?? null
  const top = rows.filter((d) => d.outlier >= cut)
  const prevalence = (group, l) =>
    group.length ? r2(group.filter((d) => d.tags[l]).length / group.length) : null
  const features = all
    .map((l) => {
      const s = featureStats(rows, l)
      if (!s) return null
      return {
        ...s,
        kind: SHAPE[l] ? 'shape' : 'jev',
        describe: describe('title', l),
        verdict: verdict(s),
        prevalenceAll: prevalence(rows, l),
        prevalenceTop: prevalence(top, l)
      }
    })
    .filter(Boolean)
    .sort((a, b) => (b.withinLift ?? 0) - (a.withinLift ?? 0))
  const combos = []
  for (const a of jevLabels)
    for (const b of jevLabels) {
      if (a >= b) continue
      const key = `${a}+${b}`
      const both = rows.map((d) => ({ ...d, tags: { [key]: d.tags[a] && d.tags[b] } }))
      const s = featureStats(both, key)
      if (s && s.n >= 8 && s.channels >= 4) combos.push({ ...s, verdict: verdict(s) })
    }
  combos.sort((a, b) => (b.withinLift ?? 0) - (a.withinLift ?? 0))
  return {
    n: rows.length,
    channels: new Set(rows.map((d) => d.handle)).size,
    medianOutlier: r2(median(rows.map((d) => d.outlier))),
    topQuartileCut: r2(cut),
    features,
    combos: combos.slice(0, 12),
    topOutliers: topOutliers(rows, features)
  }
}

/**
 * The titles to learn from: the biggest outliers, at most `perChannel` from one channel (one channel's hits
 * shouldn't fill the list), each with the features it carries, sorted by the model's verdict on them.
 */
export function topOutliers(rows, features, n = 15, perChannel = 2) {
  const verdictOf = Object.fromEntries(features.map((f) => [f.label, f.verdict]))
  const taken = new Map()
  const out = []
  for (const d of [...rows].sort((a, b) => b.outlier - a.outlier)) {
    if (out.length >= n) break
    if ((taken.get(d.handle) || 0) >= perChannel) continue
    taken.set(d.handle, (taken.get(d.handle) || 0) + 1)
    const on = Object.keys(d.tags).filter((l) => d.tags[l])
    out.push({
      id: d.id,
      url: d.url,
      title: d.title,
      channel: d.channel || d.handle,
      outlier: d.outlier,
      views: d.views,
      wins: on.filter((l) => verdictOf[l] === 'wins'),
      loses: on.filter((l) => verdictOf[l] === 'loses'),
      other: on.filter((l) => !['wins', 'loses'].includes(verdictOf[l]))
    })
  }
  return out
}

/**
 * Hooks, paired: each channel's best video against its worst. `pairs`: {handle: {top: tags, bottom: tags}}.
 * Per label, how many pairs only the winner has it, only the loser, both; the share on each side; a sign test.
 */
export function analyzeHooks(pairs, labels) {
  const full = Object.values(pairs).filter((p) => p.top && p.bottom)
  const tops = Object.values(pairs).filter((p) => p.top)
  const bottoms = Object.values(pairs).filter((p) => p.bottom)
  const features = labels.map((l) => {
    const topOnly = full.filter((p) => p.top[l] && !p.bottom[l]).length
    const bottomOnly = full.filter((p) => p.bottom[l] && !p.top[l]).length
    const both = full.filter((p) => p.top[l] && p.bottom[l]).length
    const v =
      topOnly - bottomOnly >= 3 && topOnly >= 2 * Math.max(1, bottomOnly)
        ? 'winners'
        : bottomOnly - topOnly >= 3 && bottomOnly >= 2 * Math.max(1, topOnly)
          ? 'losers'
          : 'mixed'
    return {
      label: l,
      describe: describe('hook', l),
      topOnly,
      bottomOnly,
      both,
      shareTop: tops.length ? r2(tops.filter((p) => p.top[l]).length / tops.length) : null,
      shareBottom: bottoms.length
        ? r2(bottoms.filter((p) => p.bottom[l]).length / bottoms.length)
        : null,
      signP: r3(signTest(topOnly, bottomOnly)),
      verdict: v
    }
  })
  features.sort((a, b) => b.topOnly - b.bottomOnly - (a.topOnly - a.bottomOnly))
  return { pairs: full.length, features }
}

/**
 * A candidate title against the model: the winning and losing features it carries, a signal (e^ the sum of
 * their log within-channel lifts: a direction, not a forecast), the pairs it completes, and honesty checks.
 */
export function scoreTitle(title, tags, model) {
  const feats = model.features || []
  const has = (l) => !!tags[l]
  const plus = feats.filter((f) => f.verdict === 'wins' && has(f.label))
  const minus = feats.filter((f) => f.verdict === 'loses' && has(f.label))
  const signal = Math.exp([...plus, ...minus].reduce((s, f) => s + Math.log(f.withinLift), 0))
  const combos = (model.combos || []).filter(
    (c) => c.verdict === 'wins' && c.label.split('+').every(has)
  )
  const missing = feats
    .filter((f) => f.verdict === 'wins' && f.kind === 'jev' && !has(f.label))
    .slice(0, 3)
  const checks = []
  if (has('free'))
    checks.push('free: only if the video really is free to follow (no card, no trial)')
  if (has('news')) checks.push('news: only if it is new this month')
  if (has('money')) checks.push('money: only with real numbers the video shows')
  if (has('number')) checks.push('number: the video must prove it')
  if (has('superlative')) checks.push('superlative: only if the video compares it')
  if (has('viral')) checks.push('viral: only with reach the video shows')
  const chars = [...String(title)].length
  if (chars > 60) checks.push(`${chars} characters: over 60, the end is cut on mobile`)
  return {
    title,
    chars,
    signal: r2(signal),
    plus: plus.map((f) => f.label),
    minus: minus.map((f) => f.label),
    combos: combos.map((c) => c.label),
    missing: missing.map((f) => f.label),
    checks
  }
}

// ---------- the CLI (run at the end of the file, once every helper is defined) ----------

async function main(args) {
  const cmd = args[0]
  const flag = (name, d) => {
    const i = args.indexOf(name)
    return i < 0 ? d : (args[i + 1] ?? d)
  }
  const has = (name) => args.includes(name)
  const VALUE_FLAGS = [
    '--min-views',
    '--from',
    '--days',
    '--set',
    '--only',
    '--limit',
    '--n',
    '--seed',
    '--format',
    '--file',
    '--fields'
  ]
  const positional = args
    .slice(1)
    .filter((a, i, all) => !a.startsWith('--') && !VALUE_FLAGS.includes(all[i - 1]))
  const die = (m, code = 2) => {
    console.error('title-model: ' + m)
    process.exit(code)
  }
  const USAGE = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    .split('\n')
    .slice(6, 16)
    .map((l) => l.replace(/^\/\/ ?/, ''))
    .join('\n')
  if (!cmd || !positional[0]) {
    console.error(USAGE)
    process.exit(cmd ? 2 : 1)
  }
  const W = resolve(positional[0])
  const A = join(W, 'analysis')
  const SCAN = join(A, 'scan')
  const P = (f) => join(A, f)
  const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
  const maybe = (p) => (existsSync(p) ? readJson(p) : null)
  const writeJson = (p, v) => {
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(v, null, 1) + '\n')
  }
  const style = maybe(join(W, 'style.json')) || {}
  const cfg = loadConfig(W)
  const project = projectDir(W)
  const key = () => env('TYPESAFE_API_KEY', W)
  const noKey = () =>
    die(
      'no TYPESAFE_API_KEY: the title model tags with JEV (TypeSafe.ai). Add the key to the environment or the ' +
        "project's .env, or write the titles the default way (style.json titles: default; script playbook › Titles)",
      1
    )
  const trends = (targs) =>
    spawnSync(process.execPath, [join(here, 'trends.mjs'), ...targs], {
      cwd: project,
      encoding: 'utf8'
    })
  const plan = () => {
    const p = maybe(P('plan.json'))
    if (!p)
      die(
        `no ${P('plan.json')}: run \`title-model.mjs plan ${positional[0]} --init\` and fill it`,
        1
      )
    return p
  }

  // ---------- status ----------
  if (cmd === 'status') {
    const steps = [
      ['plan', existsSync(P('plan.json')), `plan ${W} --init, fill plan.json, then plan ${W}`],
      [
        'data',
        existsSync(join(SCAN, 'raw')),
        `fetch ${W} (YOUTUBE_API_KEY), or a YouTube tool's JSON → trends.mjs import --dir ${SCAN}`
      ],
      ['dataset', existsSync(P('dataset.json')), `build ${W}`],
      ['title tags', existsSync(P('jev-titles.json')), `tag ${W} --set titles`],
      [
        'hook transcripts',
        existsSync(P('transcripts')) && readdirSync(P('transcripts')).length > 0,
        `save the transcripts listed in hook-picks.json to ${P('transcripts')}/<id>.txt (optional)`
      ],
      ['hook tags', existsSync(P('jev-hooks.json')), `tag ${W} --set hooks (optional)`],
      ['model', existsSync(P('model.json')), `analyze ${W}`],
      ['titles ranked', existsSync(P('titles.md')), `rank ${W} --file <candidates>`]
    ]
    // the next step: the first one not done after the last one done (the optional hook steps aside)
    const optional = ['hook transcripts', 'hook tags']
    const lastDone = steps.findLastIndex(([n, done]) => done && !optional.includes(n))
    const next = steps.find(([n, done], i) => !done && !optional.includes(n) && i > lastDone)
    const m = maybe(P('model.json'))
    if (has('--json')) {
      console.log(
        JSON.stringify({
          key: Boolean(key()),
          steps: steps.map(([name, done]) => ({ name, done, optional: optional.includes(name) })),
          next: next?.[0] ?? null,
          reusedFrom: m?.reusedFrom ?? null
        })
      )
      process.exit(0)
    }
    console.log(`title model in ${A} (TYPESAFE_API_KEY ${key() ? 'found' : 'missing'})`)
    for (const [name, done] of steps) console.log(`  ${done ? '✓' : '·'} ${name}`)
    if (next) console.log(`next: title-model.mjs ${next[2]}`)
    if (m?.reusedFrom) console.log(`reused from ${m.reusedFrom}`)
    process.exit(0)
  }

  // ---------- plan ----------
  if (cmd === 'plan') {
    const fresh = () => ({
      topic: style.topic || basename(W).replace(/^\d{4}-\d{2}-\d{2}-/, ''),
      icp: '',
      keyword: '',
      level: style.level ?? null,
      language: style.language || cfg.identity?.language || 'en',
      regionCode: (style.language || cfg.identity?.language) === 'es' ? 'ES' : 'US',
      queries: [],
      niche: '',
      excludeChannels: [],
      since: 365,
      formats: ['long'],
      minViews: 20000,
      maxChannels: 40,
      maxCredits: 120,
      createdAt: new Date().toISOString()
    })
    const problemsOf = (p) => {
      const problems = []
      if (!p.icp) problems.push('icp is empty (the viewer, from the brief)')
      if (!p.keyword) problems.push('keyword is empty (the main search phrase)')
      if (!Array.isArray(p.queries) || p.queries.length < 4 || p.queries.length > 20)
        problems.push(`queries: 4–20 search phrases, got ${p.queries?.length ?? 0}`)
      if (p.niche)
        try {
          new RegExp(p.niche, 'iu')
        } catch (e) {
          problems.push(`niche is not a valid regex (${e.message})`)
        }
      if (!(p.formats || ['long']).every((f) => ['long', 'short'].includes(f)))
        problems.push('formats: long and/or short')
      return problems
    }
    const costOf = (p) => {
      const formats = p.formats || ['long']
      const durations = formats.reduce((n, f) => n + (f === 'long' ? 2 : 1), 0)
      return {
        units: p.queries.length * durations * 100 + p.maxChannels * 2 + 20,
        jevCalls: p.maxChannels * 30 + p.queries.length * 25,
        minutes: '5–15'
      }
    }
    if (has('--init')) {
      if (existsSync(P('plan.json'))) die(`${P('plan.json')} exists: edit it`)
      writeJson(P('plan.json'), fresh())
      console.log(
        `wrote ${P('plan.json')}: fill icp (the brief's viewer), keyword (the main search phrase), 8–16 queries the ` +
          'viewer would search (the topic and its neighbours), and niche (a regex the titles must match, empty = all)'
      )
      process.exit(0)
    }
    if (has('--fields')) {
      const FIELDS = {
        topic: 'text',
        icp: 'text',
        keyword: 'text',
        niche: 'text',
        language: 'text',
        regionCode: 'text',
        queries: 'list',
        excludeChannels: 'list',
        formats: 'list',
        level: 'number',
        since: 'number',
        minViews: 'number',
        maxChannels: 'number',
        maxCredits: 'number'
      }
      let given
      try {
        given = JSON.parse(flag('--fields', ''))
      } catch (e) {
        die(`--fields is not JSON (${e.message})`)
      }
      if (!given || typeof given !== 'object' || Array.isArray(given))
        die('--fields wants a JSON object')
      const fields = {}
      for (const [k, v] of Object.entries(given)) {
        if (!FIELDS[k]) die(`plan.json has no field ${k}`)
        if (FIELDS[k] === 'text') {
          if (typeof v !== 'string') die(`${k} is text`)
          fields[k] = v.trim()
        } else if (FIELDS[k] === 'list') {
          if (!Array.isArray(v) || !v.every((x) => typeof x === 'string'))
            die(`${k} is a list of text`)
          fields[k] = [...new Set(v.map((x) => x.trim()).filter(Boolean))]
        } else {
          if (v !== null && !Number.isFinite(Number(v))) die(`${k} is a number`)
          fields[k] = v === null ? null : Number(v)
        }
      }
      const merged = { ...(maybe(P('plan.json')) || fresh()), ...fields }
      const problems = problemsOf(merged)
      if (problems.length) {
        if (has('--json')) console.log(JSON.stringify({ plan: merged, problems, cost: null }))
        die(problems.join('\n'))
      }
      writeJson(P('plan.json'), merged)
    }
    const p = plan()
    const problems = problemsOf(p)
    if (has('--json')) {
      console.log(JSON.stringify({ plan: p, problems, cost: problems.length ? null : costOf(p) }))
      process.exit(problems.length ? 2 : 0)
    }
    if (problems.length) die(problems.join('\n'))
    const formats = p.formats || ['long']
    const { units, jevCalls: titles } = costOf(p)
    console.log(
      `plan for "${p.topic}" · viewer ${p.icp} · keyword "${p.keyword}" · ${p.language}-${p.regionCode}`
    )
    console.log(
      `  ${p.queries.length} queries × ${formats.join('+')}, the last ${p.since} days, up to ${p.maxChannels} channels`
    )
    console.log('cost (estimates; fetch --dry-run gives the exact requests):')
    console.log(
      `  YouTube Data API: ≈ ${units.toLocaleString('en')} quota units of the free 10,000 a day`
    )
    console.log(
      `  or a YouTube tool: ${p.queries.length} searches + ${p.maxChannels} channel listings + up to 56 transcripts`
    )
    console.log(
      `  JEV: ≈ ${titles.toLocaleString('en')} title calls at most (after the niche filter, usually far fewer) + up to 56 hooks + your own titles`
    )
    console.log(`  time: 5–15 minutes`)
    console.log(
      `  cap for a connector that bills: ${p.maxCredits ?? 120} credits (plan.json maxCredits)`
    )
    process.exit(0)
  }

  // ---------- reuse ----------
  if (cmd === 'reuse') {
    const days = Number(flag('--days', 30))
    const from = flag('--from', null)
    const norm = (s) =>
      String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
    if (from) {
      const src = join(resolve(from), 'analysis')
      if (!existsSync(join(src, 'model.json'))) die(`no model.json in ${src}`)
      mkdirSync(A, { recursive: true })
      const own = maybe(P('plan.json'))
      // everything but this video's own titles (titles.md, rank.json, the candidates' tags) and its own plan
      for (const f of readdirSync(src))
        if (
          !['titles.md', 'rank.json', 'jev-candidates.json'].includes(f) &&
          !(own && f === 'plan.json')
        )
          cpSync(join(src, f), join(A, f), { recursive: true })
      const m = readJson(P('model.json'))
      m.reusedFrom = resolve(from)
      writeJson(P('model.json'), m)
      console.log(
        `copied the analysis of ${basename(resolve(from))} into ${A} (model from ${m.createdAt?.slice(0, 10)})`
      )
      const differs = planDiffers(own, m.plan, style)
      if (differs.length)
        console.log(
          `warning: that model was built for ${differs.join(' and ')}: its signal is weak for this video; build a model for this viewer (status shows the steps)`
        )
      process.exit(0)
    }
    const mine = maybe(P('plan.json')) || {}
    const myLevel = mine.level ?? style.level ?? null
    const ws = cfg.workspace
    const found = []
    for (const d of existsSync(ws) ? readdirSync(ws) : []) {
      const dir = join(ws, d)
      if (d.startsWith('.') || resolve(dir) === W) continue
      const mp = join(dir, 'analysis', 'model.json')
      if (!existsSync(mp)) continue
      const m = readJson(mp)
      const age = (Date.now() - Date.parse(m.createdAt || statSync(mp).mtime)) / DAY
      const sameKeyword = !!mine.keyword && norm(m.plan?.keyword) === norm(mine.keyword)
      const sameIcp = !!mine.icp && norm(m.plan?.icp) === norm(mine.icp)
      // a model only knows its viewer's level when its plan recorded it
      const sameLevel =
        myLevel == null || m.plan?.level == null || Number(m.plan.level) === Number(myLevel)
      found.push({
        dir,
        age: Math.round(age),
        keyword: m.plan?.keyword,
        icp: m.plan?.icp,
        level: m.plan?.level,
        sameKeyword,
        sameIcp,
        sameLevel
      })
    }
    // no plan yet means no viewer and no keyword to compare: nothing is "the same niche" by default
    const noPlan = !mine.keyword || !mine.icp
    const fit = noPlan
      ? []
      : found.filter((f) => f.age <= days && f.sameKeyword && f.sameIcp && f.sameLevel)
    if (has('--json')) {
      const sorted = [...found].sort((x, y) => x.age - y.age)
      console.log(
        JSON.stringify({
          noPlan,
          days,
          found: sorted.map((f) => ({
            folder: basename(f.dir),
            age: f.age,
            keyword: f.keyword ?? null,
            icp: f.icp ?? null,
            level: f.level ?? null,
            fits: fit.includes(f)
          })),
          fit: fit.length ? basename([...fit].sort((x, y) => x.age - y.age)[0].dir) : null
        })
      )
      process.exit(fit.length ? 0 : 1)
    }
    if (!found.length) {
      console.log('no other video has a title model yet: build one (status shows the steps)')
      process.exit(1)
    }
    for (const f of found.sort((a, b) => a.age - b.age))
      console.log(
        `${fit.includes(f) ? '✓' : '·'} ${basename(f.dir)} · ${f.age} d old · keyword "${f.keyword}" · viewer ${f.icp}${f.level != null ? ` (level ${f.level})` : ''}`
      )
    if (noPlan) {
      console.log(
        "this video has no plan yet: plan --init, fill icp (the brief's viewer, in their words) and keyword, then reuse. A model built for another viewer or keyword ranks the wrong titles"
      )
      process.exit(1)
    }
    console.log(
      fit.length
        ? `reusable (≤ ${days} days, same keyword and viewer): title-model.mjs reuse ${positional[0]} --from ${fit[0].dir}`
        : `none fits (≤ ${days} days, same keyword and viewer): build a new one`
    )
    process.exit(fit.length ? 0 : 1)
  }

  // ---------- fetch (YouTube Data API: searches, then the channels behind the results) ----------
  if (cmd === 'fetch') {
    const p = plan()
    const minViews = Number(flag('--min-views', p.minViews ?? 0))
    if (!Number.isFinite(minViews) || minViews < 0) die('--min-views wants a number of views')
    const dry = has('--dry-run')
    const common = [
      '--dir',
      SCAN,
      '--since',
      String(p.since || 365),
      '--lang',
      p.language,
      '--formats',
      (p.formats || ['long']).join(','),
      ...(p.regionCode ? ['--region', p.regionCode] : [])
    ]
    const r1 = trends([
      'fetch',
      ...common,
      '--no-channels',
      '--keywords',
      p.queries.join(','),
      ...(dry ? ['--dry-run'] : [])
    ])
    process.stdout.write(r1.stdout)
    if (r1.status !== 0) {
      process.stderr.write(r1.stderr)
      process.exit(r1.status || 1)
    }
    if (dry) {
      console.log(
        `then the uploads of up to ${p.maxChannels} channels behind the results with a video over ${minViews.toLocaleString('en')} views: ≈ ${p.maxChannels * 2 + 2} more units`
      )
      process.exit(0)
    }
    // the channels behind the results with a video over minViews (--min-views beats the plan's), biggest first
    const counts = new Map()
    for (const f of readdirSync(join(SCAN, 'raw')).filter(
      (f) => f.startsWith('api-') && f.endsWith('.json')
    )) {
      for (const r of readJson(join(SCAN, 'raw', f)).rows || []) {
        if (!r.handle || (r.views ?? 0) < minViews) continue
        if (
          (p.excludeChannels || []).map((h) => h.replace(/^@/, '').toLowerCase()).includes(r.handle)
        )
          continue
        counts.set(r.handle, Math.max(counts.get(r.handle) || 0, r.views))
      }
    }
    const handles = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, p.maxChannels)
      .map(([h]) => '@' + h)
    if (!handles.length)
      die(
        `no channel in the results has a video over ${minViews} views: lower it (--min-views, or plan.json)`,
        1
      )
    const r2_ = trends(['fetch', ...common, '--no-keywords', '--channels', handles.join(',')])
    process.stdout.write(r2_.stdout)
    if (r2_.status !== 0) {
      process.stderr.write(r2_.stderr)
      process.exit(r2_.status || 1)
    }
    console.log(`next: title-model.mjs build ${positional[0]}`)
    process.exit(0)
  }

  // ---------- build ----------
  if (cmd === 'build') {
    const p = plan()
    if (!existsSync(join(SCAN, 'raw')))
      die(`no data in ${SCAN}/raw: run fetch, or import a YouTube tool's JSON there`, 1)
    const s = trends(['score', '--dir', SCAN, '--min-views', '0'])
    if (s.status !== 0) die(`trends.mjs score failed:\n${s.stderr}`, 1)
    const cand = readJson(join(SCAN, 'candidates.json'))
    const formats = p.formats || ['long']
    const niche = p.niche ? new RegExp(p.niche, 'iu') : null
    const excluded = new Set(
      (p.excludeChannels || []).map((h) => h.replace(/^@/, '').toLowerCase())
    )
    let rows = cand.rows.filter(
      (r) =>
        formats.includes(r.format) &&
        r.outlierBasis === 'channel median' &&
        r.outlier != null &&
        !excluded.has(String(r.handle).toLowerCase()) &&
        (r.ageDays == null || r.ageDays <= (p.since || 365) + 15)
    )
    // a YouTube tool may return auto-translated titles: the original comes from oEmbed (free, no key).
    // Every row that didn't come from the YouTube API is checked, whatever its importer calls itself
    // (the public trends.mjs labels them 'import', the internal one 'manifold').
    const imported = rows.filter((r) => r.source !== 'youtube-api')
    if (imported.length && !has('--no-oembed')) {
      const cache = maybe(P('oembed.json')) || {}
      const todo = imported.map((r) => r.id).filter((id) => !cache[id])
      let n = 0
      await pool(todo, 8, async (id) => {
        try {
          const res = await fetch(
            `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`
          )
          cache[id] = res.ok ? { title: (await res.json()).title } : { error: res.status }
          n++
        } catch (e) {
          cache[id] = { error: String(e.message || e) }
        }
      })
      writeJson(P('oembed.json'), cache)
      for (const r of rows) if (cache[r.id]?.title) r.title = cache[r.id].title
      if (todo.length) console.log(`original titles from oEmbed: ${n} of ${todo.length}`)
    }
    const before = rows.length
    const lang = String(p.language || '').slice(0, 2)
    const otherLang = (r) => {
      const l = r.lang
        ? String(r.lang).slice(0, 2)
        : ['en', 'es'].includes(lang)
          ? guessLang(r.title)
          : null
      return l && lang && l !== lang
    }
    const dropped = { language: rows.filter(otherLang).length }
    rows = rows.filter((r) => !otherLang(r))
    dropped.niche = niche ? rows.filter((r) => !niche.test(r.title)).length : 0
    if (niche) rows = rows.filter((r) => niche.test(r.title))
    // a channel counts once it has 2+ titles here (the reading is inside each channel)
    const perChannel = new Map()
    for (const r of rows) perChannel.set(r.handle, (perChannel.get(r.handle) || 0) + 1)
    dropped.singleChannel = rows.filter((r) => perChannel.get(r.handle) < 2).length
    rows = rows.filter((r) => perChannel.get(r.handle) >= 2)
    const dataset = rows.map((r) => ({
      id: r.id,
      url: r.url,
      title: r.title,
      handle: r.handle,
      channel: r.channel,
      format: r.format,
      views: r.views,
      outlier: r.outlier,
      ageDays: r.ageDays
    }))
    writeJson(P('dataset.json'), dataset)
    // hooks: each channel's best video against its worst, long videos, the channels with the most titles
    const longBy = new Map()
    for (const r of dataset.filter((d) => d.format === formats[0]))
      longBy.set(r.handle, [...(longBy.get(r.handle) || []), r])
    const picks = []
    for (const [handle, list] of [...longBy.entries()]
      .filter(([, l]) => l.length >= 4)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 28)) {
      const s = [...list].sort((a, b) => b.outlier - a.outlier)
      for (const [side, r] of [
        ['top', s[0]],
        ['bottom', s.at(-1)]
      ])
        picks.push({
          id: r.id,
          side,
          handle,
          channel: r.channel,
          outlier: r.outlier,
          title: r.title
        })
    }
    writeJson(P('hook-picks.json'), picks)
    mkdirSync(P('transcripts'), { recursive: true })
    const chans = new Set(dataset.map((d) => d.handle)).size
    console.log(
      `${dataset.length} titles from ${chans} channels (of ${before}: ${dropped.language} in another language, ` +
        `${dropped.niche} off the niche, ${dropped.singleChannel} alone in their channel) → ${P('dataset.json')}`
    )
    console.log(`median outlier ${r2(median(dataset.map((d) => d.outlier)))}×`)
    if (dataset.length < 60 || chans < 8)
      console.log(
        'note: a small sample; findings will be thin. More queries or channels (plan.json) give more.'
      )
    console.log(
      `hooks: ${picks.length} transcripts to read (${picks.length / 2} channels, best and worst) → ${P('hook-picks.json')}; ` +
        `save each as ${P('transcripts')}/<id>.txt (a YouTube tool's transcript), or skip the hooks`
    )
    console.log(`next: title-model.mjs tag ${positional[0]} --dry-run`)
    process.exit(0)
  }

  // ---------- tag (JEV) ----------
  const ownItems = () => {
    const out = { titles: [], hooks: [] }
    const ws = cfg.workspace
    const folders = []
    for (const d of existsSync(ws) ? readdirSync(ws) : []) {
      if (d.startsWith('.')) continue
      const dir = join(ws, d)
      if (existsSync(join(dir, 'youtube.json'))) folders.push({ id: d, dir, kind: 'long' })
      const sh = join(dir, 'shorts')
      if (existsSync(sh))
        for (const s of readdirSync(sh))
          if (existsSync(join(sh, s, 'youtube.json')))
            folders.push({ id: `${d}/shorts/${s}`, dir: join(sh, s), kind: 'short' })
    }
    for (const f of folders) {
      try {
        const y = readJson(join(f.dir, 'youtube.json'))
        if (y.title) out.titles.push({ id: f.id, kind: f.kind, text: String(y.title) })
      } catch {}
      const sp = join(f.dir, 'script.md')
      if (existsSync(sp)) {
        const text = openingWords(readFileSync(sp, 'utf8'), f.kind === 'short')
        if (text) out.hooks.push({ id: f.id, kind: f.kind, text })
      }
    }
    return out
  }
  const hookItems = () => {
    const picks = maybe(P('hook-picks.json')) || []
    return picks
      .map((p) => {
        const f = join(P('transcripts'), `${p.id}.txt`)
        if (!existsSync(f)) return null
        const words = readFileSync(f, 'utf8')
          .replace(/\[[^\]]*\]/g, ' ')
          .replace(/>>/g, ' ')
          .split(/\s+/)
          .filter(Boolean)
        return words.length ? { id: p.id, text: words.slice(0, 80).join(' ') } : null
      })
      .filter(Boolean)
  }

  if (cmd === 'tag') {
    const which = flag('--set', 'all')
    const only = flag('--only', null)?.split(',')
    const limit = Number(flag('--limit', 0)) || undefined
    const jobs = []
    const ds = maybe(P('dataset.json'))
    if (['titles', 'all'].includes(which)) {
      if (!ds) die(`no dataset.json: run build ${positional[0]} first`, 1)
      jobs.push(['title', ds.map((d) => ({ id: d.id, text: d.title })), P('jev-titles.json')])
    }
    if (['hooks', 'all'].includes(which)) {
      const items = hookItems()
      if (items.length) jobs.push(['hook', items, P('jev-hooks.json')])
      else if (which === 'hooks')
        die(`no transcripts in ${P('transcripts')} for hook-picks.json`, 1)
    }
    if (['own', 'all'].includes(which)) {
      const own = ownItems()
      if (own.titles.length) jobs.push(['title', own.titles, P('jev-own-titles.json')])
      if (own.hooks.length) jobs.push(['hook', own.hooks, P('jev-own-hooks.json')])
    }
    if (!jobs.length) die('nothing to tag', 1)
    const k = key()
    const counts = []
    for (const [set, items, file] of jobs) {
      const labels = Object.keys(SETS[set].labels).filter((l) => !only || only.includes(l))
      const prev = maybe(file)
      const todo = items
        .slice(0, limit)
        .filter(
          (it) =>
            only ||
            !prev?.items?.[it.id] ||
            labels.some((l) => prev.items[it.id].scores?.[l] == null)
        )
      counts.push({
        file: basename(file),
        set,
        todo: todo.length,
        total: items.length,
        labels: labels.length
      })
      if (!(has('--dry-run') && has('--json')))
        console.log(
          `${basename(file)}: ${todo.length} of ${items.length} to tag, ${labels.length} labels (1 JEV call each)`
        )
      if (has('--dry-run')) continue
      if (!k) noKey()
      const res = await tagWithJev(set, todo, labels, file, prev, { key: k, W })
      console.log(`  done ${res.done}, failed ${res.failed}; ${res.usage.calls} calls so far`)
    }
    if (has('--dry-run') && has('--json'))
      console.log(
        JSON.stringify({
          key: Boolean(k),
          jobs: counts,
          calls: counts.reduce((n, c) => n + c.todo, 0)
        })
      )
    else if (has('--dry-run'))
      console.log(key() ? 'TYPESAFE_API_KEY found' : 'no TYPESAFE_API_KEY yet')
    else
      console.log(
        `next: title-model.mjs sample ${positional[0]} (read 10 before trusting the tags)`
      )
    process.exit(0)
  }

  // ---------- sample ----------
  if (cmd === 'sample') {
    const set = flag('--set', 'titles') === 'hooks' ? 'hook' : 'title'
    const j = maybe(P(set === 'hook' ? 'jev-hooks.json' : 'jev-titles.json'))
    if (!j) die(`no ${set} tags yet: run tag first`, 1)
    const ids = Object.keys(j.items)
    let seed = Number(flag('--seed', 7))
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const n = Math.min(Number(flag('--n', 10)), ids.length)
    const pick = [...ids].sort(() => rand() - 0.5).slice(0, n)
    if (has('--json')) {
      console.log(
        JSON.stringify({
          set: set === 'hook' ? 'hooks' : 'titles',
          threshold: THRESHOLD,
          definitions: SETS[set].labels,
          items: pick.map((id) => ({
            id,
            text: j.items[id].text,
            labels: Object.entries(j.items[id].scores)
              .filter(([, v]) => v != null && v >= THRESHOLD)
              .map(([l]) => l)
          }))
        })
      )
      process.exit(0)
    }
    for (const id of pick) {
      const it = j.items[id]
      const yes = Object.entries(it.scores)
        .filter(([, v]) => v != null && v >= THRESHOLD)
        .map(([l]) => l)
      console.log(`\n${it.text.slice(0, 400)}\n  → ${yes.join(', ') || '(no label)'}`)
    }
    console.log(
      `\nRead each: does every label hold, and is one missing? A label wrong on 2+ of ${n} gets its definition ` +
        `tightened in title-labels.mjs and re-tagged (tag --only <label>) before analyze.`
    )
    process.exit(0)
  }

  // ---------- analyze ----------
  if (cmd === 'analyze') {
    const p = plan()
    const ds = maybe(P('dataset.json'))
    const jt = maybe(P('jev-titles.json'))
    if (!ds || !jt) die(`needs dataset.json and jev-titles.json (build, then tag)`, 1)
    const jevLabels = Object.keys(SETS.title.labels).filter((l) => !UNRELIABLE.title.includes(l))
    const tagged = ds
      .filter((d) => jt.items[d.id])
      .map((d) => ({
        ...d,
        tags: {
          ...Object.fromEntries(
            jevLabels.map((l) => [l, (jt.items[d.id].scores[l] ?? 0) >= THRESHOLD])
          ),
          ...shapeOf(d.title)
        }
      }))
    const titles = {}
    for (const f of p.formats || ['long']) {
      const rows = tagged.filter((d) => d.format === f)
      if (rows.length >= 30) titles[f] = analyzeTitles(rows, jevLabels)
    }
    if (!Object.keys(titles).length)
      die(`fewer than 30 tagged titles in any format (${tagged.length}): widen the plan`, 1)
    // hooks, paired
    let hooks = null
    const jh = maybe(P('jev-hooks.json'))
    const picks = maybe(P('hook-picks.json')) || []
    if (jh) {
      const hookLabels = Object.keys(SETS.hook.labels).filter((l) => !UNRELIABLE.hook.includes(l))
      const pairs = {}
      for (const pk of picks) {
        const it = jh.items[pk.id]
        if (!it) continue
        pairs[pk.handle] ||= {}
        pairs[pk.handle][pk.side] = Object.fromEntries(
          hookLabels.map((l) => [l, (it.scores[l] ?? 0) >= THRESHOLD])
        )
      }
      hooks = analyzeHooks(pairs, hookLabels)
    }
    // your own titles and hooks: how often they carry each feature
    const own = {}
    const prevalence = (file, set) => {
      const j = maybe(P(file))
      if (!j) return null
      const items = ownItems()[set === 'title' ? 'titles' : 'hooks']
      const kindOf = Object.fromEntries(items.map((i) => [i.id, i.kind]))
      const out = {}
      for (const kind of ['long', 'short']) {
        const its = Object.entries(j.items).filter(([id]) => kindOf[id] === kind)
        if (!its.length) continue
        const labels = Object.keys(SETS[set].labels)
        out[kind] = { n: its.length }
        for (const l of labels)
          out[kind][l] = r2(
            its.filter(([, v]) => (v.scores[l] ?? 0) >= THRESHOLD).length / its.length
          )
        if (set === 'title')
          for (const s of Object.keys(SHAPE))
            out[kind][s] = r2(its.filter(([, v]) => SHAPE[s].test(v.text)).length / its.length)
      }
      return out
    }
    own.titles = prevalence('jev-own-titles.json', 'title')
    own.hooks = prevalence('jev-own-hooks.json', 'hook')
    const model = {
      version: 1,
      createdAt: new Date().toISOString(),
      plan: {
        topic: p.topic,
        icp: p.icp,
        keyword: p.keyword,
        language: p.language,
        regionCode: p.regionCode,
        queries: p.queries,
        niche: p.niche
      },
      tagger: { model: jt.model, threshold: THRESHOLD },
      titles,
      hooks,
      own,
      caveats: [
        'Within-channel comparisons remove the channel, not the topic: a feature can stand for what the niche searches for.',
        'These are tendencies, not causes: say "goes with", never "causes".',
        'A feature is only worth using when the video makes it true (free, new, a number, money).'
      ]
    }
    const prevModel = maybe(P('model.json'))
    if (prevModel?.reusedFrom) model.reusedFrom = prevModel.reusedFrom
    writeJson(P('model.json'), model)
    writeFileSync(P('tags.csv'), tagsCsv(tagged, jevLabels))
    writeFileSync(P('report.md'), report(model))
    console.log(summary(model))
    console.log(`\n→ ${P('model.json')}, tags.csv, report.md`)
    process.exit(0)
  }

  // ---------- show ----------
  if (cmd === 'show') {
    const m = maybe(P('model.json'))
    if (!m) die(`no model.json in ${A}: status shows the steps`, 1)
    if (has('--json')) console.log(JSON.stringify(m, null, 1))
    else console.log(summary(m))
    process.exit(0)
  }

  // ---------- rank ----------
  if (cmd === 'rank') {
    // a Short's folder ($W/shorts/<n>-<slug>) uses its long video's analysis
    let mdir = A
    if (!existsSync(join(mdir, 'model.json')) && basename(dirname(W)) === 'shorts')
      mdir = join(dirname(dirname(W)), 'analysis')
    const m = maybe(join(mdir, 'model.json'))
    if (!m) die(`no model.json in ${mdir}: analyze first`, 1)
    const fmt = flag('--format', basename(dirname(W)) === 'shorts' ? 'short' : 'long')
    const tm = m.titles[fmt] || m.titles.long || Object.values(m.titles)[0]
    const usedFormat = m.titles[fmt] ? fmt : Object.keys(m.titles).find((k) => m.titles[k] === tm)
    const file = flag('--file', null)
    const clickbait = Number(style.clickbait ?? 3)
    const titles = (file ? readFileSync(resolve(file), 'utf8').split('\n') : positional.slice(1))
      .map((t) => t.replace(/^\s*(\d+[.)]|[-*])\s+/, '').trim())
      .filter(Boolean)
    if (!titles.length) die('give the candidate titles: --file <one per line> or as arguments')
    const k = key()
    if (!k) noKey()
    const cacheFile = join(mdir, 'jev-candidates.json')
    const prev = maybe(cacheFile)
    const labels = Object.keys(SETS.title.labels)
    const items = titles.map((t) => ({ id: hashOf(t), text: t }))
    const todo = items.filter((it) => !prev?.items?.[it.id])
    if (todo.length)
      await tagWithJev('title', todo, labels, cacheFile, prev, { key: k, W, quiet: true })
    const jc = readJson(cacheFile)
    const ranked = items
      .map((it) => {
        const sc = jc.items[it.id]?.scores || {}
        const tags = {
          ...Object.fromEntries(labels.map((l) => [l, (sc[l] ?? 0) >= THRESHOLD])),
          ...shapeOf(it.text)
        }
        return withShape(scoreTitle(it.text, tags, tm), clickbait)
      })
      .sort((a, b) => b.signal - a.signal || a.chars - b.chars)
    const offer = pickOffer(ranked, clickbait)
    const out = {
      format: usedFormat,
      at: new Date().toISOString(),
      model: mdir,
      clickbait,
      ranked,
      offer: offer.map((r) => r.title),
      levelWarnings: titleWarnings(
        offer[0]?.title,
        offer.slice(1).map((r) => r.title),
        clickbait
      )
    }
    const differs = planDiffers(maybe(P('plan.json')), m.plan, style)
    if (differs.length) out.viewerWarning = `this model was built for ${differs.join(' and ')}`
    if (usedFormat !== fmt) out.note = `no ${fmt} model: ranked against the ${usedFormat} one`
    writeJson(join(A, 'rank.json'), out)
    writeFileSync(join(A, 'titles.md'), titlesMd(out, tm, m))
    if (has('--json')) console.log(JSON.stringify(out, null, 1))
    else console.log(readFileSync(join(A, 'titles.md'), 'utf8'))
    process.exit(0)
  }

  console.error(USAGE)
  process.exit(2)
}

// ---------- helpers ----------
async function pool(items, n, fn) {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (let it; (it = queue.shift()) !== undefined; ) await fn(it)
    })
  )
}
const hashOf = (t) => 'c' + createHash('sha1').update(String(t)).digest('hex').slice(0, 12)

/** The first ~80 spoken words of a script (a long video), or its [HOOK] section (a Short). */
export function openingWords(md, short = false) {
  const { sections, lines } = readScript(md)
  const hook = sections.findIndex((s) => s.tag === 'HOOK')
  const spoken = lines
    .filter((l) => l.kind === 'say' && !l.text.startsWith('|'))
    .filter((l) => !short || hook < 0 || l.section === hook)
    .map((l) => l.text)
    .join(' ')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return short ? spoken : spoken.split(' ').slice(0, 80).join(' ')
}

/** Tags `items` [{id, text}] with JEV, one call per text (all labels in it), 5 at a time, saved as it goes. */
async function tagWithJev(set, items, labels, file, prev, { key, W, quiet = false }) {
  const base = (env('TYPESAFE_BASE_URL', W) || 'https://api.typesafe.ai').replace(/\/$/, '')
  const model = env('TYPESAFE_MODEL', W) || 'jev-latest'
  const out = prev || {
    set,
    model,
    labels: {},
    items: {},
    usage: { input_tokens: 0, output_tokens: 0, calls: 0 }
  }
  out.labels = { ...out.labels, ...Object.fromEntries(labels.map((l) => [l, SETS[set].labels[l]])) }
  const questions = Object.fromEntries(
    labels.map((l, i) => [
      `l${i}`,
      {
        type: 'noul',
        instructions: `${SETS[set].task}\nLabel "${l}": ${SETS[set].labels[l]}\nDoes the label "${l}" apply to the state?`
      }
    ])
  )
  const save = () => {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(out, null, 1) + '\n')
  }
  let done = 0
  let failed = 0
  let fatal = null
  await pool(items, 5, async (it) => {
    if (fatal) return
    for (let attempt = 0; attempt < 5; attempt++) {
      let res
      try {
        res = await fetch(`${base}/v1/systemone`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, state: it.text.slice(0, 12000), questions })
        })
      } catch (e) {
        if (attempt === 4) {
          failed++
          if (!quiet) console.error(`  ${it.id}: ${e.cause?.code || e.message}`)
        }
        await sleep(2 ** attempt * 500)
        continue
      }
      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get('retry-after'))
        await sleep((Number.isFinite(ra) && ra > 0 ? ra : 2 ** attempt) * 1000)
        if (attempt === 4) failed++
        continue
      }
      const body = await res.json().catch(() => null)
      if (res.status === 401 || res.status === 403) {
        fatal = `TypeSafe refused the key (HTTP ${res.status}): check TYPESAFE_API_KEY`
        return
      }
      if (!res.ok || !body?.answers) {
        failed++
        if (!quiet)
          console.error(
            `  ${it.id}: HTTP ${res.status} ${JSON.stringify(body?.detail ?? body).slice(0, 200)}`
          )
        return
      }
      const scores = Object.fromEntries(
        labels.map((l, i) => {
          const v = body.answers[`l${i}`]?.noul
          return [l, typeof v === 'number' ? Math.round(v * 1000) / 1000 : null]
        })
      )
      out.items[it.id] = {
        text: it.text,
        scores: { ...(out.items[it.id]?.scores || {}), ...scores }
      }
      out.usage.input_tokens += body.usage?.input_tokens || 0
      out.usage.output_tokens += body.usage?.output_tokens || 0
      out.usage.calls++
      if (++done % 20 === 0) {
        save()
        if (!quiet) console.log(`  ${done}/${items.length}`)
      }
      return
    }
  })
  save()
  if (fatal) {
    console.error('title-model: ' + fatal)
    process.exit(1)
  }
  return { done, failed, usage: out.usage }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function tagsCsv(rows, jevLabels) {
  const cols = [...jevLabels, ...Object.keys(SHAPE)]
  const q = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
  return (
    ['id,channel,format,views,outlier,title,' + cols.join(',')]
      .concat(
        rows.map((d) =>
          [
            d.id,
            d.channel || d.handle,
            d.format,
            d.views,
            d.outlier,
            d.title,
            ...cols.map((c) => (d.tags[c] ? 1 : 0))
          ]
            .map(q)
            .join(',')
        )
      )
      .join('\n') + '\n'
  )
}

const x = (v) => (v == null ? '–' : `${v}×`)
const pct = (v) => (v == null ? '–' : `${Math.round(v * 100)} %`)
const featLine = (f) =>
  `${f.label} (${f.describe}): ${x(f.withinLift)}, ahead in ${f.withinPos}/${f.withinChannels} channels, ${f.n} titles`

/** The findings in a few lines: what wins and loses in titles, which openings go with the winners, your gaps. */
export function summary(m) {
  const out = []
  out.push(
    `Title model: "${m.plan.topic}" · viewer ${m.plan.icp} · keyword "${m.plan.keyword}"${m.reusedFrom ? ` (reused from ${basename(m.reusedFrom)})` : ''}`
  )
  for (const [fmt, t] of Object.entries(m.titles)) {
    out.push(
      `\n${fmt}: ${t.n} titles, ${t.channels} channels, niche median ${t.medianOutlier}× its own channel`
    )
    const wins = t.features.filter((f) => f.verdict === 'wins')
    const loses = t.features.filter((f) => f.verdict === 'loses').reverse()
    out.push('  wins:' + (wins.length ? '' : ' nothing clear'))
    for (const f of wins) out.push('    + ' + featLine(f))
    out.push('  loses:' + (loses.length ? '' : ' nothing clear'))
    for (const f of loses) out.push('    − ' + featLine(f))
    const neutral = t.features
      .filter((f) => f.verdict === 'neutral')
      .map((f) => `${f.label} ${x(f.withinLift)}`)
    if (neutral.length) out.push('  no clear effect: ' + neutral.join(', '))
    const combos = t.combos.filter((c) => c.verdict === 'wins').slice(0, 3)
    if (combos.length)
      out.push(
        '  pairs: ' +
          combos
            .map((c) => `${c.label} ${x(c.withinLift)} (${c.withinPos}/${c.withinChannels})`)
            .join(' · ')
      )
    if (t.topOutliers?.length) {
      out.push('  top outliers (take the move, not the words; report.md lists 15):')
      for (const o of t.topOutliers.slice(0, 5))
        out.push(
          `    ${x(o.outlier)} "${o.title}" (${o.channel})${o.wins.length ? ' + ' + o.wins.join(', ') : ''}${o.loses.length ? ' − ' + o.loses.join(', ') : ''}`
        )
    }
    const ownT = m.own?.titles?.[fmt]
    if (ownT) {
      const gaps = wins
        .filter(
          (f) =>
            ownT[f.label] != null &&
            f.prevalenceTop != null &&
            f.prevalenceTop - ownT[f.label] >= 0.2
        )
        .map(
          (f) =>
            `${f.label} ${pct(ownT[f.label])} of yours vs ${pct(f.prevalenceTop)} of the niche's top quarter`
        )
      if (gaps.length) out.push('  your gaps: ' + gaps.join(' · '))
    }
  }
  if (m.hooks) {
    out.push(
      `\nhooks: ${m.hooks.pairs} pairs (each channel's best video vs its worst; tendencies, not proof)`
    )
    const w = m.hooks.features.filter((f) => f.verdict === 'winners')
    const l = m.hooks.features.filter((f) => f.verdict === 'losers')
    for (const f of w)
      out.push(
        `    + ${f.label} (${f.describe}): winners ${f.topOnly} pairs vs ${f.bottomOnly}, p ${f.signP}`
      )
    for (const f of l)
      out.push(
        `    − ${f.label} (${f.describe}): losers ${f.bottomOnly} pairs vs ${f.topOnly}, p ${f.signP}`
      )
    if (!w.length && !l.length) out.push('    nothing clear')
    const ownH = m.own?.hooks?.long
    if (ownH)
      for (const f of w)
        if (ownH[f.label] != null && f.shareTop != null && f.shareTop - ownH[f.label] >= 0.2)
          out.push(
            `  your gap: ${f.label} in ${pct(ownH[f.label])} of your openings vs ${pct(f.shareTop)} of the winners`
          )
  } else out.push('\nhooks: not measured (no transcripts)')
  return out.join('\n')
}

function report(m) {
  const L = []
  L.push(`# Title model: ${m.plan.topic}`, '')
  L.push(
    `Built ${m.createdAt.slice(0, 10)}. Viewer: ${m.plan.icp}. Keyword: "${m.plan.keyword}". Language ${m.plan.language}, region ${m.plan.regionCode || '–'}.`
  )
  L.push(`Queries: ${m.plan.queries.join(' · ')}.`, '')
  L.push(
    '**How to read it.** Outlier × = a video\'s views ÷ the median of its own channel\'s latest uploads. The column that counts is **within the channel**: for each channel, its titles with the feature against its titles without it, averaged over the channels that have both; "ahead" = in how many channels the feature won. That removes channel size, not the topic. Tags: JEV (TypeSafe.ai), one yes/no question per label, counted at P ≥ ' +
      `${m.tagger.threshold}; shape features by regex. Verdicts: wins · loses · neutral · thin (too few titles or channels).`,
    ''
  )
  for (const [fmt, t] of Object.entries(m.titles)) {
    L.push(
      `## Titles (${fmt}): ${t.n} titles, ${t.channels} channels, niche median ${t.medianOutlier}×`,
      ''
    )
    L.push(
      '| Feature | Titles | Channels | × within channel | Channels ahead | Doubles its channel (with / without) | Top quarter / all | Verdict |'
    )
    L.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |')
    for (const f of t.features)
      L.push(
        `| ${f.label}: ${f.describe} | ${f.n} | ${f.channels} | ${x(f.withinLift)} | ${f.withinPos}/${f.withinChannels} | ${pct(f.hitWith)} / ${pct(f.hitWithout)} | ${pct(f.prevalenceTop)} / ${pct(f.prevalenceAll)} | ${f.verdict} |`
      )
    if (t.combos.length) {
      L.push('', '**Pairs** (8+ titles, 4+ channels):', '')
      for (const c of t.combos)
        L.push(
          `- ${c.label}: ${x(c.withinLift)}, ahead in ${c.withinPos}/${c.withinChannels} channels (${c.n} titles) · ${c.verdict}`
        )
    }
    if (t.topOutliers?.length) {
      L.push(
        '',
        `### Top outliers (${fmt}): the titles to learn from`,
        '',
        'The biggest outliers, at most 2 per channel, with the features each carries. Take the move (which features, how they combine), never the words.',
        ''
      )
      L.push('| # | Title | Channel | × | Wins | Loses | Other tags |')
      L.push('| ---: | --- | --- | ---: | --- | --- | --- |')
      t.topOutliers.forEach((o, i) =>
        L.push(
          `| ${i + 1} | [${o.title.replace(/\|/g, '/')}](${o.url}) | ${String(o.channel).replace(/\|/g, '/')} | ${x(o.outlier)} | ${o.wins.join(', ') || '–'} | ${o.loses.join(', ') || '–'} | ${o.other.join(', ') || '–'} |`
        )
      )
    }
    L.push('')
  }
  if (m.hooks) {
    L.push(`## Hooks: each channel's best video against its worst (${m.hooks.pairs} pairs)`, '')
    L.push(
      '| Opening | Winners | Losers | Pairs: only the winner / only the loser | Sign test p | Verdict |'
    )
    L.push('| --- | ---: | ---: | ---: | ---: | --- |')
    for (const f of m.hooks.features)
      L.push(
        `| ${f.label}: ${f.describe} | ${pct(f.shareTop)} | ${pct(f.shareBottom)} | ${f.topOnly} / ${f.bottomOnly} | ${f.signP} | ${f.verdict} |`
      )
    L.push(
      '',
      `With ${m.hooks.pairs} pairs, p under 0.05 needs about 6 pairs to 0; anything else is a tendency.`,
      ''
    )
  }
  if (m.own?.titles || m.own?.hooks) {
    L.push('## Your channel against the niche', '')
    const fmt = Object.keys(m.titles)[0]
    const t = m.titles[fmt]
    L.push('| Feature | Niche (all) | Niche (top quarter) | Your long videos | Your Shorts |')
    L.push('| --- | ---: | ---: | ---: | ---: |')
    for (const f of t.features.filter((f) => f.verdict !== 'thin'))
      L.push(
        `| title: ${f.label} | ${pct(f.prevalenceAll)} | ${pct(f.prevalenceTop)} | ${pct(m.own?.titles?.long?.[f.label])} | ${pct(m.own?.titles?.short?.[f.label])} |`
      )
    if (m.hooks)
      for (const f of m.hooks.features.filter((f) => f.verdict !== 'mixed'))
        L.push(
          `| hook: ${f.label} | ${pct(f.shareTop)} winners | | ${pct(m.own?.hooks?.long?.[f.label])} | ${pct(m.own?.hooks?.short?.[f.label])} |`
        )
    L.push('')
  }
  L.push('## Caveats', '', ...m.caveats.map((c) => `- ${c}`), '')
  L.push(
    'Built by `title-model.mjs analyze`; the readings (what each finding means for this video) go in the brief.',
    ''
  )
  return L.join('\n')
}

/** A title's shape for the click-bait level (script playbook › Titles), and the checks the level adds. */
export function withShape(r, level = 3) {
  const shape = {
    number: hasNumber(r.title),
    curiosity: hasCuriosity(r.title),
    label: isDefinitional(r.title),
    hype: isHype(r.title)
  }
  const checks = [...r.checks]
  if (shape.label && level >= 2)
    checks.push('topic label: lead with what the viewer gets or avoids, in their words')
  if (shape.hype && level <= 1) checks.push(`hype: louder than click-bait level ${level}`)
  return { ...r, shape, checks }
}

/**
 * The three titles to offer: the best signal among the ones the video's click-bait level allows, and at
 * level 3 at least one with a number and one with a curiosity gap (when a candidate has them). The model's
 * signal orders titles that already fit the level; it never stands in for it.
 */
export function pickOffer(ranked, level = 3, n = 3) {
  const fits = ranked.filter((r) => {
    if (r.shape?.label && level >= 2) return false
    if (r.shape?.hype && level <= 1) return false
    if (level >= 4) return r.shape?.number || r.shape?.curiosity
    return true
  })
  const pick = []
  const add = (r) => r && !pick.includes(r) && pick.length < n && pick.push(r)
  add(fits[0])
  if (level === 3) {
    if (!pick.some((r) => r.shape?.number)) add(fits.find((r) => r.shape?.number))
    if (!pick.some((r) => r.shape?.curiosity)) add(fits.find((r) => r.shape?.curiosity))
  }
  for (const r of fits) add(r)
  return pick
}

/** How a model's plan differs from this video's viewer: the level, the viewer, the keyword. */
export function planDiffers(mine, theirs, style = {}) {
  const out = []
  const norm = (v) =>
    String(v || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
  const myLevel = mine?.level ?? style.level
  if (myLevel != null && theirs?.level != null && Number(theirs.level) !== Number(myLevel))
    out.push(`viewer level ${theirs.level}, not ${myLevel}`)
  if (mine?.icp && theirs?.icp && norm(mine.icp) !== norm(theirs.icp))
    out.push(`another viewer ("${theirs.icp}")`)
  if (mine?.keyword && theirs?.keyword && norm(mine.keyword) !== norm(theirs.keyword))
    out.push(`another keyword ("${theirs.keyword}")`)
  return out
}

function titlesMd(out, tm, m) {
  const L = []
  L.push(`# Title candidates, ranked against the ${out.format} model`, '')
  if (out.note) L.push(`_${out.note}_`, '')
  L.push(
    `Model: "${m.plan.topic}" (${m.createdAt.slice(0, 10)}), ${tm.n} titles from ${tm.channels} channels. Signal = the product of the within-channel lifts of the features a title carries: a direction, not a forecast.`,
    ''
  )
  if (out.viewerWarning)
    L.push(
      `**Warning:** ${out.viewerWarning}. Its signal says little about this video's viewer: build a model for this viewer, or lean on the level's rules and the viewer test.`,
      ''
    )
  const level = out.clickbait ?? 3
  L.push(
    `## To offer (click-bait level ${level}, ${CLICKBAIT_LEVELS[level] || '?'})`,
    '',
    "The signal orders titles that already fit the level and pass the viewer test (script playbook › Titles); it never replaces them. Offer these, best first, after checking each against the brief's viewer and promise:",
    ''
  )
  if (out.offer?.length) out.offer.forEach((t, i) => L.push(`${i + 1}. ${t}`))
  else L.push('_None fits the level: write candidates in its shapes (script playbook › Titles)._')
  for (const w of out.levelWarnings || []) L.push('', `- ${w}`)
  L.push('', '## All candidates', '')
  const shapeOfRow = (r) =>
    [r.shape?.number && 'number', r.shape?.curiosity && 'gap', r.shape?.label && 'label']
      .filter(Boolean)
      .join(', ') || '–'
  L.push('| # | Title | Chars | Signal | Shape | + | − | Checks |')
  L.push('| ---: | --- | ---: | ---: | --- | --- | --- | --- |')
  out.ranked.forEach((r, i) =>
    L.push(
      `| ${i + 1} | ${r.title.replace(/\|/g, '/')} | ${r.chars} | ${r.signal}× | ${shapeOfRow(r)} | ${[...r.plus, ...r.combos.map((c) => `**${c}**`)].join(', ') || '–'} | ${r.minus.join(', ') || '–'} | ${r.checks.join('; ') || '–'} |`
    )
  )
  const wins = tm.features.filter((f) => f.verdict === 'wins' && f.kind === 'jev')
  const unused = wins.filter((f) => !out.ranked.some((r) => r.plus.includes(f.label)))
  if (unused.length)
    L.push(
      '',
      `Not tried by any candidate: ${unused.map((f) => `${f.label} (${x(f.withinLift)})`).join(', ')}. Add one only if the video makes it true.`
    )
  L.push('')
  return L.join('\n')
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) await main(process.argv.slice(2))
