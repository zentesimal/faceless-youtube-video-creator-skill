// scripts/script-stats.mjs: the script checker, run as the CLI on a small script in a temp project.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { read, run, tmpProject } from './helpers.mjs'

// the settings the checker wants answered before a script (SKILL.md §1a–1b); expressive 0 skips the tone checks
const STYLE = {
  level: 2,
  language: 'en',
  minutes: 10,
  preset: 'clean',
  pace: 2,
  voice: 'af_heart',
  illustrations: false,
  expressive: 0
}

// `## [TAG] title` and its lines
const section = (head, ...lines) => [`## ${head}`, ...lines, ''].join('\n')
const SECTIONS = {
  hook: section(
    '[HOOK]',
    'Most people ask the model the wrong way, and it costs them half the answer.'
  ),
  intro: section('[INTRO]', '> CHANNEL', 'Today we fix that with two small habits.'),
  idea1: section(
    '[IDEA 1] Say what you want',
    '> BEAT',
    'Tell the model the result you need before you tell it anything else.',
    '> DEMO (5s): typing a prompt'
  ),
  mid: section('[MID HOOK]', '> SUBSCRIBE', 'The second habit is the one nobody uses.'),
  idea2: section(
    '[IDEA 2] Show an example',
    '> BEAT',
    'Paste one good example and the answer copies its shape.',
    '> DEMO (5s): pasting an example'
  ),
  summary: section('[SUMMARY]', 'Say the result first, then show one example.'),
  outro: section('[OUTRO]', '> CHANNEL', '> SUBSCRIBE', 'See you in the next one.')
}
const script = (over = {}) =>
  Object.values({ ...SECTIONS, ...over })
    .filter(Boolean)
    .join('\n')

/** A project with videos/a/script.md (+ style.json and an optional config), checked with a 0–10 min window. */
function check(t, { body = script(), style = STYLE, config = {} } = {}) {
  const dir = tmpProject(
    {
      'faceless-youtube.config.json': config,
      'videos/a/style.json': style,
      'videos/a/script.md': body
    },
    t
  )
  const r = run('script-stats.mjs', ['videos/a/script.md', '--min', '0', '--max', '10'], {
    cwd: dir
  })
  return { ...r, dir }
}
const warnings = (stderr) => stderr.split('\n').filter((l) => l.startsWith('warning: '))

describe('script-stats.mjs', () => {
  test('a well-formed script passes and gets its teleprompter and chapters', (t) => {
    const r = check(t)
    assert.equal(r.code, 0, r.stderr)
    assert.doesNotMatch(r.stderr, /PROBLEM/)
    assert.match(r.stdout, /IDEA 1 · Say what you want/)
    assert.match(r.stdout, /total ≈ \d+:\d\d/)
    const tele = read(r.dir, 'videos/a/teleprompter.txt')
    assert.match(tele, /Tell the model the result you need/)
    assert.doesNotMatch(tele, /> (BEAT|DEMO|CHANNEL)/, 'cues are not spoken')
    assert.ok(existsSync(join(r.dir, 'videos/a/chapters.txt')))
  })

  test('a missing section is a PROBLEM (exit 2)', (t) => {
    const r = check(t, { body: script({ summary: '' }) })
    assert.equal(r.code, 2)
    assert.match(r.stderr, /PROBLEM: .*SUMMARY/)
  })

  test('no script file: usage, exit 1', (t) => {
    const r = run('script-stats.mjs', [], { cwd: tmpProject({}, t) })
    assert.equal(r.code, 1)
    assert.match(r.stderr, /usage: script-stats.mjs/)
  })

  describe('hook openings and summary form (config `script`)', () => {
    test('an unknown hook opening warns', (t) => {
      const r = check(t, { config: { script: { hooks: ['result', 'nope'] } } })
      assert.equal(r.code, 0, 'warnings never fail the check')
      assert.ok(
        warnings(r.stderr).includes(
          'warning: script.hooks: unknown opening "nope" (use result, failure, claim, expert, old-way)'
        ),
        r.stderr
      )
    })

    test('an unknown summary form warns', (t) => {
      const r = check(t, { config: { script: { summary: 'poem' } } })
      assert.ok(
        warnings(r.stderr).includes(
          'warning: script.summary: unknown form "poem" (use checklist, questions, auto)'
        ),
        r.stderr
      )
    })

    test('"questions" wants 2–3 questions in the summary', (t) => {
      const config = { script: { summary: 'questions' } }
      const one = check(t, {
        config,
        body: script({ summary: section('[SUMMARY]', 'Which result do you want first?') })
      })
      assert.ok(
        warnings(one.stderr).some((w) =>
          /\[SUMMARY\] has 1 question, but the config's script.summary is "questions"/.test(w)
        ),
        one.stderr
      )
      const two = check(t, {
        config,
        body: script({
          summary: section(
            '[SUMMARY]',
            'Which result do you want first?',
            'Which example could you paste?'
          )
        })
      })
      assert.ok(!/\[SUMMARY\] has/.test(two.stderr), two.stderr)
    })

    test("the video's style.json overrides the config's form", (t) => {
      const r = check(t, {
        config: { script: { summary: 'questions' } },
        style: { ...STYLE, script: { summary: 'checklist' } }
      })
      assert.ok(!/\[SUMMARY\] has/.test(r.stderr), r.stderr)
    })
  })
})

