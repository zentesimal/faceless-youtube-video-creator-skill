# Long-form script playbook (8–20 min)

How a script for the channel reads, and the exact file format that `scripts/script-stats.mjs` checks. Read [channel.md](channel.md) first: it holds the reminders and subscribe lines.

## Length budget

The video is read by an AI voice at **its own rate**, which the checker reads from `style.json` (`scripts/voices.mjs`): about **185 words a minute** for Kokoro at its default speed 0.92, about **170** for an OpenAI voice at its default 1.1, pauses capped, and the voice never stops between slides, so sections are joined by spoken bridges, not silence. The exception is a **beat** (≈ 0.6 s, 3× the normal pause) after the lines that must land: the renderer adds one after every section's last line, and `> BEAT` after a spoken line asks for one (the hook's promise, each idea's wow line, the mid hook's tease; one or two per idea). The end slide adds 20 s. A presenter on camera speaks about 150 (`--wpm 150`), and screen demos add time without words: give each one a duration in its cue (`> DEMO (40s): …`).

The length is chosen at the start (8–20 min, saved as `minutes` in `$W/style.json`); the checker reads it and fails a script more than a minute off it. Budget about 185 spoken words per minute for a Kokoro voice, about 8 % fewer for an OpenAI voice (≈ 170), and 150 for a presenter:

| Target length | Spoken words (voice at 185 wpm · presenter at 150, before demos) | Ideas |
| ------------- | ---------------------------------------------------------------- | ----- |
| 8–9 min       | ≈ 1,500–1,650 (voice) · 1,200–1,350 (presenter)                  | 2–3   |
| 10–11 min     | ≈ 1,850–2,000 (voice) · 1,500–1,650 (presenter)                  | 3     |
| 12–13 min     | ≈ 2,200–2,400 (voice) · 1,800–1,950 (presenter)                  | 3–4   |
| 14–16 min     | ≈ 2,600–2,950 (voice) · 2,100–2,400 (presenter)                  | 4     |
| 17–18 min     | ≈ 3,150–3,300 (voice) · 2,550–2,700 (presenter)                  | 4–5   |
| 19–20 min     | ≈ 3,500–3,700 (voice) · 2,850–3,000 (presenter)                  | 5     |

Default: **15 min, 4 ideas.** Scale the ideas, not the hook or the intro. At 8–9 min, two ideas can carry it: the mid hook then sits after the first. Without a target (`minutes` unset), the checker keeps the old 12–18 min window. The viewer level (below) recommends the length.

## Viewer level (0–5)

Asked first, before anything else (SKILL.md §1a), and saved as `level` in `$W/style.json`: how technical the person this video is for is. The examples below come from an AI channel; the same scale works for any subject (gardening, finance, cooking). It's about the **viewer**, not the topic: "how a context window works" can be a level-1 video (a desk that only fits so many pages) or a level-5 one (attention cost and KV caches). Pick one level and hold it for the whole video; a mixed audience is served by the lower level done well.

| Level | Viewer                                                                                    | Length (ideas)  | Words                                                                                                                       | Explaining                                                                                    | Proof on screen                                                | Pictures                                                                 |
| ----- | ----------------------------------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 0     | new to the subject: has never done it, or barely                                          | 8 min (2)       | everyday words only; at most 2 named terms in the whole video, each one introduced with a comparison                        | a comparison for every idea (a new intern, a librarian, a recipe); what it does, never how    | one before/after the viewer could do today, on a real artifact | a `scene` or picture for most slides; `flow` of 3 boxes at most; no code |
| 1     | has tried it a few times                                                                  | 8–10 min (2–3)  | plain words; ≤ 4 named terms, each defined in one sentence plus a comparison the first time                                 | a comparison for every mechanism; one idea per slide                                          | real prompts and answers, short                                | many scenes; small flows                                                 |
| 2     | does it regularly, as part of their week (the usual viewer of a practical how-to channel) | 10–12 min (3)   | the common terms (prompt, context window, model) named and defined once in a sentence                                       | a comparison for each new mechanism, then the real thing                                      | real prompts, before/after, the settings by name               | scenes for the moments, flows for processes                              |
| 3     | enthusiast: knows the tools and the options, compares approaches                          | 15 min (4)      | product and AI terms used freely after a one-line definition the first time                                                 | the mechanism in plain words, comparisons only where they save time                           | real prompts, configs, side-by-side outputs, numbers           | flows and docs more than scenes                                          |
| 4     | practitioner: does it for work, builds on it, knows the jargon                            | 15–18 min (4)   | the technical vocabulary (tokens, temperature, system prompt, API, JSON) without defining the basics; define advanced terms | how it works and the trade-offs, with numbers (limits, costs, latency)                        | code, API calls, configs, measurements, failure cases          | flows of 5–7 boxes, docs, tables; scenes only for the hook and the catch |
| 5     | expert or professional in the field                                                       | 18–20 min (4–5) | precise terms, nothing basic defined; name the mechanisms, papers and models                                                | the mechanism itself, the trade-offs, the edge cases, what the evidence does and doesn't show | benchmarks, papers (with sources), code, measurements          | diagrams of the mechanism; at most one comparison in the whole video     |

How it shapes each part:

