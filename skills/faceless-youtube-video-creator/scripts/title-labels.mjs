// The labels the title model tags with (references/title-model-playbook.md): yes/no properties of a YouTube title
// or of a video's first ~30 seconds, each judged on its own by JEV (TypeSafe.ai, one `noul` question per label;
// a tag counts at P(yes) ≥ 0.7), plus a title's shape (capitals, length, emoji…), read by regex.
// Definitions are in English with English and Spanish examples, whatever the niche's language. A definition
// changed here changes what the label means: re-tag only that label (`title-model.mjs tag --only <label>`)
// and read a sample before trusting it (the playbook's false-finding story).
// No dependencies.

export const THRESHOLD = 0.7

export const SETS = {
  title: {
    task: 'The state is the title of a YouTube video. Decide whether one property of the title applies. Judge only the title text, in whatever language it is written.',
    labels: {
      number:
        'The title contains a specific count or quantity (e.g. "7 AI tools", "100 videos", "in 5 days", "7 IAs", "+40 segundos"). A year such as 2026 or a model version such as 2.5 does not count.',
      time_box:
        'The title promises a duration or speed for the viewer (e.g. "in 20 minutes", "in minutes", "en 20 minutos", "en 7 días").',
      first_person:
        'The title speaks about the creator\'s own action or experience in first person (e.g. "I tried", "I found", "how I make", "Probé", "Encontré", "Así creo").',
      news: 'The title frames something as just released, just changed or finally available (e.g. "just launched", "new AI", "finally", "is here", "acaba de", "nueva IA", "Por fin", "ya está").',
      superlative:
        'The title claims something is the best, the only, the definitive or the most (e.g. "the best", "the only", "ultimate", "la mejor", "el único", "definitiva").',
      versus:
        'The title compares named options against each other or offers an alternative to a named product (e.g. "vs", "compared", "the alternative to X", "comparativa", "la alternativa a Grok").',
      beginner:
        'The title addresses beginners or starting from zero (e.g. "for beginners", "from scratch", "no experience", "para principiantes", "desde cero", "sin saber").',
      free: 'The title promises free, unlimited or no-subscription use (e.g. "FREE", "unlimited", "no subscription", "GRATIS", "ilimitado", "sin límites", "sin suscripción", "no pagues").',
      money:
        'The title promises earning money or monetizing (e.g. "make money", "monetize", "$1,000 a month", "monetiza", "ganar dinero", "€ al mes").',
      curiosity_gap:
        'The title deliberately withholds a key piece of information that the viewer must click to learn (e.g. "this AI", "the trick", "the one setting", "esta IA", "el truco", "así lo hacen", an unnamed tool or result).',
      hype: 'The title uses intense, exaggerated or shock words or emojis (e.g. "INSANE", "mind-blowing", "BRUTAL", "LOCURA", "increíble", 🤯 🔥 😱 🚨).',
      tutorial:
        'The title promises a how-to, step-by-step tutorial or complete guide (e.g. "how to", "step by step", "tutorial", "full guide", "cómo", "paso a paso", "guía completa").',
      tool_named:
        'The title names a specific product, tool, model, brand or company (e.g. ChatGPT, Claude, Notion, Veo, CapCut, Excel, Google).',
      viral:
        'The title promises viral results, big reach or audience numbers (e.g. "viral", "millions of views", "virales", "20.000 visitas").',
      concrete_result:
        'The title names a specific output the viewer will be able to make or get (e.g. "long videos", "a landing page in one prompt", "Shorts animados", "vídeos de +40 segundos").',
      warning:
        'The title warns about a mistake, a loss or something to stop doing (e.g. "stop", "don\'t", "mistakes", "deja de", "no pagues más", "errores", "adiós a").'
    }
  },
  hook: {
    task: 'The state is the opening (about the first 30 seconds) of a YouTube video, taken from its transcript or script (punctuation not guaranteed), in whatever language it is spoken. Decide whether one property of this opening applies. Judge only what is said in the state.',
    labels: {
      topic_first_sentence:
        'The topic of the video (what the viewer will learn or get) is clear from the first sentence, without a greeting or preamble before it.',
      greeting_first:
        'The opening starts with a greeting or channel introduction (e.g. "Hi everyone", "welcome back to my channel", "Hola a todos", "bienvenidos a mi canal") before getting to the topic.',
      agenda:
        'The opening announces what the video will teach with a phrase like "today I\'m going to show you…", "in this video you\'ll learn…", "hoy te voy a enseñar…", "en este vídeo te muestro…", "vamos a ver cómo…".',
      open_loop:
        'The opening explicitly holds something back for later in the video, e.g. "stay until the end", "at the end I\'ll show you…", "quédate hasta el final", "al final te enseño…". A plain announcement of what the video teaches ("today I\'ll show you how to…") does NOT count.',
      news_first:
        'The very first sentence reports something that just happened: a company or tool just launched, updated, changed or broke something (e.g. "OpenAI just released…", "Google lo ha vuelto a hacer", "Meta acaba de lanzar…").',
      problem_first:
        'The opening starts from a pain, mistake, limitation or frustration the viewer has (e.g. paying too much, a limit every user hits, work that looks fake).',
      result_first:
        'The first one or two sentences point the viewer at a finished example made with the method, as proof (e.g. "this whole video was made with AI", "todo lo que ves en pantalla lo hice con…"). Describing what a tool can do, or announcing news, does NOT count.',
      bold_claim:
        'The opening makes a strong, surprising or contrarian statement (e.g. "this changes everything", "nobody is talking about this", "the best tool I have ever tried").',
      question: 'The opening asks the viewer a direct question.',
      story:
        'The opening tells a personal anecdote or puts the viewer in a specific moment in time.',
      experiment:
        'The opening frames the video as a test, challenge or experiment the creator did.',
      authority:
        "The opening cites the creator's credentials, experience or track record to build trust.",
      social_proof:
        'The opening cites numbers of views, users, followers or money earned as proof.',
      free_promise: 'The opening promises free, unlimited or no-cost use.',
      time_box:
        'The opening promises the explanation takes a specific short time (e.g. "in 10 minutes", "en menos de 5 minutos").',
      you_and_pain:
        'Within the first two sentences the opening talks to the viewer directly ("you", "your", "if you", "tú", "te", "si quieres") and ties the topic to something they want or struggle with.',
      stated_contrast:
        'The opening states an explicit contrast: before vs after, old way vs new way, paid vs free, expected vs actual, others vs you.',
      plain_language:
        'The opening is easy to follow on a single listen: plain words, one clear reading, no unexplained jargon or acronyms.',
      early_cta:
        'The opening asks the viewer to subscribe, like, comment, or join a course, community or link.',
      sponsor: 'The opening mentions a sponsor, a paid partnership or an affiliate tool.'
    }
  }
}

