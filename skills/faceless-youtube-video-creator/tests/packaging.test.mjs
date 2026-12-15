// scripts/packaging.mjs: titles that only name the topic, titles with a number or a curiosity gap, and TikTok
// captions (length, first line, emojis); and youtube-meta.mjs printing those warnings.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import * as P from '../scripts/packaging.mjs'
import { run, tmpProject } from './helpers.mjs'

describe('packaging.mjs: titles', () => {
  test('topic labels are definitional, payoff titles are not', () => {
    for (const t of [
      'Prompt caching: what it is',
      'What is RAG?',
      'Context windows explained',
      'Qué es el prompt caching',
      'Prompt caching: qué es',
      'Introducción a los agentes de IA',
      'Introduction to embeddings'
    ])
      assert.ok(P.isDefinitional(t), t)
    for (const t of [
      'El consejo que te hará ahorrar dinero con tus prompts',
      'Cut your API bill in half with one setting',
      'What is the one prompt that never fails? I tested 40'
    ])
      assert.ok(!P.isDefinitional(t), t)
  })

  test('numbers and curiosity gaps, in English and Spanish', () => {
    assert.ok(P.hasNumber('3 prompts that save an hour a day'))
    assert.ok(P.hasNumber('Corta tu factura a la mitad'))
    assert.ok(!P.hasNumber('Prompt caching: what it is'))
    assert.ok(P.hasCuriosity('El consejo que te hará ahorrar dinero con tus prompts'))
    assert.ok(P.hasCuriosity('The one setting that makes ChatGPT stop guessing'))
    assert.ok(P.hasCuriosity('Lo que nadie te cuenta del contexto'))
    assert.ok(P.hasCuriosity('El truco para tener la web de tu idea SIN programar'))
    assert.ok(P.hasCuriosity('The trick to getting your site on Google'))
    assert.ok(!P.hasCuriosity('Prompt caching: what it is'))
  })

  test('titleWarnings at level 3 (the default): a label, and no option with a number or a curiosity gap', () => {
    const w = P.titleWarnings('Prompt caching: what it is', ['Prompt caching explained'])
    assert.equal(w.length, 2)
    assert.match(w[0], /only name the topic/)
    assert.match(w[1], /no title has a number or a curiosity gap/)
    assert.deepEqual(
      P.titleWarnings('The one setting that halves your prompt bill', [
        'Prompt caching: pay 90% less for your prompts'
      ]),
      []
    )
  })
})

describe('packaging.mjs: titles at each click-bait level', () => {
  const informational = 'What is prompt caching?'
  const clickbait = 'The tip that will make you save money with your prompts!'

  test('0–1 (informational, descriptive): a topic label is fine, hype is not', () => {
    for (const level of [0, 1]) {
      assert.deepEqual(P.titleWarnings(informational, ['Prompt caching explained'], level), [])
      const w = P.titleWarnings(clickbait, [], level)
      assert.equal(w.length, 1, `level ${level}`)
      assert.match(w[0], /sells harder than click-bait level \d/)
    }
    assert.match(P.titleWarnings('Prompt caching is amazing!', [], 0)[0], /harder than/)
  })

  test('2 (benefit-led): no topic labels, but no number or gap is required', () => {
    assert.match(
      P.titleWarnings(informational, [], 2)[0],
      /only names the topic, below click-bait level 2/
    )
    assert.deepEqual(P.titleWarnings('Prompt caching lowers your API bill', [], 2), [])
  })

  test('3 (curious, the default level) asks one option with a number or a gap', () => {
    assert.match(
      P.titleWarnings('Prompt caching lowers your API bill', [], 3)[0],
      /no title has a number/
    )
    assert.deepEqual(
      P.titleWarnings('Prompt caching lowers your API bill', ['3 ways to cache a prompt'], 3),
      []
    )
    assert.deepEqual(
      P.titleWarnings('Prompt caching lowers your API bill'),
      P.titleWarnings('Prompt caching lowers your API bill', [], 3)
    )
  })

  test('4–5 (bold, clickbait) want the chosen title itself to carry a number or a gap', () => {
    for (const level of [4, 5]) {
      const w = P.titleWarnings(
        'Prompt caching lowers your API bill',
        ['3 ways to cache a prompt'],
        level
      )
      assert.equal(w.length, 1, `level ${level}`)
      assert.match(w[0], /neither a number nor a curiosity gap/)
      assert.deepEqual(P.titleWarnings(clickbait, [], level), [])
      assert.deepEqual(P.titleWarnings('Stop paying TWICE for the same prompt', [], level), [])
      assert.match(P.titleWarnings(informational, [], level)[0], /only names the topic/)
    }
  })

  test('hype is spotted in English and Spanish', () => {
    assert.ok(P.isHype(clickbait))
    assert.ok(P.isHype('Nobody tells you this about tokens'))
    assert.ok(P.isHype('El truco que nadie te cuenta'))
    assert.ok(!P.isHype(informational))
    assert.ok(!P.isHype('Prompt caching: pay less for repeated prompts'))
  })
})