- **Hook**: at 0–2, an everyday moment the viewer has lived ("you paste a long email thread and it forgets the first message"); at 4–5, a surprising fact or a failure case with a number ("the same prompt costs 3× more after one setting change").
- **Comparisons**: at 0–2 every mechanism gets one, from ordinary life, said before the real term; reuse the same comparison through the video instead of piling up new ones. At 4–5 they're the exception.
- **Terms**: at 0–2, say a term only if the viewer will meet it again (in the app, in an article), introduce it once ("this memory limit has a name: the context window") and keep using the same word. Never stack two new terms in one sentence. At 4–5, don't define what the viewer already knows; that reads as talking down.
- **Depth**: lower levels go wider and shallower (fewer ideas, each with one clear win); higher levels go deeper on fewer claims (the why, the limits, the numbers). Never pad a low-level video to reach a long length: if the topic needs 15 minutes, it's probably a level-3 video.
- **Research**: at 3–5, every number and claim gets a source (§2b recommended); at 0–2, still check facts, but put the numbers on screen sparingly (one per idea at most).
- **Packaging**: titles and thumbnail words at the same level: the outcome in plain words at 0–2 ("Why ChatGPT forgets what you said after 20 messages"), the precise term with its number at 4–5 ("Context windows: why 200k tokens isn't 200k"). How hard the title sells is the click-bait level (Titles, below), a setting of its own.

### Audience: developer (solo / indie)

An audience is **who** the viewer is; the level is **how deep** the AI part goes. `"audience": "developer"` in `style.json` (saved with a level, 4 by default; 3 for a developer new to AI, 5 for one who already trains or evaluates models) is for someone who writes code for a living or ships side projects alone: fluent in their stack, short on time, maybe new to how LLMs work. On top of the level's row:

