// scripts/hook.mjs: the hook check (delay, confusion, irrelevance, disinterest): the signals, the brief's
// `## Hook check`, the CLI, and how script-stats.mjs and outline.mjs use them.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  hookCheckWarnings,
  hookSentences,
  hookSignals,
  parseHookCheck,
  sameSentence,
  sentences,
  slideWords
} from '../scripts/hook.mjs'
import { outlineGaps, parseOutline } from '../scripts/outline.mjs'
import { run, tmpProject } from './helpers.mjs'

const checksOf = (said, opts = {}) => hookSignals({ sentences: said, ...opts }).map((s) => s.check)

describe('hook.mjs: sentences', () => {
  test('splits on . ! ? and …, keeps Spanish marks, drops karaoke marks', () => {
    assert.deepEqual(sentences('Picture this. It **forgot** your first message! Why?'), [
      'Picture this.',
      'It forgot your first message!',
      'Why?'
    ])
    assert.deepEqual(sentences('¿Quién lo hizo? El cable… eres tú.'), [
      '¿Quién lo hizo?',
      'El cable…',
      'eres tú.'
    ])
    assert.deepEqual(hookSentences(['One. Two.', 'Three. Four.']), ['One.', 'Two.', 'Three.'])
  })
})

describe('hook.mjs: signals', () => {
  test('delay: a warm-up opening, in English and Spanish', () => {
    assert.deepEqual(checksOf(['Picture this.', 'It is Sunday night.']), ['delay'])
    assert.deepEqual(checksOf(["Here's the strange part.", 'Nobody recorded it.']), ['delay'])
    assert.deepEqual(checksOf(['Imagina esto.', 'Tu IA no ve tu agenda.'], { language: 'es' }), [
      'delay'
    ])
    assert.deepEqual(
      checksOf(['Today we fix your prompts.']),
      [],
      '"today" usually names the topic'
    )
    assert.deepEqual(checksOf(['Imagine your AI could read your calendar.']), [])
  })

  test('delay: a first sentence over 15 words, long videos only', () => {
    const long = [
      'When you paste a very long email thread into the chat the model quietly drops the first message you wrote.'
    ]
    assert.deepEqual(checksOf(long), ['delay'])
    assert.deepEqual(checksOf(long, { short: true }), [], "a Short's first line has its own check")
  })

  test('delay: a first picture with no words', () => {
    const said = ['Your AI forgets your first message.']
    assert.deepEqual(checksOf(said, { firstSlide: { layout: 'scene', bg: 'desk' } }), ['delay'])
    assert.deepEqual(
      checksOf(said, { firstSlide: { layout: 'scene', bg: 'desk', text: 'It forgot.' } }),
      []
    )
    assert.deepEqual(checksOf(said, { firstSlide: { layout: 'chat', messages: [] } }), [])
  })

  test('irrelevance: "I" or "we" and no "you" in the first two sentences', () => {
    assert.deepEqual(checksOf(['I asked for five sources.', 'Two did not exist.']), ['irrelevance'])
    assert.deepEqual(checksOf(['I asked for five sources.', 'Yours could be made up too.']), [])
    assert.deepEqual(checksOf(['Ask AI for sources and some will not exist.']), [], 'imperative')
    assert.deepEqual(
      checksOf(['He probado cinco fuentes.', 'Dos no existían.'], { language: 'es' }),
      ['irrelevance']
    )
    assert.deepEqual(checksOf(['Le preguntas a tu IA.', 'Y no lo sabe.'], { language: 'es' }), [])
  })

  test('confusion: a passive with its agent', () => {
    assert.deepEqual(checksOf(['Your first message was dropped by the model.']), ['confusion'])
    assert.deepEqual(checksOf(['The model dropped your first message.']), [])
  })

  test("slideWords reads a slide's text fields", () => {
    assert.equal(
      slideWords({ layout: 'statement', text: 'Two\\nlines', sub: 'more' }),
      'Two lines more'
    )
    assert.equal(slideWords({ layout: 'points', points: ['a', { text: 'b' }] }), 'a b')
    assert.equal(slideWords({ layout: 'scene', cast: ['ghost:wave'] }), '')
  })
})