describe('script-stats.mjs: the comment ask (style.json commentAsk)', () => {
  const on = { ...STYLE, commentAsk: 'on' }
  const asked = (...lines) =>
    script({
      idea1: section(
        '[IDEA 1] Say what you want',
        'Tell the model the result you need before you tell it anything else.',
        ...lines
      )
    })
  const askWarnings = (r) =>
    warnings(r.stderr).filter((w) => /comment ask|COMMENT|commentAsk/i.test(w))

  test('off: a script without one gets no warning', (t) => {
    const r = check(t)
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(askWarnings(r), [])
  })

  test('on: a missing ask warns, never fails', (t) => {
    const r = check(t, { style: on })
    assert.equal(r.code, 0, r.stderr)
    assert.ok(
      askWarnings(r).some((w) => /commentAsk is on but the script has no/.test(w)),
      r.stderr
    )
  })

  test('on: one specific question at the end of an idea passes', (t) => {
    const r = check(t, {
      style: on,
      body: asked('> COMMENT', 'Which result would you ask for first in your own prompts?')
    })
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(askWarnings(r), [])
    assert.doesNotMatch(read(r.dir, 'videos/a/teleprompter.txt'), /COMMENT/)
  })

  test('a generic ask, a statement, a second ask and an ask next to subscribe all warn', (t) => {
    const r = check(t, {
      style: on,
      body: script({
        idea1: section(
          '[IDEA 1] Say what you want',
          'Tell the model the result you need before you tell it anything else.',
          '> COMMENT',
          'What do you think?'
        ),
        mid: section(
          '[MID HOOK]',
          '> SUBSCRIBE',
          'The second habit is the one nobody uses.',
          '> COMMENT',
          'Tell me your favourite prompt.'
        )
      })
    })
    const w = askWarnings(r).join('\n')
    assert.match(w, /a generic comment ask gets no answers/)
    assert.match(w, /asks no question/)
    assert.match(w, /2 comment asks/)
    assert.match(w, /same section as the subscribe ask/)
  })

  test('in the hook it warns', (t) => {
    const r = check(t, {
      style: on,
      body: script({
        hook: section('[HOOK]', '> COMMENT', 'Most people ask the model the wrong way: do you?')
      })
    })
    assert.ok(
      askWarnings(r).some((w) => /comment ask in \[HOOK\]/.test(w)),
      r.stderr
    )
  })

  test('a Short: the ask goes at the end of the PAYOFF, short, and on screen', (t) => {
    const slide = (text, extra = {}) =>
      `> SLIDE ${JSON.stringify({ layout: 'statement', text, ...extra })}`
    const short = (askLines) =>
      [
        '## [HOOK]',
        slide('Wrong way'),
        'Most people ask the model the wrong way.',
        '',
        '## [PAYOFF]',
        slide('Result first'),
        'Tell it the result you need before anything else, and the answer gets shorter.',
        ...askLines,
        '',
        '## [LOOP]',
        slide('Again'),
        'Which is why most people ask the model the wrong way.',
        ''
      ].join('\n')
    const style = { ...on, format: 'short', pace: 4 }
    const good = check(t, {
      style,
      body: short([
        slide('Your turn', { over: { type: 'card', icon: '💬', text: 'Which result first?' } }),
        '> COMMENT',
        'Which result would you ask for first?'
      ])
    })
    assert.deepEqual(askWarnings(good), [], good.stderr)
    const bad = check(t, {
      style,
      body: short([
        '> COMMENT',
        'Which of all the results in your own work would you ask the model for first today?'
      ])
    })
    const w = askWarnings(bad).join('\n')
    assert.match(w, /≤ 10 in a Short/)
    assert.match(w, /an `over` card/)
  })
})