// Labels kept out of the findings: list_count over-fired in the first scan, and plain_language is unreliable on
// auto-generated transcripts without punctuation. They are still tagged when asked for (`--only`).
export const UNRELIABLE = { title: [], hook: ['plain_language'] }

// ---------- a title's shape (regex, free) ----------
const EMOJI = /\p{Extended_Pictographic}/u
const UPPER = /[A-ZÁÉÍÓÚÜÑ]/g
/** Words in capitals: 3+ capital letters and no lower-case letter ("GRATIS", "NUEVA", not "AI" or "Veo"). */
export const capsWords = (title) =>
  String(title)
    .split(/\s+/)
    .filter(
      (w) => (w.match(UPPER) || []).length >= 3 && !/[a-záéíóúüñ]/.test(w) && /\p{L}/u.test(w)
    )

export const SHAPE = {
  caps_ge2: { describe: '2+ words in capitals', test: (t) => capsWords(t).length >= 2 },
  caps_0: { describe: 'no word in capitals', test: (t) => capsWords(t).length === 0 },
  words_le8: { describe: '8 words or fewer', test: (t) => words(t) <= 8 },
  words_ge13: { describe: '13 words or more', test: (t) => words(t) >= 13 },
  emoji: { describe: 'an emoji', test: (t) => EMOJI.test(t) },
  brackets: { describe: 'brackets or parentheses', test: (t) => /[()[\]]/.test(t) },
  pipe: { describe: 'a | separator', test: (t) => t.includes('|') },
  question_mark: { describe: 'a question mark', test: (t) => t.includes('?') },
  exclamation: { describe: 'an exclamation mark', test: (t) => t.includes('!') },
  starts_how: {
    describe: 'starts with "how" / "cómo"',
    test: (t) => /^\W*(how|c[óo]mo)\b/i.test(t)
  }
}
const words = (t) => String(t).split(/\s+/).filter(Boolean).length
/** {feature: boolean} for every shape feature. */
export const shapeOf = (title) =>
  Object.fromEntries(Object.entries(SHAPE).map(([k, f]) => [k, f.test(String(title))]))

// a few words for the labels whose definition doesn't shorten well
const SHORT = {
  title: {
    versus: 'compares named options, or offers an alternative to one',
    curiosity_gap: 'withholds a key piece the viewer must click to learn'
  },
  hook: {
    topic_first_sentence: 'names the topic in the first sentence, no greeting first',
    agenda: 'announces what the video will teach ("today I\'ll show you…")',
    open_loop: 'holds something back for later ("stay until the end")',
    news_first: 'the first sentence is news (just launched, just changed)',
    result_first: 'shows a finished example first, as proof',
    you_and_pain: 'talks to "you" and a want or pain within two sentences',
    stated_contrast: 'states a contrast: before/after, old/new, paid/free',
    plain_language: 'easy to follow on one listen'
  }
}

/** What a label means in a few words, for tables: the shape's description, or the definition's first clause. */
export function describe(set, label) {
  if (set === 'title' && SHAPE[label]) return SHAPE[label].describe
  if (SHORT[set]?.[label]) return SHORT[set][label]
  const d = SETS[set]?.labels[label]
  if (!d) return label
  const s = d
    .replace(/\s*\(e\.g\..*$/s, '') // examples and everything after them
    .replace(/\s*\([^)]*\)/g, '') // asides
    .split(/(?<=\.)\s/)[0] // the first sentence
    .replace(/[.:]\s*$/, '')
    .replace(/^The (title|opening) /, '')
    .replace(/^The very first sentence /, 'first sentence ')
  return s.length > 80 ? s.slice(0, 78).replace(/\s+\S*$/, '') + '…' : s
}

// ---------- a title's language (en / es), for tool results that mix languages ----------
const ES =
  /(^|[^\p{L}])(el|la|los|las|de|del|con|para|c[óo]mo|que|en|un|una|y|tu|tus|sin|gratis|crear|v[íi]deos?|as[íi]|esta|este|mejor|nuevas?|nuevos?|es|por|qu[ée])(?=[^\p{L}]|$)|[áéíóúñ¿¡]/giu
const EN =
  /\b(the|with|how|to|for|your|and|free|create|videos?|best|new|this|i|my|you|in|of|without|is|what|why)\b/gi
/** 'en', 'es' or null (can't tell), from common words. */
export function guessLang(title) {
  const es = (String(title).match(ES) || []).length
  const en = (String(title).match(EN) || []).length
  return es > en ? 'es' : en > es ? 'en' : null
}
