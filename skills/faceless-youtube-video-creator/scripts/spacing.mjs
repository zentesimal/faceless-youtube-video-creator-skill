// The spacing rule for scheduling (references/zernio.md › Spacing): per network, a minimum gap between two posts
// and a cap on posts per day, counted with everything already scheduled or published on that network, so two
// videos' Shorts don't land on TikTok in the same hour. Pure functions, shared by zernio.mjs and the tests.
//
// The rule, from weakest to strongest: DEFAULT_SPACING, the config's `publish.spacing`, the video's style.json
// `spacing`, then `--spacing youtube=20h/1,tiktok=8h/2` for one run. `false` at any level (or --no-spacing) turns
// it off. YouTube counts long videos and Shorts together: they share one channel and one subscription feed.

export const SPACING_PLATFORMS = ['youtube', 'tiktok', 'instagram']
export const DEFAULT_SPACING = {
  youtube: { minGap: '20h', maxPerDay: 1 },
  tiktok: { minGap: '8h', maxPerDay: 2 },
  instagram: { minGap: '20h', maxPerDay: 1 }
}

/** "20h", "90m", "1d", "1d12h", "0" → milliseconds; null when it isn't a duration. */
export function parseDuration(s) {
  if (typeof s === 'number' && s >= 0) return s * 3600000
  const t = String(s ?? '').trim()
  if (t === '0') return 0
  const m = t.match(/^(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m)?$/)
  if (!t || !m || !(m[1] || m[2] || m[3])) return null
  return ((Number(m[1] || 0) * 24 + Number(m[2] || 0)) * 60 + Number(m[3] || 0)) * 60000
}

/** "youtube=20h/1,tiktok=6h" → {youtube: {minGap: '20h', maxPerDay: 1}, tiktok: {minGap: '6h'}}. */
export function parseSpacingFlag(s) {
  const out = {}
  for (const part of String(s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)) {
    const m = part.match(/^([a-z]+)=([^/]*)(?:\/(\d+))?$/)
    if (!m)
      throw new Error(`--spacing is platform=<gap>[/<per day>], e.g. tiktok=8h/2, got "${part}"`)
    out[m[1]] = { ...(m[2] ? { minGap: m[2] } : {}), ...(m[3] ? { maxPerDay: Number(m[3]) } : {}) }
  }
  return out
}

/**
 * The rule in force, or null when spacing is off: {platform: {minGap (label), minGapMs, maxPerDay}}.
 * `layers` go weakest first (the config's publish.spacing, style.json's spacing, the --spacing flag); each is an
 * object of per-platform overrides, false to turn spacing off, or undefined to leave it.
 */
export function resolveSpacing(...layers) {
  const rule = structuredClone(DEFAULT_SPACING)
  for (const layer of layers) {
    if (layer === undefined || layer === null || layer === true) continue
    if (layer === false) return null
    if (typeof layer !== 'object') throw new Error('spacing is an object of platforms, or false')
    for (const [pf, v] of Object.entries(layer)) {
      if (!SPACING_PLATFORMS.includes(pf))
        throw new Error(`spacing: unknown platform "${pf}" (${SPACING_PLATFORMS.join(', ')})`)
      if (v === false) {
        rule[pf] = { minGap: '0', maxPerDay: 0 }
        continue
      }
      rule[pf] = { ...rule[pf], ...v }
    }
  }
  for (const [pf, r] of Object.entries(rule)) {
    const ms = parseDuration(r.minGap)
    if (ms === null)
      throw new Error(`spacing.${pf}.minGap is a duration like 20h or 90m, got "${r.minGap}"`)
    if (!Number.isInteger(r.maxPerDay) || r.maxPerDay < 0)
      throw new Error(
        `spacing.${pf}.maxPerDay is a whole number (0 = no cap), got "${r.maxPerDay}"`
      )
    r.minGapMs = ms
  }
  return rule
}

/** One line per platform: "YouTube ≥ 20h apart, ≤ 1 a day · TikTok …". */
export function describeSpacing(rule) {
  if (!rule) return 'off'
  const NAME = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' }
  return SPACING_PLATFORMS.map((pf) => {
    const r = rule[pf]
    const parts = [
      r.minGapMs ? `≥ ${r.minGap} apart` : null,
      r.maxPerDay ? `≤ ${r.maxPerDay} a day` : null
    ]
    return `${NAME[pf]} ${parts.filter(Boolean).join(', ') || 'no limit'}`
  }).join(' · ')
}

