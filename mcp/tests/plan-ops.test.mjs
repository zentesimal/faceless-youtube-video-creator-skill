import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { EngineError, createEngine, findSkill } from '../lib/engine.mjs'
import { createOps } from '../lib/ops/index.mjs'

const SKILL = findSkill()
const ENV = { PATH: process.env.PATH, HOME: process.env.HOME }

const PAGE = `# Why bread goes stale

${Array.from({ length: 12 }, (_, i) => `Starch in the crumb sets a little more every hour, and by day ${i + 1} the texture has changed.`).join('\n\n')}
`

const SHEET = [
  'id,format,category,status,topic,title,target,excerpt,main_keyword,us_monthly_volume,real_proof,notes',
  'yt-001,long,Science,to do,Stale bread,Why Bread Goes Stale,Why does bread go stale?,Water moves,why bread goes stale,1200,yes: a texture test,',
  'yt-002,long,Myths,idea,Fridge,The Fridge Myth,Should bread go in the fridge?,No,bread in fridge,800,,'
].join('\n')

function setup(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'plan-ops-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'faceless-youtube.config.json'), '{}')
  mkdirSync(join(dir, 'videos', 'v'), { recursive: true })
  const engine = createEngine({ skillDir: SKILL, env: ENV })
  t.after(() => engine.close())
  return { dir, ops: createOps({ engine, project: dir }) }
}

const fails = (code) => (e) => e instanceof EngineError && e.code === code

describe('ops: topics', () => {
  test('the rows of a status, and one row by id', async (t) => {
    const { dir, ops } = setup(t)
    writeFileSync(join(dir, 'youtube-topics.csv'), SHEET)
    const todo = await ops.topics({ status: 'to do' })
    assert.equal(todo.example, false)
    assert.deepEqual(
      todo.rows.map((r) => r.id),
      ['yt-001']
    )
    assert.deepEqual(
      (await ops.topics({ status: 'idea' })).rows.map((r) => r.id),
      ['yt-002']
    )
    assert.equal((await ops.topicRow('yt-002')).title, 'The Fridge Myth')
    assert.equal(await ops.topicRow('yt-404'), null)
    await assert.rejects(ops.topics({ status: 'soon' }), fails('bad-args'))
    await assert.rejects(ops.topicRow('../x'), fails('bad-args'))
  })

  test('without a sheet, the examples come back marked as examples', async (t) => {
    const { ops } = setup(t)
    assert.equal((await ops.topics()).example, true)
  })
})

describe('ops: readSource', () => {
  test('reads a project file into the video, or into a folder for research', async (t) => {
    const { dir, ops } = setup(t)
    writeFileSync(join(dir, 'page.md'), PAGE)
    const map = await ops.readSource({ video: 'videos/v', ref: 'page.md' })
    assert.equal(map.title, 'Why bread goes stale')
    assert.ok(existsSync(join(dir, 'videos/v/source/source.md')))
    await ops.readSource({ video: 'videos/v', ref: 'page.md', to: 'research/sources/2' })
    assert.ok(existsSync(join(dir, 'videos/v/research/sources/2/map.json')))
  })

  test('paths out of the project, a bad folder and an unreadable file are refused', async (t) => {
    const { dir, ops } = setup(t)
    writeFileSync(join(dir, 'short.md'), 'Too short.')
    await assert.rejects(ops.readSource({ video: 'videos/v', ref: '../x.md' }), fails('bad-path'))
    await assert.rejects(
      ops.readSource({ video: 'videos/v', ref: 'short.md', to: '../out' }),
      fails('bad-path')
    )
    await assert.rejects(
      ops.readSource({ video: 'videos/v', ref: 'short.md' }),
      fails('unreadable')
    )
    await assert.rejects(
      ops.readSource({ video: 'videos/v', ref: 'short.md', kind: 'book' }),
      fails('bad-args')
    )
  })
})