describe('hook.mjs: the brief', () => {
  const BLOCK = (first, verdicts = {}) =>
    [
      '## Hook check',
      '',
      `- **First sentence:** "${first}"`,
      `- **Delay:** ${verdicts.delay ?? 'pass: the topic is in sentence 1'}`,
      `- **Confusion:** ${verdicts.confusion ?? 'pass: one reading'}`,
      `- **Irrelevance:** ${verdicts.irrelevance ?? 'pass: you'}`,
      `- **Disinterest:** ${verdicts.disinterest ?? 'traded: the result is the pull'}`,
      ''
    ].join('\n')

  test('parses the verdicts and the first sentence', () => {
    const hc = parseHookCheck('# Brief\n\n' + BLOCK('Nobody recorded this video.') + '\n## Facts\n')
    assert.equal(hc.found, true)
    assert.equal(hc.first, 'Nobody recorded this video.')
    assert.deepEqual(hc.checks.delay, { verdict: 'pass', reason: 'the topic is in sentence 1' })
    assert.equal(hc.checks.disinterest.verdict, 'traded')
    assert.deepEqual(hookCheckWarnings(hc, 'Nobody recorded this video'), [])
  })

  test('warns when missing, failed, unknown or stale', () => {
    assert.match(hookCheckWarnings(parseHookCheck('# Brief'), 'x')[0], /no "## Hook check"/)
    const hc = parseHookCheck(
      BLOCK('Picture this.', { delay: 'fail: topic on line 4', confusion: 'maybe' })
    )
    const w = hookCheckWarnings(hc, 'Nobody recorded this video.')
    assert.ok(
      w.some((x) => /failed on delay \(topic on line 4\)/.test(x)),
      w.join('\n')
    )
    assert.ok(w.some((x) => /confusion verdict should start with pass, fail or traded/.test(x)))
    assert.ok(w.some((x) => /the check judged "Picture this."/.test(x)))
    const partial = parseHookCheck('## Hook check\n\n- **Delay:** ✓ fine\n')
    const pw = hookCheckWarnings(partial, 'x')
    assert.ok(pw.some((x) => /no \*\*Irrelevance:\*\* verdict/.test(x)))
    assert.ok(pw.some((x) => /no \*\*First sentence:\*\*/.test(x)))
  })

  test('sameSentence ignores case, punctuation and quotes', () => {
    assert.ok(sameSentence('"Nobody recorded this video."', 'nobody recorded this video'))
    assert.ok(!sameSentence('Nobody recorded this video.', 'Nobody recorded this one.'))
  })
})

describe('outline.mjs: the hook line', () => {
  const outline = (hook) =>
    parseOutline(
      [
        '## Outline',
        '',
        '- **Promise:** p',
        `- **Hook:** ${hook}`,
        '- **Ideas:**',
        '  1. A: claim · proof: x · catch: y',
        '  2. B: claim · proof: x · catch: y',
        '- **Mid hook:** after idea 1: tease',
        '- **Summary:** checklist',
        '- **Approved:** pending'
      ].join('\n')
    )

  test('reads the quoted first sentence and the contrast', () => {
    const o = outline(
      'failure: "Ask it how many r\'s are in "strawberry": it says two." · contrast: it writes contracts → it can\'t count'
    )
    assert.equal(o.hookFirst, 'Ask it how many r\'s are in "strawberry": it says two.')
    assert.equal(o.contrast, true)
    assert.deepEqual(outlineGaps(o), [])
  })

  test('a hook without its first sentence or contrast is a gap', () => {
    const gaps = outlineGaps(outline('result: the sheet fills itself'))
    assert.ok(
      gaps.some((g) => /no first sentence in quotes/.test(g)),
      gaps.join('\n')
    )
    assert.ok(
      gaps.some((g) => /no "contrast:"/.test(g)),
      gaps.join('\n')
    )
  })
})

