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

// 0.21.0: the playlist a long video goes in (style.json's `playlist`, youtube.json's `playlist`)
describe('youtube-meta.mjs: the playlist', () => {
  const ID = 'PLnews1234567890'
  const URL = `https://www.youtube.com/playlist?list=${ID}`
  const PLAYLIST = { id: ID, title: 'Weekly AI news', url: URL }
  function check(
    t,
    { playlist, description = `What is inside.\n\nMore episodes: ${URL}`, style = {} }
  ) {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': { credit: false },
        'video/style.json': style,
        'video/youtube.json': {
          title: 'AI news of the week',
          description,
          language: 'en',
          containsSyntheticMedia: true,
          ...(playlist !== undefined && { playlist })
        }
      },
      t
    )
    return run('youtube-meta.mjs', ['video'], { cwd: dir })
  }

  test('a valid playlist the description links: printed, no warning', (t) => {
    const r = check(t, { playlist: PLAYLIST, style: { playlist: { key: 'news', id: ID } } })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /playlist\s+Weekly AI news · PLnews1234567890/)
    assert.doesNotMatch(r.stderr, /playlist/)
  })

  test('a bad id, or a url for another playlist, fails', (t) => {
    const bad = check(t, { playlist: { ...PLAYLIST, id: 'news' } })
    assert.equal(bad.code, 2)
    assert.match(bad.stderr, /PROBLEM: playlist\.id "news" isn't a YouTube playlist ID/)
    const url = check(t, {
      playlist: { ...PLAYLIST, url: 'https://www.youtube.com/playlist?list=PLother1234567' }
    })
    assert.equal(url.code, 2)
    assert.match(url.stderr, /PROBLEM: playlist\.url isn't playlist\.id's/)
  })

  test("warns when the description doesn't link it", (t) => {
    const r = check(t, { playlist: PLAYLIST, description: 'What is inside.' })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stderr, /the description doesn't link the playlist: add a "more episodes" line/)
  })

  test('warns when style.json has a playlist that youtube.json lacks, or another one', (t) => {
    const style = { playlist: { key: 'news', id: ID, title: 'Weekly AI news' } }
    const missing = check(t, { style })
    assert.match(
      missing.stderr,
      /style\.json puts the video in the playlist "Weekly AI news" \(PLnews1234567890\), but youtube\.json has no playlist/
    )
    assert.match(missing.stdout, /playlist\s+—/)
    const other = check(t, { style: { playlist: 'PLother1234567' }, playlist: PLAYLIST })
    assert.match(other.stderr, /playlist PLnews1234567890 isn't style\.json's \(PLother1234567\)/)
  })

  test('a Short goes in no playlist', (t) => {
    const r = check(t, {
      playlist: PLAYLIST,
      style: { format: 'short' },
      description: 'One line. #Shorts'
    })
    assert.match(r.stderr, /a Short goes in no playlist: take `playlist` out of youtube\.json/)
    const none = check(t, {
      style: { format: 'short', playlist: { id: ID } },
      description: 'One line. #Shorts'
    })
    assert.doesNotMatch(none.stderr, /playlist/)
  })
})
