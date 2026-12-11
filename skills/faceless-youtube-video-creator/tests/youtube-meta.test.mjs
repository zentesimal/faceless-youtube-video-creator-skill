// scripts/youtube-meta.mjs: the credit line. The first-run setup asks once whether each long video's description
// ends with a one-line credit to the skill (`credit` in the config); the checker warns when it's on but missing.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { run, tmpProject } from './helpers.mjs'

const CREDIT =
  'Made with the free Faceless YouTube Video Creator by Zentesimal: https://github.com/zentesimal/faceless-youtube-video-creator-skill'

/** youtube-meta.mjs on a long video whose description is `description`, in a project with `config`. */
function meta(t, config, description, style = {}) {
  const dir = tmpProject(
    {
      'faceless-youtube.config.json': config,
      'video/style.json': style,
      'video/youtube.json': {
        title: 'How LLMs read a prompt',
        description,
        tags: ['llm'],
        language: 'en',
        containsSyntheticMedia: true
      }
    },
    t
  )
  return run('youtube-meta.mjs', ['video'], { cwd: dir })
}
const CREDIT_WARNING = /the credit is on .* but the description has no credit line/

describe('youtube-meta.mjs: the credit line', () => {
  test('credit on (the default) and no line: a warning, not a failure', (t) => {
    const r = meta(t, {}, 'What is inside.')
    assert.match(r.stderr, CREDIT_WARNING)
    assert.doesNotMatch(r.stderr, /PROBLEM: .*credit/)
  })

  test('credit on and the line there: no warning', (t) => {
    const r = meta(t, { credit: true }, `What is inside.\n\n${CREDIT}`)
    assert.doesNotMatch(r.stderr, CREDIT_WARNING)
  })

  test('the Spanish line counts too: the link is what matters', (t) => {
    const es =
      'Hecho con Faceless YouTube Video Creator, gratis y de código abierto, de Zentesimal: https://github.com/zentesimal/faceless-youtube-video-creator-skill'
    const r = meta(t, { credit: true }, `Qué hay dentro.\n\n${es}`)
    assert.doesNotMatch(r.stderr, CREDIT_WARNING)
  })

  test('"credit": false (the user said no at setup): never mentioned', (t) => {
    const r = meta(t, { credit: false }, 'What is inside.')
    assert.doesNotMatch(r.stderr, CREDIT_WARNING)
  })

  test("a Short's description doesn't carry it", (t) => {
    const r = meta(t, { credit: true }, 'One line. #Shorts', { format: 'short' })
    assert.doesNotMatch(r.stderr, CREDIT_WARNING)
  })
})

describe('youtube-meta.mjs: the title mode', () => {
  const WARN = /titles: model, but there is no analysis\/titles\.md/
  test('titles: model without a ranked battery: a warning', (t) => {
    const r = meta(t, { credit: false }, 'What is inside.', { titles: 'model' })
    assert.match(r.stderr, WARN)
  })
  test('the default mode never asks for one', (t) => {
    const r = meta(t, { credit: false }, 'What is inside.', { titles: 'default' })
    assert.doesNotMatch(r.stderr, WARN)
  })
})