describe('ops: setOutline', () => {
  test('writes the outline from fields and gives it back with its gaps', async (t) => {
    const { dir, ops } = setup(t)
    const out = await ops.setOutline({
      video: 'videos/v',
      fields: {
        promise: 'bread goes stale from water moving',
        hook: {
          opening: 'result',
          first: 'Your fridge makes bread stale.',
          contrast: 'fridge → counter'
        },
        ideas: [
          { title: 'Starch sets', claim: 'it hardens', proof: 'a test', catch: 'crust differs' },
          {
            title: 'The fridge trap',
            claim: 'cold speeds it up',
            proof: 'two loaves',
            catch: 'freezing'
          }
        ],
        midHook: { after: 1, tease: 'the fix' },
        summary: 'checklist'
      }
    })
    assert.deepEqual(out.gaps, [])
    assert.equal(out.ideas.length, 2)
    assert.match(readFileSync(join(dir, 'videos/v/brief.md'), 'utf8'), /^## Outline/)
    await assert.rejects(
      ops.setOutline({ video: 'videos/v', fields: { title: 'x' } }),
      fails('bad-value')
    )
    await assert.rejects(ops.setOutline({ video: 'videos/v', fields: [] }), fails('bad-args'))
  })
})

describe('ops: competition', () => {
  test('phrases are checked before anything runs; no key is a no-key error', async (t) => {
    const { ops } = setup(t)
    await assert.rejects(ops.competition({ video: 'videos/v', phrases: [] }), fails('bad-args'))
    await assert.rejects(
      ops.competition({ video: 'videos/v', phrases: ['a', 'b', 'c', 'd', 'e', 'f'] }),
      fails('bad-args')
    )
    await assert.rejects(
      ops.competition({ video: 'videos/v', phrases: ['x'.repeat(121)] }),
      fails('bad-args')
    )
    await assert.rejects(
      ops.competition({ video: 'videos/v', phrases: ['bread'], big: 10 }),
      fails('bad-args')
    )
    await assert.rejects(
      ops.competition({ video: 'videos/v', phrases: ['bread'] }),
      fails('no-key')
    )
    await assert.rejects(ops.competition({ video: '../x', phrases: ['bread'] }), fails('bad-path'))
  })

  test('brief says when there is nothing to write', async (t) => {
    const { ops } = setup(t)
    const r = await ops.competitionBrief({ video: 'videos/v' })
    assert.equal(r.ok, false)
    assert.match(r.message, /competition\.json/)
  })
})

describe('ops: title model', () => {
  const PLAN = {
    icp: 'home cooks who bake, level 2',
    keyword: 'why bread goes stale',
    queries: ['why bread goes stale', 'keep bread soft', 'bread storage', 'stale bread fix'],
    niche: 'bread|loaf'
  }

  test('the plan is set field by field, with its problems and cost', async (t) => {
    const { dir, ops } = setup(t)
    writeFileSync(join(dir, 'videos/v/style.json'), JSON.stringify({ topic: 'Stale bread' }))
    let state = await ops.titleModel({ video: 'videos/v' })
    assert.equal(state.plan, null)
    assert.equal(state.status.next, 'plan')
    await assert.rejects(
      ops.setTitlePlan({ video: 'videos/v', fields: { keyword: 'x' } }),
      fails('bad-value')
    )
    await assert.rejects(
      ops.setTitlePlan({ video: 'videos/v', fields: { colour: 'red' } }),
      fails('bad-value')
    )
    await assert.rejects(ops.setTitlePlan({ video: 'videos/v', fields: [] }), fails('bad-args'))
    const set = await ops.setTitlePlan({ video: 'videos/v', fields: PLAN })
    assert.deepEqual(set.problems, [])
    assert.equal(set.plan.keyword, PLAN.keyword)
    assert.ok(set.cost.units > 0)
    state = await ops.titleModel({ video: 'videos/v' })
    assert.equal(state.plan.plan.icp, PLAN.icp)
    assert.equal(state.status.next, 'data')
    assert.equal(state.model, null)
  })

  test('steps and samples are checked; a step without its key says so', async (t) => {
    const { dir, ops } = setup(t)
    writeFileSync(join(dir, 'videos/v/style.json'), JSON.stringify({ topic: 'Stale bread' }))
    await ops.setTitlePlan({ video: 'videos/v', fields: PLAN })
    await assert.rejects(ops.titleModelStep({ video: 'videos/v', step: 'rank' }), fails('bad-args'))
    await assert.rejects(ops.titleModelStep({ video: 'videos/v', step: 'fetch' }), fails('no-key'))
    await assert.rejects(
      ops.titleModelStep({ video: 'videos/v', step: 'analyze' }),
      fails('needs-first')
    )
    await assert.rejects(ops.titleSample({ video: 'videos/v', set: 'thumbs' }), fails('bad-args'))
    await assert.rejects(ops.titleSample({ video: 'videos/v', n: 0 }), fails('bad-args'))
    assert.equal(await ops.titleSummary({ video: 'videos/v' }), null)
  })

  test('reuse offers a sibling with the same plan and copies it', async (t) => {
    const { dir, ops } = setup(t)
    for (const v of ['v', 'w']) {
      mkdirSync(join(dir, 'videos', v), { recursive: true })
      writeFileSync(join(dir, 'videos', v, 'style.json'), JSON.stringify({ topic: 'Stale bread' }))
      await ops.setTitlePlan({ video: `videos/${v}`, fields: PLAN })
    }
    mkdirSync(join(dir, 'videos/w/analysis'), { recursive: true })
    writeFileSync(
      join(dir, 'videos/w/analysis/model.json'),
      JSON.stringify({ createdAt: new Date().toISOString(), plan: PLAN, titles: {} })
    )
    const offer = await ops.reuseTitleModel({ video: 'videos/v' })
    assert.equal(offer.fit, 'w')
    assert.equal(offer.found[0].fits, true)
    await assert.rejects(
      ops.reuseTitleModel({ video: 'videos/v', from: 'videos/v' }),
      fails('bad-args')
    )
    const copied = await ops.reuseTitleModel({ video: 'videos/v', from: 'videos/w' })
    assert.equal(copied.copied, true)
    assert.ok(existsSync(join(dir, 'videos/v/analysis/model.json')))
  })
})