- **Hook**: a moment from their week: the AI-written function that passed review and broke prod, the API bill after a weekend launch, the agent that looped for an hour. A number they'd feel (cost, latency, lines, hours).
- **Comparisons**: from programming, not from everyday life: the context window as a fixed-size buffer, the system prompt as config, a token as a variable-length encoding, embeddings as a hash that keeps meaning, temperature as a random seed's spread. One per mechanism, reused through the video.
- **Words**: software words (API, JSON, endpoint, SDK, regex, webhook, env var, repo, deploy, latency) are never defined; it talks down. AI terms still follow the level (defined once at 3, assumed at 4–5).
- **Proof on screen**: real code, terminal output, a diff, a config, a request and its response, a bill or a timing (`doc` slides, `chat` for prompts), at least once per idea. Name the tools (an SDK, an editor's AI assistant, a CLI) only when the video uses them, and never invent output.
- **Ideas**: things they can paste into their project today: the pattern, the guard, the setting, the eval, with its cost and the case where it fails. Solo means no team to catch mistakes: favour checks they can automate.
- **Packaging**: the stack or the tool in the title and thumbnail words ("LLM API: cut your bill in half", `identity` angle: "FOR SOLO DEVS"); the description links the code if there is a repo or gist.

`script-stats.mjs` with `"audience": "developer"`: the software words above don't count toward the level's term ceiling (they do count toward the level 4–5 floor), and a video with no `doc` slide warns.

`script-stats.mjs` reads `level` from `style.json` (or `--level`): it counts the technical terms the script says out loud and warns when a level 0–2 script uses more than the table allows (listing them, so each gets its definition and comparison), when a level 4–5 script uses almost none (probably too basic), and when `minutes` is far from the level's range. Its built-in term list is about AI; for another field, list the field's own jargon in `style.json` (`"terms": ["mulch", "pH", "NPK"]`) and it counts those too.

## Structure

The order is fixed. Times are for a 15-minute video; scale the ideas, not the hook or the intro. [`video-ideas.example.csv`](video-ideas.example.csv) has 12 videos outlined in this structure (one row each, a column per section), at different levels and lengths.

| Section      | Heading in `script.md`        | Length        | Job                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------ | ----------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hook**     | `## [HOOK]`                   | 20–35 s       | Earn the next 30 seconds. The first sentence names the topic; the next one or two set up the contrast (The hook check, below). Open on the most surprising thing in the video, with one of the openings the config allows (`script.hooks`, below; by default a result, a failure or a claim). Show it. Match what the thumbnail and title promised in the first sentence. No "hi guys", no name, no subscribe. |
| **Intro**    | `## [INTRO]`                  | 40–75 s       | Who this is for and what they'll walk away with (name the ideas as a roadmap, without giving away the best one). **Channel reminder** here (one line). Why trust you: what you tested.                                                                                                                                                                                                                         |
| **Idea 1**   | `## [IDEA 1] <chapter title>` | 1½–4 min each | The strongest _easy_ idea first, so the viewer gets a win early.                                                                                                                                                                                                                                                                                                                                               |
| **Idea 2**   | `## [IDEA 2] <chapter title>` |               |                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Mid hook** | `## [MID HOOK]`               | 20–50 s       | Between 40% and 60% of the runtime. Recap in one line what they've got so far, **subscribe ask**, then open a loop: "the next one is the one most people get wrong". Retention dips here; this is the re-hook.                                                                                                                                                                                                 |
| **Idea 3…5** | `## [IDEA 3] <chapter title>` |               | Put the best idea in the second half (idea 3 or the last one): it's what the mid hook promised.                                                                                                                                                                                                                                                                                                                |
| **Summary**  | `## [SUMMARY]`                | 45–120 s      | In the config's form (`script.summary`, below): by default the ideas as a checklist, one line each, in order. Then the one thing to do today.                                                                                                                                                                                                                                                                  |
| **Outro**    | `## [OUTRO]`                  | 15–40 s       | **Channel reminder** + **subscribe ask** + point at the next video (end screen). Stop talking when you're done: the last 20 s carry the end screen.                                                                                                                                                                                                                                                            |

### Inside every idea

Each idea is a mini video with the same five beats. Give it a chapter title a viewer would click (≤ 40 chars, says the payoff, not "Part 2").

1. **Claim** (1–2 sentences): the idea, stated so it could be a tweet.
2. **Why it works**: the mechanism in plain words. One analogy, at most.
3. **Proof on screen**: a real artifact, prompt, before/after or number on a slide (`> SLIDE` with a `table`, `doc`, `fields`, `chat` or `image` layout; `> DEMO` in a presenter version). This is the part people remember. Every idea needs one.
4. **The catch**: when it doesn't work or a mistake people make. This is what makes the channel honest, and it's the "Limitations" pillar showing up in every video.
5. **Bridge**: one line that opens a loop into the next idea ("but this only works if the model can see the whole document, which brings me to…").

### Retention moves

- Pattern interrupt every 60–90 s: cut to screen, a B-roll, a zoom, an on-screen text, a question to camera. Mark them with cues.
- Open loops: tease something early that pays off later, and pay off every loop you open.
- Specific beats general: "I gave it a 40-page contract" beats "a long document".
- Say the number of ideas and where we are ("that's two of four").
- **Something usable before 0:30.** The hook or the intro hands over one real thing (a number, a rule, a result on screen) before the 30-second mark, and the best idea still comes later. Holding every payoff back for the end loses people: viewers who see early that the video delivers are the ones who stay to the end. In YouTube Studio this is the share still watching at 0:30 (one creator's rule of thumb: 70 % or more).
- **No coasting middle.** Most scripts polish the first 15 seconds and then coast. Viewers don't leave all at once; they leave one at a time, on a slow slope that's easy to miss. Every idea after the mid hook needs its own proof on screen, its own catch and a new loop into the next one. The second number to watch is the share still there at the 50 % mark (rule of thumb: 35 % or more, a little less past 30 minutes).

### Hook openings and summary form (config `script`)

How a video opens and closes is a channel choice, set once in `faceless-youtube.config.json` and overridable per video in `style.json` (`"script": {…}`, merged key by key). Use only the openings `script.hooks` lists; pick the one that fits the video's strongest true moment.

```json
"script": { "hooks": ["result", "failure", "claim"], "summary": "checklist" }
```

| `script.hooks` | The hook opens on…                                                                                                                               | Only when                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `result`       | the end result, shown first ("this sheet filled itself in 40 seconds")                                                                           | default                                                                                            |
| `failure`      | a failure the viewer recognises ("it counted two r's in strawberry")                                                                             | default                                                                                            |
| `claim`        | a bold, true claim the video proves                                                                                                              | default                                                                                            |
| `expert`       | what a named expert, team or lab does differently ("the people who build Claude don't make one agent per task")                                  | the source (a talk, a post, a paper) goes on screen and in `brief.md`; no unsourced "insiders say" |
| `old-way`      | the viewer's current habit, named as the old way, then what changed ("if you still keep a 500-word prompt, that's how we used it two years ago") | the video proves the new way on a real task, and says where the old way still wins                 |

| `script.summary` | The summary…                                                                                                                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checklist`      | lists the ideas, one line each, in order (default)                                                                                                                                                                   |
| `questions`      | boils the ideas down to 2–3 questions the viewer asks about their own task ("What's the goal in one sentence? What real material can I give it? Who checks the result?"); `script-stats.mjs` warns with fewer than 2 |
| `auto`           | either, picked per video: `questions` when the ideas add up to one decision the viewer will face again, `checklist` when they're separate tips                                                                       |

Both forms end on the one thing to do today. These moves come from trend scans (trends playbook): add an opening only when a scan shows it in 3+ viral videos from 2+ channels.

### The hook check

A hook has one job: let the viewer decide to stay. It needs two things: **topic clarity** (they know what the video is about) and **on-target curiosity** (they believe it's for them and want the next line). Four mistakes break it. It's the evaluator for every hook the skill writes (a long video's `[HOOK]`, a Short's, a trend scan's or a channel review's deep read): read the first two or three spoken sentences **alone**, with the first slide's words, as someone who never saw the title or the thumbnail, and judge them in this order. `hook.mjs show <$W>` prints them that way, with the signals the words show; the verdicts go in `brief.md` (SKILL.md §4).

| Mistake         | The check                                                                                          | Fix                                                                                                                                                                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Delay**       | Does the first sentence name the topic, in about 15 words (≈ 5 s)?                                 | Cut the warm-up ("Picture this", "Here's the strange part", a scene that doesn't name the problem yet) and move the first line that names the topic to the top. **Withhold the answer, never the topic**: a teaser with no topic ("this is the craziest thing I've seen") gives the viewer nothing to decide with. |
| **Confusion**   | Could the first sentences be understood another way? Would a viewer at this level know every word? | The plainest words of the whole video, whatever the level. Subject first, active voice ("the model dropped it", not "it was dropped by the model"), no term the hook doesn't explain. If a sentence has two readings, rewrite it until it has one.                                                                 |
| **Irrelevance** | Does the viewer see themselves in it: "you" by sentence 2, and a pain they already have?           | "You" and "your" before "I" and "we": "If you ask AI for sources, some don't exist" over "I asked AI for sources". Your test comes next, as the proof. Name a need, not a nice-to-know: "ChatGPT forgets your project after 20 messages" over "3 facts about context windows".                                     |
| **Disinterest** | Is there a gap between what they believe or do now (A) and what the video shows (B)?               | Contrast in sentences 2–3. **Stated**: A and B both said ("Most people write a longer prompt. One line at the end does more."). **Implied**: only B, the viewer knows A ("One setting halves your API bill."). B is faster, cheaper or better than A, or A is broken where they trust it.                          |

- **Sentence 1: the topic and the pain. Sentences 2–3: the contrast.** The rest of the hook shows it (the result, the failure, the proof) and states the promise. When one line does both clarity and contrast, keep it: those are the strongest ("Temperature zero isn't deterministic.").
- **No face to carry it.** A vague line can survive on a creator's face; a faceless video has only its words and its pictures. The first slide shows the topic or the contrast in a few words (feed previews often play muted), never only a mood picture.
- **Every opening passes the same four.** `result` and `failure` name the topic through what they show; `claim` and `old-way` are contrast by design; `expert` names the expert and the topic in sentence 1. The emotion pass builds on a hook that passes: the mystery is the answer, not the topic.
- **Titles have their own rules.** A first-person test can lead a Short's title (shorts playbook › Packaging); the spoken hook still brings the viewer in by sentence 2.

| Weak                                                                          | Mistake                                                    | Better                                                                                   |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Picture this. It's Sunday night, and you shipped your side project on Friday. | delay: what the video is about arrives on line 4           | Nobody recorded this video. One sentence in Claude Code made it.                         |
| The context you give it gets dropped from the start once the window is full.  | confusion: passive, two terms, two readings                | When the chat gets long, AI forgets your first messages.                                 |
| I asked for five sources on a real question. Two didn't exist.                | irrelevance: does the viewer ask AI for sources?           | If you ask AI for sources, some of them don't exist. I asked for five: two were made up. |
| Here are three tips for better prompts.                                       | disinterest: clear and relevant, but no gap                | You're writing longer prompts. The fix is one line at the end.                           |
| ¿Quién ha fabricado el conector que le das a tu IA?                           | confusion: "conector" unexplained at level 0, no risk said | Un conector para tu IA puede traer órdenes escondidas. Y tu IA las obedece.              |

`script-stats.mjs` warns on what the words can show (`hook check (delay|confusion|irrelevance): …`): a warm-up opening, a first sentence over 15 words, a first picture with no words, "I" or "we" and no "you" in the first two sentences, a passive with its agent. It can't judge the topic or the contrast: that's the read, and its verdicts in `brief.md`.

## Facts, demos and honesty

- **Never invent a model output, a screen or a number.** Slides show real artifacts only (your files, sheets, prompts, a real screenshot); anything illustrative is labelled as such. In a presenter version, write `> DEMO (Ns): record live — expected: …` and let the presenter record what really happens. Claims our own data can't back (why something happened, who did what) stay out or get flagged for the user to confirm.
- **Date-sensitive facts** (model names, context window sizes, prices, feature availability) go stale in weeks. Check each one with a web search, and list every such claim with its source in `brief.md` under "Facts to verify before recording".
- No customer names, emails or real conversation data on screen or in the voice: blur or rewrite them, and label invented examples as such.
- Comparing tools is fine; bashing them isn't. Show the failure, say what it means.

## Voice

- First person to the viewer ("I'll show you", "we built"), second person to the viewer. In the hook, "you" comes first; "I" and "we" come in with the proof. Short sentences a voice can read in one breath.
- Write for a text-to-speech voice: numbers and symbols as they should be said ("a hundred and twenty-eight", "Account, then Team"), no `→`, `/` or parentheses in spoken lines, quotes introduced with a comma ("marked thirty of them, to ignore").
- Write for the ear: contractions, no parentheses, no "as shown above", numbers said the way you'd say them ("about forty pages").
- One idea per sentence. If a sentence needs a comma to breathe twice, split it.
- Avoid: "In today's video", "without further ado", "let's dive in", "game-changer", "unlock", "leverage", "revolutionize", "in the world of AI", "buckle up", "smash that like button".
- Spanish (if asked): neutral Spanish for Spain and LATAM, tú, product names untranslated.

## Emotion and delivery

A voice that reads every line the same way loses the viewer by minute two, however good the ideas are. Every script gets an emotional arc, written into the words first and then marked for the voice with `> TONE <name>`.

**The arc, section by section:**

| Section   | What the viewer should feel                                      | Typical tones                                      |
| --------- | ---------------------------------------------------------------- | -------------------------------------------------- |
| Hook      | "wait, what?" about a topic already named: a question, a reveal  | `intrigue` → `suspense` → `surprise`               |
| Intro     | trust and a promise: this is worth the time                      | `warm` (the reminder), plain                       |
| Each idea | curiosity, then the reveal (the wow line), then the honest catch | `intrigue`, `surprise` or `excited`, `serious`     |
| Mid hook  | relief at what they've got, then pulled into the second half     | `warm` (the ask), `intrigue` or `suspense`         |
| Summary   | confidence: they've got it                                       | plain, one `excited` for the one thing to do today |
| Outro     | a friend saying goodbye                                          | `warm`                                             |

**Write the emotion into the words** (the tone only helps a line that already has it):

- **Question before answer.** "So why does it forget the first message?" then the answer, never the answer alone.
- **Withhold, then reveal.** The setup first, the payoff last and alone: "It's not the length. It's not the model. It's where you put the instruction." The reveal is its own short line.
- **Raise the stakes.** Say what it costs to get it wrong ("that's the email that goes to your biggest client").
- **Cadence.** A long line, then a short one. A big claim, then the small detail that proves it. (Contrast, in this playbook, is the gap between what the viewer believes and what the video shows: The hook check.)
- **Specific surprises.** The number said on its own line ("Forty pages. It read three."), the unexpected detail, the thing that "shouldn't" work.
- **Open loops with a promise.** "And the third one is the one nobody talks about." Pay off every loop you open.
- **Talk to them.** "You've probably done this." Name the feeling: "this is the part that annoyed me."
- **Punctuation the voice can use**: a question mark lifts the line; an ellipsis ("and then…") becomes a real pause in a `suspense` line; one exclamation mark per section at most.
- No fake hype: the emotion must match a real reveal. "Mind-blowing" stays in the avoid list; a surprising true number does the job.

**Mark it for the voice.** Put `> TONE <name>` on its own line right before the spoken line it applies to (one line only; the next line goes back to plain):

| Tone       | Use it for                                                               | What the renderer does (every voice)                          |
| ---------- | ------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `intrigue` | a question or mystery; the hook's opener, a bridge, the mid hook's tease | ≈ 0.25 s pause before, a little slower                        |
| `suspense` | the build-up right before a reveal                                       | ≈ 0.35 s before, clearly slower, pauses inside kept (≤ 0.5 s) |
| `surprise` | the reveal: the wow line, the surprising number, the twist               | a held breath before (≈ 0.45 s), normal speed                 |
| `excited`  | a payoff that works, a win for today                                     | short pause, a little quicker                                 |
| `serious`  | the catch, a warning, a cost                                             | ≈ 0.3 s before, slower and steady                             |
| `warm`     | reminders, the subscribe ask, reassurance, goodbye                       | short pause, slightly slower                                  |
| `playful`  | a light joke, an absurd example                                          | short pause, a little quicker                                 |

Kokoro, the free voice, can't act: for it a tone is timing only (the pause, the speed, the pauses kept), so the words carry the emotion. The paid voices act it as well: `openai:` voices get the tone as an instruction for that line (on top of `voiceInstructions`, or a default "engaging narrator" one), `elevenlabs:` voices get more expressive settings and, on `eleven_v4` (the default) or `eleven_v3`, an audio tag (`[curious]`, `[surprised]`…). `"expressive"` in `style.json` scales the timing (0 = off, 1 = default, 1.5 = more dramatic).

**How many.** About 10–30 % of the lines: the hook gets two or three, each idea one `surprise` (on the line marked `> BEAT`) and usually one `serious` (the catch), the mid hook one tease. A suspense line must pay off (a `surprise` or `excited` line follows in the same section or the next). `script-stats.mjs` checks all of this and warns about a flat read (no tones, fewer than three kinds) or over-acting (more than 40 % of the lines).

```markdown
> TONE intrigue
> You paste a long email thread into the chat. So why does it ignore the very first message?
> TONE suspense
> The answer isn't what most people think…
> TONE surprise
> It never saw it at all.
> BEAT
```

## Story-telling (the `story` look)

When `style.json` has `"style": "story"`, the script tells a story instead of walking through a list. The structure doesn't change: the same seven sections, markers and timing, so `script-stats.mjs` still passes. How they're filled does:

- **Hook = a cold open on a moment that names the problem.** A person, a time, a problem, told in the present tense, with the problem in the first sentence: "It's 11 p.m. and the support chatbot just approved a refund. It shouldn't have." The surprise comes out of the scene; the topic doesn't wait for it (The hook check: no "Picture this", no scene-setting before the problem).
- **Intro**: the question the story raises, the channel reminder, and what the viewer gets by staying ("by the end you'll know the four things that would have stopped that reply").
- **Each idea is a small story**, the five beats wearing story clothes:
  1. situation: who, where, what they tried;
  2. what broke: the failure, shown with the real artifact;
  3. the turn: what changed;
  4. the lesson: the claim, said once, plainly;
  5. bridge: a question the next idea answers.

  Keep one thread (the same team or the same problem) running through all of them when the material allows.

- **Mid hook**: where the story stands, the subscribe ask, then raise the stakes for the second half.
- **Summary**: back to the opening scene, replayed with the lessons applied ("Same queue, same 11 p.m. This time…").
- **Outro**: as usual (channel reminder, subscribe, next video).
- **Slides**: fewer `points`, more `statement`, `word` and `quote`. Proof stays real: a `doc`, `table` or `chat` with the actual artifact, never an invented one. Scenes are told, not illustrated with fake screenshots.
- **Honesty**: a story built from real events uses the real details (anonymised: no customer names). A composite or hypothetical scene says so in the voiceover ("picture a team that…").

## Writing for Story teller (`"mode": "storyteller"`)

A Story teller video draws **one picture per sentence** (video playbook › Story teller mode). The structure, markers, beats and tones don't change; the sentences do, because each one has to be seen:

- **Sentences you can picture.** A subject doing something somewhere: "The bot answered in under a second" draws; "this has implications for efficiency" doesn't, so say what the viewer would see ("Maya closed eleven tickets before her coffee went cold"). An abstract idea gets a concrete metaphor, said and drawn.
- **One sentence per line, 6–20 words** (about 2–7 s of voice). Vary the length: a short one lands a beat ("It wasn't."), a longer one carries a scene. Past about 30 words the picture stays up too long: split it.
- **One thread.** Keep the same people and places through an idea, named in prompts as `{Name}` and described once in `style.json` `"characters"`: the pictures then read as one story, not a slideshow of strangers. No real people, brands or logos in a prompt.
- **Shots like a storyboard.** Open a scene wide (where we are), go closer for the detail and the feeling (a face lighting up, a hand on the mouse), pull back for the turn. Don't repeat the same framing three pictures in a row, and don't redraw the previous picture with one change unless that change is the point.
- **Prompts in English** (the house image style is English), whatever the video's language; the voice and any slide text stay in the video's language.
- **Light follows the mode.** With `"imageMode": "day"`, sentences set in daytime and well-lit places draw best; a run of night scenes makes the whole video feel heavy, so keep night for the one scene that needs it.
- **Proof stays proof.** Numbers, real outputs and documents still go on `number`, `table`, `doc` or `chat` slides; a picture illustrates, it never proves.

## `script.md` format (what the checker reads)

```markdown
# <working title>

## [HOOK]

> VISUAL: cold open on the screen recording, the model confidently counting 2 r's in "strawberry"

This model can write a legal contract. It can't count the letters in "strawberry".

## [INTRO]

> CHANNEL

On this channel I test what AI can actually do…

## [IDEA 1] Why it can't count letters

…spoken text…

> DEMO (40s): record live — ask for the r's in "strawberry", then ask it to spell it with dashes first. Expected: second one is right.

…

## [MID HOOK]

> SUBSCRIBE

…

## [IDEA 3] The hack that fixes long documents

…

## [SUMMARY]

…

## [OUTRO]

> CHANNEL
> SUBSCRIBE
> END SCREEN: next video "…" + subscribe button

…
```

Rules:

- `## [TAG]` headings, in the order above. Idea headings carry their chapter title after the tag.
- Lines starting with `>` are production cues, never spoken: `SLIDE {…}` (one slide, see `video-playbook.md`), `VISUAL:`, `SCREEN:`, `B-ROLL:`, `ON-SCREEN TEXT:`, `DEMO (Ns):`, `END SCREEN:`, and the markers `CHANNEL`, `SUBSCRIBE`, `COMMENT` (the comment ask: right before the spoken question, see Comment ask below), `BEAT` (a pause of ≈ 0.6 s after the spoken line just above it) and `TONE <name>` (how the spoken line just below it is delivered; see Emotion and delivery). `DEMO (Ns)` and `PAUSE (Ns)` add N seconds to the estimate, each `BEAT` its length, each `TONE` its pause and speed. The checker warns about an idea with no `BEAT` and about the emotion rules above.
- `CHANNEL` marks a channel reminder in that section; `SUBSCRIBE` marks a subscribe ask. The checker requires `CHANNEL` in INTRO and OUTRO, `SUBSCRIBE` in MID HOOK and OUTRO, and fails a `SUBSCRIBE` in HOOK or INTRO.
- Everything else under a heading is spoken text and gets counted.
- With karaoke captions (`"captions": "karaoke"`), `**word**` in a spoken line boxes that word in the captions (one or two per section, on the word that lands); the voice reads the line without the marks.
- At pace 6, a cue can fall mid-sentence: end the slide's line without a full stop and carry on in the next one ("Inside it finds how it's written," / "and every video costs **way** less."). The two slides are voiced as one sentence (video playbook › Pace).

## Title and description (`youtube.md`)

- **Titles:** 3 options, ≤ 60 characters (≤ 100 hard), the payoff or the tension first, following the rules in Titles below. Same promise as the hook's first line and the thumbnails. No clickbait the video doesn't pay off.
- **Description:** first 2 lines (shown above "…more") restate the promise with the main search phrase from the CSV, and name who it is for in that viewer's words. YouTube sorts videos by what they're about and who they're for before it shows them to anyone; a description that only teases gives it nothing to sort by. Then 3–5 lines on what's inside, the chapters, any links mentioned in the video, then the footer from `channel.md`.
- **Chapters:** from `chapters.txt` (first one at `0:00`, at least 3, each ≥ 10 s). These are estimates from word counts: **re-time them from the final edit** before publishing.
- **Tags:** 5–10, from the CSV's queries; they matter little, don't spend time on them.
- **Pinned comment:** the first comment under the video, posted from the channel and pinned. Draft three, one per type, and let the user pick (see Pinned comment below).

## Titles

How hard a title sells is a setting: the **click-bait level** (`"clickbait"` in `style.json`, 0–5, default 3; asked in the settings summary, SKILL.md §1a). It sets the titles, the thumbnail words (thumbnail playbook › How to use it), a Short's title and cover, and a TikTok caption's first line. Whatever the level, the video pays off what the title promises: a higher level teases harder, it never lies.

| Level | Name              | Titles                                                                                           | Example                                                  |
| ----- | ----------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| 0     | Informational     | name the topic plainly; a question or "explained" is fine; no hype, no `!`                       | What is prompt caching?                                  |
| 1     | Descriptive       | the topic and what it does for the viewer, stated flat                                           | Prompt caching: pay less for repeated prompts            |
| 2     | Benefit-led       | the payoff first, a number when there's an honest one; the topic named; never a bare topic label | Cut your API bill in half with prompt caching            |
| 3     | Curious (default) | one option with a number, one with a curiosity gap, no topic labels (the rules below)            | The one setting that halves your prompt bill             |
| 4     | Bold              | every option has a gap or stakes, the chosen one included; capitals on one stake word            | Stop paying TWICE for the same prompt                    |
| 5     | Clickbait         | the subject may be withheld, emotional words, one `!` allowed; every option a gap                | The tip that will make you save money with your prompts! |

**Write the title brief first** (three lines in `youtube.md`, before any candidate), from the brief's viewer and the approved outline, not from the tool or the topic:

- **Viewer:** who this video is for, in their words and at their level (the brief's viewer, after any change at the outline): "a solo founder who wants a site for their product and doesn't code", not "developers" or the product's own audience.
- **Job:** what they want when they click: the outcome they're after or the pain they want gone ("a website for my idea, live, without getting stuck on the technical part"). The tool is how the video gets there, not the payoff.
- **Level:** the click-bait level and the shapes it asks for (below), plus the search phrase the title should carry.

Every candidate then passes the **viewer test**: read it as that viewer, scrolling. They see their own outcome or pain in it, in words they'd use; a list of what the tool does ("creates and PUBLISHES your web"), the tool's internal names or a feature label fails, even with a good model signal. A named tool earns its place as the search hook or the proof, after the outcome or beside it.

At **level 3** (the default), write the three options this way; levels 2 and 4–5 keep the same spirit, softer or harder:

- **Lead with what the viewer gets or avoids** (money, time, a mistake, a better result), in their words, not the topic's name. The topic's term can come second ("…with prompt caching") or stay in the description.
- **At least one option with a number** the video proves: a cost, a time, a percentage, a count, steps ("Cut your API bill in half with one setting", "3 prompts that save an hour a day"). A real number from the script or the research, never one made up for the title.
- **At least one option with a curiosity gap**: name the payoff, hold back the how ("The one setting that…", "Why your…", "The tip that…", "What nobody tells you about…"). The video's first 30 seconds must start closing the gap, and the thumbnail mustn't give the answer away.
- **Never a topic label** (from level 2): no "X: what it is", "What is X?", "X explained", "Introduction to X". If the topic really is "what is X", promise the reason to care ("What ChatGPT does with your prompt before it answers").
- **Specific beats clever**: a tool, a number or a situation the viewer recognises ("after 20 messages", "on the free plan") does more than an adjective ("amazing", "insane", "brutal").

At **levels 0–1** the topic's name leads and the title says plainly what the video covers; no `!`, no "you won't believe", no withheld subject. At **level 5** the subject may be held back entirely ("The tip that…"), so the hook's first sentence names it.

Formulas that carry the most-viewed faceless videos right now (a December 2026 study of fast-growing channels; 1.4–8.3M views each), for levels 2–5. Fit one to the video's real payoff:

- **Number and gap together**, the number in the concrete part and the gap in the verb: "The fort where 70 people vanished", "3 prompts that cut your bill in half".
- **Belief reversal**: "We were wrong about X", "Once you understand X, you'll stop Y". Name a belief the viewer holds, promise to break it.
- **Benchmark**: "worse than / bigger than / cheaper than [something famous]".
- **Compression**: "All of X in 18 minutes", "All of dark psychology explained in 20 minutes": the number is the time it costs.
- **Paradox**: "solved by accident", "the faster model that costs less".
- **Small list, universal win**: "5 skills to win any conversation" (3–7 items, a win everyone wants).
- **Mechanics**: 4–9 words, capitals on at most one stake word, at most one `!`, `?` or `…`, a specific odd number over a round one (17, not 20), and a series tag (`[PART 2]`) for a multi-part topic.
- **The stranger test**: read each option as someone who has never seen the channel. If they couldn't say what the video is about, rewrite it. A new channel needs this most: until YouTube knows who to show the videos to, a clear title gets it placed, and curiosity titles work better once the channel has momentum (Suggested and Browse traffic in the channel review). For a channel without that yet, recommend click-bait level 1–2 in the settings summary.
- **Saturation check**: before settling, search the exact angle. If the first page is all near-identical titles (about 20 "how the rich avoid taxes" videos sat at 12–700 views), change the angle, not just the wording.

| Topic label (level 0)      | Level 3: payoff, number or curiosity                  |
| -------------------------- | ----------------------------------------------------- |
| Prompt caching: what it is | The one setting that halves your prompt bill          |
| Context windows explained  | Why ChatGPT forgets what you said after 20 messages   |
| What is RAG?               | The 3-step trick that stops AI from making up sources |
| Introduction to AI agents  | 5 tasks an AI agent already does better than you      |
| Temperature in LLMs        | The one setting that makes ChatGPT stop guessing      |

**With the title model** (`"titles": "model"`, [title-model playbook](title-model-playbook.md)), the niche's numbers tune the wording; they don't replace the title brief, the viewer test or the level. Write 8–10 candidates that pass the viewer test, in the level's shapes (at 3: some with a number the video proves, some with a curiosity gap). Then use the features that win in this niche for this viewer, when the video makes them true, and the winning pairs, and avoid the losing features: in the December 2026 scan of AI-video titles, a number barely mattered and a title with no word in capitals went with 0.56× its channel. Rank them with `title-model.mjs rank`: its **To offer** list picks the three that fit the level (best signal first, plus a number and a gap at level 3) and warns when the model was built for another viewer, level or keyword. A model built for another viewer says little about this one: lean on these rules. A feature the model doesn't measure keeps these rules.

`youtube-meta.mjs` checks the titles against the video's level (warnings only): at 0–1 a title with hype or a `!`; from 2 a title that only names the topic; at 3 none of the title and its `titleOptions` with a number or a curiosity gap; at 4–5 a chosen title with neither. Spanish videos follow the same levels, in Spanish. The same rules apply to a Short's title (shorts playbook › Packaging) and to the thumbnail's words (thumbnail playbook › How to use it).

## Comment ask (`"commentAsk": "on"`)

Comments are an early signal: someone stopped, thought about what the video said and typed an answer, which tells YouTube the video kept them on YouTube. Most channels get none because they never ask, or ask "let me know what you think", which nobody answers.

- **One question, spoken, once**: `> COMMENT` on the line right before it, at the end of the idea it is about (after its proof, before the bridge), not in the hook, intro or outro, and never in the same section as a subscribe ask.
- **Answerable from the viewer's own experience or data**, in one line: "What's the Suggested share of your last video?", "Which of the three do you skip most: the summary, the reset or the split?". Never "what do you think?" or "thoughts?".
- **On screen too**: an `over` card on that slide (`{"type":"card","icon":"💬","title":"Comment","text":"<the question, short>"}`), at the question's first word.
- **The pinned comment repeats it**: `pinnedCommentType: "question"`, the same question in its first line.
- **A Short**: the last line of the `[PAYOFF]`, before the loop, ≤ 10 words, on screen as well; the Short's pinned comment and its TikTok and Reels captions ask the same question.

`script-stats.mjs` warns when the setting is on and there is no `> COMMENT`, when there's more than one, when the line isn't a question or is generic, when it sits in the hook, intro or outro or next to the subscribe ask, or when it isn't on screen.

## Pinned comment

The pinned comment is the first thing under the video, and the only place besides the description where a link is one tap away. It has **one job and one ask**: a question to answer, a resource to grab, the next video, or a vote. Never subscribe (the video already asks twice), never likes, and never more than one ask.

Draft one per type that fits the video, and propose the best three (packaging, SKILL.md §6):

| Type       | What it does                                                                                    | Use it when                                                                         |
| ---------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `question` | asks something viewers answer from their own experience, in one line                            | always fits; the safe default, and the comments it brings help the video            |
| `resource` | gives the thing the video promised or used (a prompt, template, checklist, repo, guide) by link | the video mentions or uses a resource, or one from channel.md › Links to offer fits |
| `next`     | sends viewers to the one video or playlist that continues this one, with why                    | the end-screen pointer is a real, published video                                   |
| `vote`     | asks viewers to pick between two or three named options ("Reply A or B")                        | the video compares tools, methods or opinions                                       |

Rules:

- **Line 1 is the whole point**: only the first two lines or so show before "Read more". Lead with the question, or with what the resource gives ("The exact prompt from 4:12, ready to copy:"), not with "Thanks for watching!".
- **Specific to this video**: name the video's idea, number or tool. "Which of the three fixes will you try first: the summary, the reset or the split?" beats "What do you think?", "Thoughts?" or "Let me know in the comments" (the checker warns on those).
- **One link at most**, and only a real one: a URL said or shown in the video, from `research.md`'s sources, or from channel.md › Links to offer. Never invent a URL, a download or a "link in bio". No link to offer → no `resource` option; say so and offer the other types.
- **Answerable in one line**: not yes/no, not an essay. Give the choices when you can.
- **Timestamps** ("at 6:40") point back into the video and must match `out/chapters.txt` or the script's real times.
- **Short**: ≤ 300 characters (YouTube allows 10,000, but nobody expands a pinned comment). In the video's language, in the narrator's voice (first person, as in the script).
- **Company or product links** follow channel.md's mention rule: a `resource` link to the channel's own product only when the video genuinely used it, said plainly ("We built this for our own support inbox:"), never a pitch.
- **Shorts**: links in Shorts comments aren't clickable, so a Short's pinned comment is a `question` or a `vote`; the Related video does the linking.

Examples:

- `question`: "Which one burns you most often: the forgotten instruction, the made-up source or the miscounted list? I'll make a video on the winner."
- `resource`: "The full prompt from 6:40, with the rubric, ready to copy: https://example.com/prompt. Tell me what it does on your own docs."
- `next`: "If the context window part clicked, this one shows what to do when a document doesn't fit at all: https://youtu.be/…"
- `vote`: "Reply A or B: A, you keep one long chat per project; B, you start a fresh chat for every task."