describe('script-stats.mjs and hook.mjs show on a video folder', () => {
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
  const section = (head, ...lines) => [`## ${head}`, ...lines, ''].join('\n')
  const script = (hook) =>
    [
      section('[HOOK]', hook),
      section('[INTRO]', '> CHANNEL', 'Today we fix that with two small habits.'),
      section(
        '[IDEA 1] Say what you want',
        '> BEAT',
        'Tell the model the result you need first.',
        '> DEMO (5s): x'
      ),
      section('[MID HOOK]', '> SUBSCRIBE', 'The second habit is the one nobody uses.'),
      section('[IDEA 2] Show an example', '> BEAT', 'Paste one good example.', '> DEMO (5s): x'),
      section('[SUMMARY]', 'Say the result first, then show one example.'),
      section('[OUTRO]', '> CHANNEL', '> SUBSCRIBE', 'See you in the next one.')
    ].join('\n')
  const brief = (first, hookCheck) =>
    [
      '# Brief',
      '',
      '## Outline',
      '',
      '- **Promise:** two habits that get you the whole answer',
      `- **Hook:** claim: "${first}" · contrast: a longer prompt → two small habits`,
      '- **Ideas:**',
      '  1. Say what you want: claim · proof: a prompt · catch: vague goals',
      '  2. Show an example: claim · proof: an example · catch: one bad example',
      '- **Mid hook:** after idea 1: the habit nobody uses',
      '- **Summary:** checklist',
      '- **Approved:** 2026-12-09 (asked)',
      '',
      hookCheck ?? '',
      ''
    ].join('\n')
  const CHECKED = (first) =>
    [
      '## Hook check',
      '',
      `- **First sentence:** "${first}"`,
      '- **Delay:** pass: prompting, in sentence 1',
      '- **Confusion:** pass: one reading',
      '- **Irrelevance:** pass: your prompt, your answer',
      '- **Disinterest:** pass: stated contrast, a longer prompt against two habits'
    ].join('\n')
  const GOOD = 'Your longer prompts get you half the answer.'
  const project = (t, { hook = GOOD, briefText } = {}) =>
    tmpProject(
      {
        'faceless-youtube.config.json': {},
        'v/style.json': STYLE,
        'v/script.md': script(hook),
        ...(briefText !== undefined ? { 'v/brief.md': briefText } : {})
      },
      t
    )
  const stats = (dir) =>
    run('script-stats.mjs', ['v/script.md', '--min', '0', '--max', '10'], { cwd: dir })
  const hookWarnings = (stderr) =>
    stderr
      .split('\n')
      .filter((l) => /^warning: .*(hook check|Hook check|the hook (now )?opens)/.test(l))

  test('a checked hook that passes: no hook warnings', (t) => {
    const r = stats(project(t, { briefText: brief(GOOD, CHECKED(GOOD)) }))
    assert.equal(r.code, 0, r.stderr)
    assert.deepEqual(hookWarnings(r.stderr), [])
  })

  test('no brief: the signals only (no ask for a hook check)', (t) => {
    const r = stats(project(t, { hook: 'Picture this. I wrote a prompt.' }))
    assert.equal(r.code, 0, 'warnings never fail the check')
    const w = hookWarnings(r.stderr)
    assert.ok(
      w.some((x) => /hook check \(delay\): sentence 1 "Picture this\." is a warm-up/.test(x)),
      w.join('\n')
    )
    assert.ok(
      w.some((x) => /hook check \(irrelevance\)/.test(x)),
      w.join('\n')
    )
    assert.ok(!w.some((x) => /no "## Hook check"/.test(x)))
  })

  test('a brief without a hook check, and a hook that moved from the outline, warn', (t) => {
    const r = stats(project(t, { hook: 'Prompts fail for two reasons.', briefText: brief(GOOD) }))
    const w = hookWarnings(r.stderr)
    assert.ok(
      w.some((x) => /brief\.md has no "## Hook check"/.test(x)),
      r.stderr
    )
    assert.ok(
      w.some((x) => /the approved outline with "Your longer prompts/.test(x)),
      r.stderr
    )
  })

  test('a failed check and a stale first sentence warn', (t) => {
    const failed = CHECKED('Old opening.').replace('pass: one reading', 'fail: two readings')
    const r = stats(project(t, { briefText: brief(GOOD, failed) }))
    const w = hookWarnings(r.stderr)
    assert.ok(
      w.some((x) => /failed on confusion \(two readings\)/.test(x)),
      r.stderr
    )
    assert.ok(
      w.some((x) => /the check judged "Old opening\."/.test(x)),
      r.stderr
    )
  })

  test('a Short gets the signals', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': {},
        's/style.json': { ...STYLE, minutes: 1, pace: 4, format: 'short' },
        's/script.md': [
          '## [HOOK]',
          '> SLIDE {"layout":"statement","text":"Five sources"}',
          'I asked AI for five sources.',
          '## [PAYOFF]',
          '> SLIDE {"layout":"statement","text":"Two"}',
          'Two did not exist.',
          '## [LOOP]',
          '> SLIDE {"layout":"statement","text":"Three"}',
          'Check them before you send.',
          ''
        ].join('\n')
      },
      t
    )
    const r = run('script-stats.mjs', ['s/script.md'], { cwd: dir })
    assert.match(r.stderr, /warning: hook check \(irrelevance\)/)
  })

  test('hook.mjs show prints the hook alone, the signals, the questions and the check', (t) => {
    const dir = project(t, {
      hook: 'Picture this. Your prompt is too long.',
      briefText: brief(GOOD)
    })
    const r = run('hook.mjs', ['show', 'v'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    assert.match(r.stdout, /1\. Picture this\.\n {2}2\. Your prompt is too long\./)
    assert.match(r.stdout, /the promise it keeps: two habits/)
    assert.match(r.stdout, /delay: sentence 1 "Picture this\." is a warm-up/)
    assert.match(r.stdout, /Disinterest +Is there a gap/)
    assert.match(r.stderr, /pending: brief\.md has no "## Hook check"/)
    const json = run('hook.mjs', ['show', 'v', '--json'], { cwd: dir }).json()
    assert.deepEqual(json.sentences, ['Picture this.', 'Your prompt is too long.'])
    assert.equal(json.signals[0].check, 'delay')
  })

  test('hook.mjs: usage and a folder without a script', (t) => {
    const dir = tmpProject({}, t)
    assert.equal(run('hook.mjs', [], { cwd: dir }).code, 1)
    assert.equal(run('hook.mjs', ['show', '.'], { cwd: dir }).code, 2)
  })
})