// ---------- wall-clock time in a timezone ----------
export function partsIn(ms, tz) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  })
  const o = Object.fromEntries(f.formatToParts(new Date(ms)).map((p) => [p.type, p.value]))
  return { date: `${o.year}-${o.month}-${o.day}`, time: `${o.hour}:${o.minute}` }
}
export function utcMs(date, time, tz) {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const want = Date.UTC(y, mo - 1, d, h, mi)
  let ms = want
  for (let i = 0; i < 3; i++) {
    const p = partsIn(ms, tz)
    const [py, pmo, pd] = p.date.split('-').map(Number)
    const [ph, pmi] = p.time.split(':').map(Number)
    ms += want - Date.UTC(py, pmo - 1, pd, ph, pmi)
  }
  return ms
}
export const addDays = (date, n) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
export const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
const hours = (ms) => {
  const h = ms / 3600000
  return h >= 1 ? `${Math.round(h * 10) / 10} h` : `${Math.round(ms / 60000)} min`
}

/**
 * Posts from Zernio's list (GET /posts) → busy slots [{platform, ms, label, postId}], keeping posts that are
 * scheduled, going out or out already, minus `exclude` (this video's own post ids, so a re-plan doesn't clash
 * with itself). A time without Z or an offset is wall-clock time in the post's timezone.
 */
export function busyFromPosts(posts, { exclude = [], fallbackTz = 'UTC' } = {}) {
  const LIVE = new Set([
    'scheduled',
    'publishing',
    'published',
    'partial',
    'pending',
    'processing',
    'uploading'
  ])
  const out = []
  for (const p of posts || []) {
    if (!p || exclude.includes(p._id)) continue
    if (p.status && !LIVE.has(p.status)) continue
    const label = String(p.title || p.content || p._id || 'another post')
      .split('\n')[0]
      .slice(0, 50)
    for (const t of p.platforms || []) {
      if (!SPACING_PLATFORMS.includes(t.platform)) continue
      if (t.status && /fail|cancel/.test(t.status)) continue
      const when = t.publishedAt || t.scheduledFor || p.scheduledFor
      const ms = toMs(when, p.timezone || fallbackTz)
      if (ms !== null) out.push({ platform: t.platform, ms, label, postId: p._id })
    }
  }
  return out
}
function toMs(s, tz) {
  if (!s) return null
  const str = String(s)
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(str)) {
    const ms = Date.parse(str)
    return Number.isNaN(ms) ? null : ms
  }
  const m = str.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/)
  return m ? utcMs(m[1], m[2], tz) : null
}

/** What the rule finds wrong with a post at `ms` on `platforms`: [{platform, kind: 'gap'|'day', other, why}]. */
export function clashes({ ms, platforms, busy, rule, tz }) {
  if (!rule) return []
  const day = partsIn(ms, tz).date
  const out = []
  for (const pf of platforms) {
    const r = rule[pf]
    if (!r) continue
    const mine = busy.filter((b) => b.platform === pf)
    const near = r.minGapMs ? mine.find((b) => Math.abs(b.ms - ms) < r.minGapMs) : null
    if (near) {
      const at = partsIn(near.ms, tz)
      out.push({
        platform: pf,
        kind: 'gap',
        other: near,
        why: `"${near.label}" is ${hours(Math.abs(near.ms - ms))} away on ${at.date} at ${at.time} (minimum ${r.minGap})`
      })
      continue
    }
    if (r.maxPerDay) {
      const same = mine.filter((b) => partsIn(b.ms, tz).date === day)
      if (same.length >= r.maxPerDay)
        out.push({
          platform: pf,
          kind: 'day',
          other: same[0],
          why: `${day} already has ${same.length} post${same.length === 1 ? '' : 's'} (at most ${r.maxPerDay} a day)`
        })
    }
  }
  return out
}

/**
 * The first time from date/time on that clears the rule on every platform of the post, moving a day at a time
 * at the same clock time (viewers get used to a time). Returns {date, time, moved: [clash…] of the first try}.
 */
export function place({ date, time, platforms, busy, rule, tz, maxDays = 60 }) {
  let d = date
  let first = null
  for (let i = 0; i <= maxDays; i++) {
    const found = clashes({ ms: utcMs(d, time, tz), platforms, busy, rule, tz })
    if (!found.length) return { date: d, time, moved: first || [], days: i }
    first ||= found
    d = addDays(d, 1)
  }
  throw new Error(
    `no free day in the next ${maxDays} days for ${platforms.join(' + ')} under the spacing rule`
  )
}
