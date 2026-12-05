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