describe('packaging.mjs: TikTok captions', () => {
  const good =
    'Your LLM API bill keeps paying for the same prompt. 💸\n\nPrompt caching reuses the part of your prompt that never changes (system prompt, docs, examples), so those input tokens cost up to 90% less.\n\nSave this for your next API project 📌 Are you caching yet? 👇\n\n#ai #llm #promptcaching #aitools'
  test('a caption like the niche top posts passes', () => {
    assert.deepEqual(P.tiktokWarnings(good, 'en'), [])
  })
  test('too short, too long, no emoji', () => {
    const short = P.tiktokWarnings('Prompt caching saves money.\n\n#ai #llm #prompts', 'en')
    assert.ok(short.some((w) => /characters; the niche's top posts run/.test(w)))
    assert.ok(short.some((w) => /no emoji: add 1–3/.test(w)))
    assert.ok(P.tiktokWarnings(good + ' ' + 'x'.repeat(400), 'en').some((w) => /past ~600/.test(w)))
  })
  test('Spanish wants 2–4 emojis', () => {
    const one = good.replace(' 📌', '').replace(' 👇', '')
    assert.ok(
      P.tiktokWarnings(one, 'es').some((w) => /Spanish captions in the niche use 2–4/.test(w))
    )
    assert.deepEqual(P.tiktokWarnings(one, 'en'), [])
  })
  test('emoji spam', () => {
    const spam = good.replace('💸', '💸🔥🚀🤯💡✅⚡')
    assert.ok(P.tiktokWarnings(spam, 'en').some((w) => /emojis: keep them to line 1/.test(w)))
  })
  test('emojis are counted, not their bytes', () => {
    assert.equal(P.emojiCount('a 📌 b 👇 c'), 2)
    assert.equal(P.emojiCount('plain text'), 0)
  })
})

describe('youtube-meta.mjs prints the packaging warnings', () => {
  test('a definitional title on the long video', (t) => {
    const dir = tmpProject(
      {
        'faceless-youtube.config.json': { credit: false },
        'video/youtube.json': {
          title: 'Prompt caching: what it is',
          titleOptions: ['Prompt caching explained'],
          description: 'd',
          containsSyntheticMedia: false,
          pinnedComment: 'Which of the three prompts will you cache first?'
        }
      },
      t
    )
    const r = run('youtube-meta.mjs', ['video'], { cwd: dir })
    assert.match(r.stderr, /only name the topic/)
    assert.match(r.stderr, /no title has a number or a curiosity gap/)
  })
})

describe('youtube-meta.mjs reads the click-bait level', () => {
  const files = (style, config = {}) => ({
    'faceless-youtube.config.json': { credit: false, ...config },
    'video/style.json': style,
    'video/youtube.json': {
      title: 'What is prompt caching?',
      description: 'd',
      containsSyntheticMedia: false,
      pinnedComment: 'Which of the three prompts will you cache first?'
    }
  })
  test("from the video's style.json: an informational title is fine at 0, a label at 3", (t) => {
    const at0 = run('youtube-meta.mjs', ['video'], { cwd: tmpProject(files({ clickbait: 0 }), t) })
    assert.match(at0.stdout, /click-bait {2}0/)
    assert.doesNotMatch(at0.stderr, /only names the topic/)
    const at3 = run('youtube-meta.mjs', ['video'], { cwd: tmpProject(files({ clickbait: 3 }), t) })
    assert.match(at3.stderr, /only names the topic/)
  })
  test("else the config's video.clickbait, else 3", (t) => {
    const cfg = run('youtube-meta.mjs', ['video'], {
      cwd: tmpProject(files({}, { video: { clickbait: 1 } }), t)
    })
    assert.match(cfg.stdout, /click-bait {2}1/)
    const none = run('youtube-meta.mjs', ['video'], { cwd: tmpProject(files({}), t) })
    assert.match(none.stdout, /click-bait {2}3/)
  })
})
