# Thumbnail playbook (two variants for A/B testing)

Every video ships with **two thumbnails, A and B**, for YouTube Studio's _Test & compare_ (it splits impressions between up to three thumbnails and picks the one with the most watch time), **plus a third, C, drawn by the OpenAI Image API whenever an OpenAI key is there** (`generatedThumbs`; Generated thumbnails below). Rendered locally by `scripts/render-thumbnails.mjs` from `thumbs/spec.json`.

## Review rounds (polishing with the user)

The user sees A and B before delivery and approves each one or gives feedback on it (SKILL.md › §7 › Review with the user). To turn feedback into spec edits:

| They say…                           | Try                                                                                                                           |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| "doesn't pop" / "too flat"          | `light` theme against the dark feed, highlight on a shorter word, a bigger character (fewer props)                            |
| "too busy" / "too much"             | drop the `sticker`, cut props or cast to one, fewer headline words                                                            |
| "I don't get it" / "unclear"        | say the claim plainly (`explain` angle: what is true about the thing), or a picture that shows it                             |
| "boring" / "generic"                | a sharper angle (`fear`, `contrarian`, `curiosity`) or the `proof` layout with the real artifact                              |
| "too clickbait"                     | `explain` or `proof`; the headline only promises what the video delivers                                                      |
| "the words are wrong"               | redraft 3 headlines from the same angle, pick the strongest; keep the highlight on the tension word                           |
| "too soft" / "not direct"           | turn it into a flat statement of the claim: subject + verb + the number or result, no question mark                           |
| "funnier" / "forgettable"           | the `joke` angle on a `generated` variant: the claim made literal as a picture (Make the claim literal)                       |
| "no face" / "use the mascot"        | `"character": "mascot"` on a `generated` variant: the mascot reacts and points instead of the presenter                       |
| "louder" / "like reaction channels" | `"look": "reaction"` on a `generated` variant (Reaction look): close-up reaction, giant cut-out objects, red arrows, red glow |

- Change one thing per variant per round when you can, so it's clear what made it better.
- Leave an approved variant as it is. Change only the one under review, so A and B still test one hypothesis.
- Every round is kept in `thumbs/rounds/r<n>/`. Every round's feedback goes in `thumbs/feedback.md`. Read past videos' logs before a new spec.

## Say the claim (every headline)

A thumbnail headline **states the video's claim**: the one thing it proves, said flat, as if it were already true for the viewer. Not the topic, not a teaser, not a question. A claim the viewer can check beats a mystery they have to decode at 168 px.

| Not this (label / tease / question) | This (direct claim)      | Why                                            |
| ----------------------------------- | ------------------------ | ---------------------------------------------- |
| HOW LLMS THINK                      | IT ONLY PREDICTS WORDS   | says what is true, not what the video covers   |
| NO MEMORY?                          | IT FORGETS YOU           | gives the answer; the title can ask            |
| THIS CHANGES EVERYTHING             | 3 PROMPTS, 2× BETTER     | a number the video shows                       |
| STOP DOING THIS                     | LONG PROMPTS FAIL        | names the mistake                              |
| PROMPT SECRETS                      | ONE LINE FIXES IT        | a result, not a hype word                      |
| ¿POR QUÉ OLVIDA?                    | OLVIDA A LOS 20 MENSAJES | the same in Spanish: the fact, with its number |

- **Shape**: subject + verb + the specific (a number, a named result, a negation): "IT CAN'T COUNT", "CHATGPT LIED TWICE", "FREE BEATS PAID". ≤ 4 words still holds: cut the subject before the specific ("LIED TWICE"). The one exception is a `joke` sentence on a `generated` variant (Generated thumbnails): longer, but its punchline is still the claim.
- **No hype words** (this, everything, secret, insane, crazy, you won't believe; esto, todo, secreto, increíble, brutal): they claim nothing.
- **No topic labels** from click-bait level 2 up (how / why / what / guide…; cómo / por qué / qué / guía…): the title names the topic; the thumbnail says what's true about it. At levels 0–1 a topic label is the point.
- **Questions only on a `curiosity` variant**, and only one the video answers with a claim you can write down.
- **Every claim is paid off.** Write it in full in the variant's `claim` field, with where the video proves it ("ChatGPT miscounts letters because it reads tokens, not letters; shown in IDEA 1 at 3:10"). If you can't write that sentence, the headline over-promises: change the headline, not the video. Numbers come from the script, never rounded up.
- `render-thumbnails.mjs` warns (`claims.mjs`) on a missing `claim`, a question outside `curiosity`, a topic label, a hype word and a bare noun ("TOKENS"). Fix them like any warning; keep one only when the user asks for it after hearing what it costs.

## Pick the angles first (wording + image strategy)

Before choosing layouts, decide **why** someone would click. Every angle is still a direct claim (above): the angle decides which claim, not whether to make one. Each variant takes **one angle** from the list below, and A and B take **different angles**: that's the hypothesis. The angle sets both the words and the picture, so they say the same thing.

| `angle`      | The viewer thinks…                   | Wording formula                                                                                                               | Image                                                                                                             | Layouts that fit             |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `explain`    | "That's exactly what I want to know" | What is true about the thing, flat ("IT ONLY PREDICTS WORDS", "IT READS TOKENS")                                              | The object itself, clear and calm: the diagram, the tool, the screen; neutral face/mascot                         | `title`, `card`, `bold`      |
| `desire`     | "I want that result"                 | The outcome as a fact, with its number ("10× BETTER ANSWERS", "WRITES IN 30 S")                                               | The after state: a happy/relieved character, a ✓, bright `light` theme, warm scene                                | `bold`, `versus` (after big) |
| `fear`       | "Am I making this mistake?"          | The mistake named, as a verdict ("LONG PROMPTS FAIL", "IT LIED TO YOU")                                                       | The problem: a ✕, a wrong answer, a shocked character, darker `dark`/`mood` scene                                 | `mood`, `chat`, `bold`       |
| `curiosity`  | "Wait, why?"                         | An odd claim that begs "why?" ("IT CAN'T COUNT", "IT SEES 2 R'S"); rarely a question                                          | One odd detail that doesn't fit: a puzzled character, a strange object, lots of space                             | `question`, `mood`, `card`   |
| `proof`      | "I can see it working (or failing)"  | The verdict of what the image shows ("IT FAILED", "WRONG 3 TIMES")                                                            | The real artifact from the video: the chat, the before/after, the number on screen                                | `chat`, `versus`             |
| `contrarian` | "That's not what I thought"          | The opposite belief, stated as fact ("PROMPTS DON'T MATTER", "AI CAN'T READ")                                                 | Something crossed out or upside down; a confident character against the crowd                                     | `bold`, `question`           |
| `identity`   | "This is for people like me"         | A claim about the viewer ("NO CODE NEEDED", "SUPPORT TEAMS: 2× FASTER")                                                       | Someone who looks like the viewer at their desk, or their tool/workplace                                          | `card`, `bold`, `title`      |
| `news`       | "I need to know this now"            | What changed, as a fact ("IT READS VIDEO NOW", "FREE SINCE MAY")                                                              | The new thing, big, with a date/`sticker`; energetic scene                                                        | `bold`, `title`              |
| `joke`       | "Ha. And it's true"                  | A known saying twisted into the claim: set-up + punchline ("THE BEST PLACE TO HIDE A DEAD BODY IS THE SECOND PAGE OF GOOGLE") | The joke made literal (a skeleton for "dead body") + the real proof small on a screen; the face reacts and points | `generated`                  |

How to use it:

- **Read the promise in `brief.md`** and write one claim per angle (9 lines, a minute's work: each a statement the script proves), in the video's language and at the viewer level. Pick the two strongest, from **different** rows. **The default pair follows the video's click-bait level** (`"clickbait"`, script playbook › Titles):

  | Level       | A vs B                                                                                                       | Example words                            |
  | ----------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
  | 0–1         | `explain` vs `proof`: the topic or a plain fact; a topic label or a question is fine                         | "PROMPT CACHING", "CACHED = 90% CHEAPER" |
  | 2           | `explain` vs `desire`, one with a number                                                                     | "IT REUSES YOUR PROMPT", "HALF THE BILL" |
  | 3 (default) | a number the video proves vs a curiosity gap (`number` layout or a figure in the claim, against `curiosity`) | "90% CHEAPER", "ONE SETTING"             |
  | 4–5         | `curiosity` vs `fear` or `contrarian`; hype words are fine if the `claim` is paid off                        | "STOP PAYING TWICE", "YOU'RE OVERPAYING" |

  Use another pair when the topic has no honest number: `curiosity` vs `desire` (question or payoff?), `desire` vs `fear` (gain or loss?), `curiosity` vs `proof` (question or evidence?). For low viewer levels (0–2) keep the words plain and concrete (beginners click what they understand). `render-thumbnails.mjs` reads the level from the video's `style.json`: at 0–1 it doesn't warn on a topic label or a question, at 4–5 it doesn't warn on hype, and every variant still needs its `claim`.

- **Words and image must pull the same way.** A `fear` headline over a smiling, bright scene sends mixed signals; a `desire` headline over a ✕ does too. The character's pose follows the angle (`desire` → `cheer` or `wave`, `fear` → `shock` or `sad`, `curiosity` → `think` or `shrug`, `explain` → `neutral` or `point`, `joke` → `point` or `cheer`; the `mascot` field has `neutral` · `shrug` · `shock` · `wave`, a `scene` cast has all nine poses).
- **Don't over-promise.** `desire` and `fear` must be paid off in the video (the script delivers that outcome or names that mistake); `news` must be actually new; `proof` shows what really happens on screen.
- **Same title, different angle.** The title stays fixed in the test, so the thumbnail angle shouldn't repeat it: if the title is `explain`, an `explain` thumbnail wastes the space; prefer `desire`, `fear` or `curiosity` against it.
- Write the angle in each variant (`"angle": "fear"`, ignored by the renderer) and in the `hypothesis`: "A bets on desire (the better result), B bets on fear (the mistake to avoid)". When Test & compare picks a winner, record it with its angle in the topic sheet's `thumbnail_winner` (`A (desire)`), so the channel learns which angles work for its audience and starts the next test from the winner.
- A third variant (`"C"`) is a good place to try an angle the channel hasn't tested yet.
- **The channel's preferred styles come first** (`thumbs.prefer`, `thumbs.avoid`; Preferred styles, below): they replace the click-bait level's default pair, as long as the video can fill them honestly. The click-bait level still sets the words.

## Make the claim literal (visual metaphor)

The strongest thumbnails turn the claim into **one picture you get in a second**, often a joke. The reference is a thumbnail for a video on AI search: the headline "The best place to hide a dead body (and never get cited by AI) is the second page of Google" on the right, a presenter in a yellow hoodie on the left pointing at a laptop, a skeleton in sunglasses leaning on their shoulder, and the laptop showing Page 1 (bright, little AI mascots searching with magnifiers) next to Page 2 (dark, a cobweb, a skull and a bone). What it does, and what every layout can borrow:

| What it does                                   | In the example                                                                      | How to use it in any layout                                                                                                 |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **The claim, made literal**                    | "dead body" → a skeleton in sunglasses with an arm on the presenter's shoulder      | pick the noun in the claim that can be drawn (a grave, a leak, a cage, a bin) and put it in the `scene` props or the prompt |
| **A face that reacts and points at the proof** | the presenter, delighted, finger pointing at the laptop                             | the character's pose follows the angle (`point`, `shock`, `cheer`); the gesture leads the eye to the proof                  |
| **The argument in miniature, on a screen**     | the laptop: Page 1 (bright, AI mascots searching) vs Page 2 (dark, cobweb, a skull) | a `versus` panel, a `chat`, or a laptop/phone prop showing the before and after                                             |
| **Eye path: face → words → proof**             | face left, sentence top right, laptop bottom right                                  | headline on one side, subject on the other, proof under the headline; never three things in a row                           |
| **Warm subject, cool background**              | yellow hoodie on dark navy with a glow behind him                                   | `dark` theme + a warm character/prop; the accent colour only on the punchline                                               |
| **One highlight, at most one underline**       | HIDE A DEAD BODY on a yellow brush stroke; NEVER underlined                         | `highlight` on the punchline, `underline` (optional) on the one twist word                                                  |
| **The product people search for, by its logo** | the Google wordmark ends the sentence                                               | a `[name]` logo token, only when the video is about that product (Rules)                                                    |

Draft the metaphor with the angles: write the claim, then ask "what does this look like if it were literally true?" The answer is the picture; if it needs explaining, it's the wrong metaphor. A template layout gets it through `scene` (cast pose + props); a `generated` variant draws it.

**No face? A character does the same job.** The reacting, pointing face doesn't have to be a real person: your channel's mascot can lean in, point at the laptop and grin, with the skeleton leaning on it instead of on the presenter. The whole picture is then drawn in the character's style (a bold cartoon on the same dark-blue background with a warm glow), and the eye path, the proof on the screen and the headline stay exactly the same. A real face still tends to win (Rules), so this is a variant to test against the face, or the stand-in until there's a photo. A ghost mascot also fits a whole family of jokes on its own, about death, hiding and being ignored ("ghosted by ChatGPT", "invisible to AI", "dead on page 2"): there it is the metaphor and the reactor at once.

## What makes the two variants a real test

A and B must test **one hypothesis**, not two colour schemes. Write it in the spec's `hypothesis` field as "A bets on X, B bets on Y". The default test is **two angles** (above). Once the channel knows its winning angle, keep it on both and test the format instead:

| A                                                   | B                                                     | Question it answers                       |
| --------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------- |
| `bold`: the claim in 2–4 huge words + face or ghost | `chat`: the actual prompt/answer that fails or works  | Does the promise or the proof get clicks? |
| `bold` with a face showing a reaction               | `bold`, same words, no face (mascot instead)          | Does the presenter's face help?           |
| `generated` joke with the presenter (`image.photo`) | the same joke, the mascot instead (`image.character`) | Does a real face beat the mascot?         |
| `versus`: before ✕ / after ✓                        | `bold`: only the outcome                              | Contrast or curiosity?                    |
| `question`: "AI MADE THIS" over the scene           | `mood`: "IT FORGETS YOU", the problem, darker scene   | The result or the problem?                |
| `card`: the claim in a sentence ("It reads tokens") | `title`: the claim stacked ("ONE TEXT FILE" + tag)    | Sentence or stacked words?                |

Keep everything else equal when you can (theme, sticker, logo), so the result means something.

## Feed layouts (styles common on the home page)

Four layouts copy how popular explainer thumbnails are built, drawn over a full-bleed picture: a `scene` (the same backgrounds, characters and props as the scene slides, in the video's look) or the `photo`. They borrow a structure, never a channel's logo, art or face.

| `layout`   | Looks like                                                                                                                       | Text                                                         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `question` | one huge outlined headline across the top (a claim; a question only on `curiosity`), the picture under it (geography explainers) | ≤ 3 words, Anton; `highlight` turns the word yellow          |
| `title`    | a documentary title: stacked condensed words on the left, a small `tag` under them                                               | 2–3 words, one per line (`\n`), Oswald; `tag` ≤ 24 chars     |
| `mood`     | one short condensed claim top-left over a moody picture (animated short films)                                                   | ≤ 3 words, Oswald                                            |
| `card`     | a white card next to the character (talking-head explainers)                                                                     | the claim in ≤ 5 words, `\n` per line; `highlight` = a block |

A lone character in the scene is drawn larger than on a slide (it's the subject). Without a `scene`, `question`, `title` and `mood` fall back to the robot (paint look) or the mascot at night, and `card` puts the photo, doodle or mascot on the right. The logo moves to a free corner. Anton and Oswald are bundled in `assets/fonts/` (SIL OFL 1.1).

```json
{
  "layout": "mood",
  "text": "It forgets you",
  "highlight": "forgets",
  "claim": "Past the context window the chat drops your first messages; shown in IDEA 2",
  "scene": { "bg": "space", "cast": ["robot:shrug"] }
}
```

## More layouts (drawn by the template, no picture needed)

Ten more layouts, each with its own ground, type and colours, for claims a big headline over a mascot doesn't carry well. The template draws them alone (the ghost, a doodle from `assets/doodles.js` or the `photo` is the visual), so they cost nothing and work without an OpenAI key, on a thumbnail and on a Short's cover. The channel logo is off unless `"logo": true`. The headline still states the claim (Say the claim), and every field below goes through the checks (exit 2 when something required is missing, overflows or leaves a cover's safe zone).

| `layout`    | Looks like                                                                                                         | Fields (besides `text`, `highlight`)                                                                                              | Words     | Fits the angle            |
| ----------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------- |
| `number`    | one huge yellow figure, the label under it, the ghost reacting on the right                                        | `number` ("90%", "3×", "20"; a trailing unit is drawn smaller, ≤ 4 characters reads best); `mascot` / `doodle` / `photo`          | ≤ 5 (7)   | `desire`, `proof`, `news` |
| `split`     | before / after: two diagonal halves (red ✕, green ✓), a label and a doodle on each, the headline across the bottom | `left` / `right`: `{ "label", "object", "mark" }` (`object` = a doodle name; `mark` defaults ✕ left, ✓ right, `null` = none)      | ≤ 4 (5)   | `desire`, `fear`          |
| `proof`     | the real chat, the phrase that proves it highlighted and circled in red, the verdict under it                      | `chat`: 1–2 bubbles `{ "role", "text" }`, **real text from the video**; `circle`: an exact substring of a bubble, ≤ 20 characters | ≤ 4 (5)   | `proof`, `fear`           |
| `redacted`  | a confidential paper with black bars, the claim stamped across it in red                                           | `doc`: `{ "title", "lines" }`; in `"IBAN: ES00…"` the value is never drawn, only a bar its length; a line without `:` is one bar  | ≤ 3 (4)   | `fear`, `curiosity`       |
| `news`      | a red "Última hora" / "Breaking" bar, the headline, the object glowing, a white ticker                             | `bar` (default by the video's language); `ticker`; `doodle` (default `warning`; `lock`, `bulb`…)                                  | ≤ 5 (6)   | `news`, `contrarian`      |
| `minimal`   | a quiet cream ground, one object next to the ghost, a sentence-case line, a small mono kicker                      | `kicker` (≤ 12 chars: "MCP", "PASO 1"); `doodle` (`plug`, `lock`, `book`…); `mascot`                                              | ≤ 5 (7)   | `explain`, `identity`     |
| `cinematic` | letterbox bars, the ghost dark with a cyan glow, stacked condensed words, a rule and a spaced tag                  | `tag` (≤ 32 chars); `mascot` / `doodle` / `photo`                                                                                 | ≤ 3 (4)   | `explain`, `curiosity`    |
| `meme`      | two stacked panels: the old way struck out with a grey ghost ✕, the new way with a happy ghost ✓                   | `panels`: exactly 2 `{ "text", "mark", "mascot" }`, ≤ 4 words each; no `text`                                                     | 4 a panel | `desire`, `contrarian`    |
| `tier`      | a ranked board: coloured labels, one value per row, the headline on the left                                       | `rows`: 2–4 `{ "label", "value", "color"? }`, best first                                                                          | ≤ 3 (4)   | `explain`, `identity`     |
| `notebook`  | lined paper, a marker title, up to 3 handwritten steps, a red note, the ghost taped on                             | `steps`: 1–3 lines of ≤ 5 words; `note` (≤ 18 chars: "sin programar")                                                             | ≤ 4 (5)   | `explain`, `desire`       |

Words: the aim, and the hard max in brackets. Honesty rules for these layouts:

- **`proof`**: the bubbles are what the video shows, word for word; never a chat written for the thumbnail.
- **`news`**: only for something that actually happened, recently. The headline says what is true (`RSA-2048 SIGUE EN PIE`), not the rumour.
- **`redacted`**: the hidden values are never drawn, but write placeholders anyway (`"DNI: 12345678Z"`), never real personal data.
- **`tier`** and **`number`**: rankings and figures come from the script or a source it cites, never rounded up.

```json
{
  "angle": "proof",
  "layout": "proof",
  "text": "El caso\nno existe",
  "highlight": "no existe",
  "chat": [
    { "role": "user", "text": "Dame un caso que respalde mi demanda" },
    {
      "role": "ai",
      "text": "Claro, mira este caso: Varghese v. China Southern (2019) establece que…"
    }
  ],
  "circle": "Varghese v. China Southern (2019)",
  "claim": "ChatGPT invented a legal case that a lawyer then cited; shown in IDEA 1"
}
```

## Gallery round (more options first)

Before the A/B test, show the user the claim in **6–8 layouts at once**, so they pick from options instead of approving or rejecting two. Write `thumbs/gallery.json` (a Short: `cover/gallery.json`): one variant per layout, **named after the layout** (`"number"`, `"split"`…), with `"gallery": true`. Every variant keeps its `angle`, `claim` and `hypothesis` (one line: what this one bets on). Keep it free: template layouts and More layouts, plus the reaction look without an `image` (drawn from the vector library). A `generated` picture costs a call, so it joins later, as C at the A/B stage. Pick the layouts that fit the video's claims:

| The video's claim has…               | Put in the gallery               |
| ------------------------------------ | -------------------------------- |
| a number (a %, a count, a time)      | `number`, `bold`, `tier`         |
| a before and an after                | `split`, `meme`, `versus`        |
| a real chat or screen that proves it | `proof`, `chat`                  |
| a risk, a mistake, something private | `redacted`, `mood`, `bold`       |
| something that just happened         | `news`, `title`                  |
| a concept to explain                 | `minimal`, `cinematic`, `card`   |
| options to choose from               | `tier`, `versus`                 |
| steps or a recipe                    | `notebook`, `card`               |
| a joke that lands                    | `generated` (`look: "reaction"`) |

```bash
node ${CLAUDE_SKILL_DIR}/scripts/render-thumbnails.mjs $W/thumbs/gallery.json --gallery
```

It renders each variant into `thumbs/gallery/` and writes `thumbs/gallery/gallery.png`: every layout at 420 px (a cover at 240) and at 168 px, labelled with its name, layout and hypothesis. The user picks 2–3; copy those variants into `thumbs/spec.json` as A, B (and C), write the `hypothesis` from their angles, and go on with the normal review rounds.

## Preferred styles (`thumbs.prefer`, `thumbs.avoid`)

A channel learns which thumbnails its viewers click. `thumbs` in the video's `style.json` keeps that as a standing choice, so each video starts from it instead of the default pair. It comes from the config's `video.thumbs`, a profile, "same as last time" or the request (`--set thumbs.prefer=versus,generated --set thumbs.avoid=number`). `setup.mjs` checks the names and shows them in the settings summary.

```json
{ "thumbs": { "prefer": ["versus", "tier", "generated"], "avoid": ["number", "title"] } }
```

- **The names** are layouts (`bold`, `versus`, `chat`, `question`, `title`, `mood`, `card`, `generated` and the More layouts) or angles (`explain`, `desire`, `fear`…). `proof` and `news` are both: the layout with its own angle. An angle means a variant on that angle, in the layout that fits it best.
- **`prefer` is in order.** A and B are the first two preferred styles the video can fill honestly: a `versus` needs two real sides with the video's own numbers, a `tier` a real ranking, a `number` a figure the video proves, a `proof` a real chat. Skip the ones it can't, and say why. When fewer than two fit, pick the rest the usual way (the click-bait level's pair, Pick the angles first).
- **`generated`** in `prefer` keeps C a generated picture, with the usual set-up + punchline sentence (Generated thumbnails; it still needs `generatedThumbs`, so an OpenAI key). In `avoid`, the long video gets no generated C.
- **`avoid`** keeps those layouts and angles out of the gallery, the pair and any fresh alternatives. Use one only when the user asks for it in a review round.
- **The gallery** shows every preferred layout that fits first, then the others.
- **Still one hypothesis.** Two preferred layouts on the same angle test the format (What makes the two variants a real test); on different angles, they test the angle. Write it in `hypothesis` as usual.
- **Shorts covers** don't read it: their layouts and rules are their own (shorts playbook › Cover).

Example, `{"prefer": ["versus", "generated"], "avoid": ["number"]}` on a video comparing two tools: A is a `versus` with the video's real numbers on each side, B the strongest other claim in any layout but `number`, and C the generated picture with a set-up and a punchline.

## Generated thumbnails (`generated` layout)

The example above as a layout: the OpenAI Image API makes the **picture** (presenter, metaphor, proof on a screen, with one side left empty), and the renderer draws the **headline** on it in big outlined caps, so the words stay spelled right, can change without paying for a new picture, and still go through every check.

- **When**: **as variant C whenever an OpenAI key is found** (`style.json` `"generatedThumbs": true`, set by setup; one high-quality picture, counted in the settings summary's estimate), on long videos and Short covers alike; A and B stay template layouts and keep their own hypothesis, C adds "C bets on a generated picture of the claim made literal". Also as B or C when the user has a picture of their own (`image.src`, e.g. made in ChatGPT; no key needed). Default C is a `joke`; with no joke that lands, C repeats the stronger of A's and B's claims over a generated picture, which tests the picture against the template.
- **The words**: a set-up + punchline sentence, up to 15 words (22 hard max; the example has 20 and only works because the highlight carries it). `\n` splits it where you'd pause; each line is balanced on its own. `highlight` = the punchline (drawn a size bigger on a yellow brush stroke: the part that must read at 168 px); `underline` = one twist word, optional. The `claim` is the punchline's fact, and the video proves it.
- **The picture prompt** (`image.prompt`): only what's in the scene: who, their reaction and gesture, the metaphor prop, the proof on a screen. The renderer adds the rest (thumb-image.mjs): the polished photo + 3D-cartoon look, the empty text side, a calm bottom-right corner, no logos, no text but short quoted labels ("Page 2"). `image.style` replaces the look with your own words (e.g. the video's illustration style).
- **The presenter**: `image.photo` (a clear, front-lit photo of the presenter) is sent as the reference, so the picture shows their likeness. Only the presenter's own photo, with their OK; never another real person. Without it the prompt asks for no recognisable people: use a `character` (next) or a robot instead.
- **A character** instead of the presenter, or next to them: `"character": "mascot"` puts your channel's mascot in: `channel/mascot.png` (your own artwork of it) is sent as the reference picture, so it looks like yours; without that file, the `look.mascot` description is used. `"character": "hero.png"` does the same for any drawn character from a picture of it (relative to the spec; a drawing, never a real person). Call it "the character" in `image.prompt`. With no `photo`, the whole picture is drawn as a cartoon in the character's own style (`CHARACTER_STYLE` in thumb-image.mjs), so it doesn't look pasted onto a photo; with a `photo` too, both share the scene (the presenter's photo goes first, the character second). Read the result for likeness: same shape, colours and face as the reference. Without generation, the same joke goes on a template layout: `scene` with `"cast": ["ghost:point"]` and the props.
- **Logos** are never generated (the model misdraws them): write `[google]` in the text and put the file at `thumbs/logos/google.svg` (or `.png`). The skill ships no third-party logos; the user supplies them.
- **Make it**: `node scripts/gen-images.mjs $W --thumbs --dry-run` (the full prompts, free), then without `--dry-run` once the user OKs the cost (one high-quality picture per variant, saved as `thumbs/gen/<hash>.png`; an unchanged prompt is never paid twice). Read each picture: the text side is empty, the face and props read small, labels are spelled right. Then `render-thumbnails.mjs` as usual.
- The channel logo is off on this layout (the picture is the whole frame); `"logo": true` puts it back.

```json
{
  "angle": "joke",
  "layout": "generated",
  "text": "The best place to hide a dead body\n(and never get cited by AI)\nis the second page of [google]",
  "highlight": "hide a dead body",
  "underline": "never",
  "claim": "Pages past Google's page 1 are almost never cited by AI answers; shown in IDEA 2 at 6:40",
  "textSide": "right",
  "image": {
    "prompt": "The presenter, delighted, pointing at an open laptop; a skeleton in black sunglasses leans on their shoulder, laughing. The laptop shows two search result pages: \"Page 1\" bright, with three cute round robot mascots holding magnifying glasses; \"Page 2\" dark and dusty, with a cobweb, a small skull and a bone.",
    "photo": "me.png"
  }
}
```

The same variant with the mascot in place of the presenter: only the picture changes.

```json
"image": {
  "prompt": "The character, delighted, pointing with one arm at an open laptop on the left; a skeleton in black sunglasses leans an elbow on the character's head, laughing. The laptop shows two search result pages side by side: \"Page 1\" bright, with three cute round robot mascots holding magnifying glasses; \"Page 2\" dark and dusty, with a cobweb, a small skull and a bone.",
  "character": "mascot"
}
```

## Reaction look (`"look": "reaction"`)

The loud look of Spanish-language reaction and curiosity channels (the "25 COSAS QUE NO SABÍAS" family): it wins on a busy, young, mobile home feed, and it's the opposite of our calm `dark` templates, so it's a good C to test against them. It's a `generated` variant with `"look": "reaction"`: the picture gets the look's prompt (thumb-image.mjs › `REACTION_STYLE`, or `REACTION_CHARACTER_STYLE` with a character and no photo), and the headline is drawn slanted, heavier, with the punchline in yellow letters on a red brush stroke. We borrow the structure, never a channel's face, art or wording.

| What                 | How it's built                                                                                                                                                                                                            | In our spec                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Wording**          | 3–7 words, ALL CAPS, stacked in 2–4 lines of different sizes: a **number** or a **superlative** carries it ("25", "1.000.000.000", "MÁS RICAS", "MÁS TACAÑAS"), the rest is the small set-up and tail ("…DEL MUNDO")      | `text` with `\n` per line; `highlight` = the number or superlative (drawn biggest, yellow on red)                |
| **Still a claim**    | the reference teases ("¿QUÉ PASARÁ…?", "25 COSAS QUE NO SABÍAS"); we keep the number and the superlative but make it a fact the video proves                                                                              | "LA IA FALLA 3 DE 10", "LA MÁS BARATA GANA", "25 ERRORES QUE PAGAS"; a question only on `curiosity`, as anywhere |
| **Format**           | face on one side (~40%, usually right), headline on the other, the topic object behind or under the headline; the text block tilts up a few degrees                                                                       | `textSide: "left"` (the face goes right); on a cover the headline is on top and the face under it                |
| **Face**             | the presenter close up, one exaggerated reaction: hand on the cheek + O mouth (shock), hand on the chin (thinking), jaw dropped; the same cap or glasses in every video, as a brand                                       | `image.photo` (their photo, with their OK); else `"character": "mascot"` (the ghost does the same faces)         |
| **Imagery**          | the topic as giant, glossy, hyper-real objects (a giant tomato, combat rations, a pile of coins, a black hole), cut out with a white sticker outline; 1–2 thick red curved arrows at the key one; a big "?" for a mystery | name the objects and the arrow's target in `image.prompt`; at most 4 objects, or nothing reads                   |
| **Colour and light** | saturated red (or electric blue) with a radial glow behind the subject and a dark vignette; HDR, punchy, everything looks composited                                                                                      | the look's prompt does it; `dark`/`light` themes don't apply                                                     |
| **Extras**           | an emoji (🤯), "???", a verified-badge-style name tag, a diagonal red slash between two scenes                                                                                                                            | at most one extra; drawn by the model only as part of the scene (no text but short quoted labels)                |

- **What we don't copy**: real people's faces other than the presenter (the reference puts billionaires and celebrities in; we draw them as generic figures or leave them out), another channel's catchphrase as the headline, and brand logos as decoration (Rules).
- **Where it fits**: `news`, `desire`, `fear` and `curiosity` angles, lists ("N things…"), comparisons and experiments ("I tested…"); viewer level 0–2. For a level 4–5 or developer audience, keep it for C only: it can read as clickbait to them.
- **On a Short's cover** it works the same, tall: headline on top, the reacting face and the giant object under it.
- **No OpenAI key? Leave `image` out.** The template then draws the look from the skill's own vector art, free: the red sunburst glow, the ghost big and reacting (`mascot`: `shock` by default, `shrug`, `wave`, `neutral`), 1–3 `objects` (doodle names from `assets/doodles.js`: `camera`, `warning`, `question`, `checklist`, `browser`, `trash`, `sheet`, `book`, `clock`, `magnifier`…) as white-outlined stickers, and a red arrow at the first object. It's flatter than a generated picture, but never an empty background; a generated C still beats it when the key is there.

```json
{
  "angle": "curiosity",
  "layout": "generated",
  "look": "reaction",
  "text": "LA IA FALLA\n3 DE 10\nPREGUNTAS",
  "highlight": "3 DE 10",
  "claim": "In our test ChatGPT got 3 of 10 everyday questions wrong; shown in IDEA 1 at 2:10",
  "textSide": "left",
  "image": {
    "prompt": "On the right, the character with both hands on its cheeks and an O-shaped mouth, shocked. On the left behind the headline area, low and small: a giant glossy phone showing a chat with a red cross, and a big red question mark; one thick red curved arrow points at the phone.",
    "character": "mascot"
  }
}
```

## Rules (both variants)

- **Readable at 168×94** (the sidebar size). The renderer's `compare.png` shows both at 640, 360 and 168 px wide: read it and drop anything you can't read at the smallest.
- **≤ 4 words of headline** (5 hard max), **stated as a claim** (Say the claim); a `generated` joke sentence is the exception (≤ 15, its punchline highlighted), and the More layouts have their own limits (the table there: `number` and `minimal` take a few more, `cinematic`, `redacted` and `tier` fewer). The thumbnail doesn't repeat the title; it adds to it. Title "I tested 5 ways to stop ChatGPT making things up" → thumbnail "IT LIED. TWICE."
- One focal point. One highlight (amber block) on the word that carries the tension; at most one `underline` besides it.
- High contrast: `dark` theme (navy) by default; `light` (lilac) for a variant that should stand out on a dark feed.
- **Keep the bottom-right corner empty**: YouTube puts the video length there. The renderer warns if text lands in it.
- Brand is light-touch: the logo tile sits in the top-left corner (`logo: false` to hide it). No URL on the thumbnail.
- Faces: a real photo of the presenter outperforms a drawing, but there's none until the user sends one. Use a background-removed PNG cutout (`photo`). Without it, the ghost mascot stands in (`mascot`; on a `generated` variant, `image.character: "mascot"`), and say so when delivering.
- Nothing misleading: the chat bubbles in a `chat` thumbnail show text that happens in the video.
- **Another company's logo only when the video is about that product** (it names what the viewer searched for: "Google", "ChatGPT"): the user supplies the file (`[name]` token, `thumbs/logos/`), it stays small, and nothing suggests a partnership or endorsement. Never a logo as decoration.
- No real person's face other than the presenter.

## Vertical covers (Shorts)

The same renderer makes a Short's cover at 1080×1920 when the spec has `"format": "short"` (or the Short's `style.json` does, or `--vertical`): `cover-A.png`, `cover-B.png` (and `cover-C.png`) and a `compare.png` that shows each on the Shorts shelf, in a 3:4 profile-grid crop and small. Layouts `bold`, `question`, `title`, `mood`, `card`, `generated` and the ten More layouts (each has its own cover arrangement: text in the top part, the visual under it); text inside x 60–1020, y 240–1540 (exit 2 otherwise). There's no A/B test for Shorts, so the user picks one: `--pick A` copies it to `cover.png`.

A **`generated` cover** (variant C with an OpenAI key) works as on a thumbnail, with three differences: the picture is tall (864×1536, `gen-images.mjs <the Short's folder> --thumbs` reads `cover/spec.json` and saves `cover/gen/<hash>.png`), the headline always goes on top (`textSide` is ignored) with the subject in the band from 45% to 80% of the height, and the sentence is shorter (aim ≤ 10 words, 15 max): it's read on a phone shelf and a profile grid. Rules for the cover: shorts playbook › Cover.

## Spec

`thumbs/spec.json`:

```json
{
  "title": "Why ChatGPT can't count letters (and 4 fixes)",
  "hypothesis": "A bets on curiosity (an odd claim), B bets on proof (showing the failure)",
  "variants": {
    "A": {
      "angle": "curiosity",
      "layout": "bold",
      "text": "IT CAN'T\nCOUNT",
      "claim": "ChatGPT miscounts letters because it reads tokens, not letters; shown in IDEA 1",
      "highlight": "COUNT",
      "sticker": "4 fixes",
      "mascot": "shrug",
      "theme": "dark"
    },
    "B": {
      "angle": "proof",
      "layout": "chat",
      "text": "WRONG",
      "claim": "Asked for the r's in strawberry, it answers 2; the real chat in the HOOK",
      "chat": [
        { "role": "user", "text": "How many r's in strawberry?" },
        { "role": "ai", "text": "There are 2 r's.", "mark": "wrong" }
      ],
      "theme": "dark"
    }
  }
}
```

The compare sheet puts the channel's name under the title, as YouTube does: always the configured channel for the video's language (the config and `channel.md`), never one typed into the spec (a `"channel"` field is ignored with a warning).

| Field            | Layouts                      | Notes                                                                                                                                                                                                                                                      |
| ---------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `claim`          | all                          | the full sentence the headline asserts and where the video proves it (Say the claim); not rendered, checked by `claims.mjs`                                                                                                                                |
| `angle`          | all                          | the messaging angle (`explain` · `desire` · `fear` · `curiosity` · `proof` · `contrarian` · `identity` · `news` · `joke`); a note for the test, the renderer ignores it                                                                                    |
| `layout`         | all                          | `bold` · `versus` · `chat` · `question` · `title` · `mood` · `card` (Feed layouts above) · `generated` (Generated thumbnails) · `number` · `split` · `proof` · `redacted` · `news` · `minimal` · `cinematic` · `meme` · `tier` · `notebook` (More layouts) |
| `text`           | all                          | the headline; `\n` picks the break. Auto-sized from 168 px down to 84 px, then it's an overflow                                                                                                                                                            |
| `highlight`      | all                          | exact substring of `text` that gets the amber block                                                                                                                                                                                                        |
| `underline`      | all                          | exact substring of `text` underlined in the accent colour (one twist word; optional)                                                                                                                                                                       |
| `[name]` in text | all                          | the logo `logos/<name>.svg\|png` next to the spec, inline at cap height; only for a product the video is about (Rules)                                                                                                                                     |
| `image`          | `generated`                  | `{ "prompt": "the scene", "photo": "me.png"?, "character": "mascot"                                                                                                                                                                                        | "hero.png"?, "style": "…"? }`(made by`gen-images.mjs --thumbs`) or `{ "src": "picture.png" }` (used as it is) |
| `objects`        | `generated`                  | `look: "reaction"` with no `image` only: 1–3 doodle names drawn as stickers around the ghost, the first one under the red arrow (Reaction look)                                                                                                            |
| `look`           | `generated`                  | `reaction`: the loud reaction look for the picture and the headline (Reaction look); omit for the default look                                                                                                                                             |
| `textSide`       | `generated`                  | `right` (default) · `left` · `top`: where the picture stays empty and the headline goes; always `top` on a Short's cover                                                                                                                                   |
| `sticker`        | all                          | small rotated amber tag, ≤ 14 chars ("4 fixes", "TESTED", "2026")                                                                                                                                                                                          |
| `theme`          | all                          | `dark` (default) or `light`                                                                                                                                                                                                                                |
| `logo`           | all                          | `false` hides the corner logo                                                                                                                                                                                                                              |
| `photo`          | `bold`, feed                 | path (relative to the spec) to the presenter cutout PNG; takes the right side                                                                                                                                                                              |
| `mascot`         | `bold`, `chat`, More layouts | `neutral` · `shrug` · `shock` · `wave` · `none` (default `neutral` when there's no photo)                                                                                                                                                                  |
| `doodle`         | `bold`, `chat`, More layouts | a Paint doodle instead of the ghost (any name from `assets/doodles.js`, e.g. `camera`, `button`); the paint look turns on by itself when the video's style has `texture: paint`                                                                            |
| `scene`          | feed layouts                 | `{ "bg": "night", "cast": ["robot:think"], "props": ["laptop"] }`, as on a `scene` slide (video playbook): backgrounds, `ghost` / `person` / `robot` in 9 poses, props                                                                                     |
| `tag`            | `title`, `cinematic`         | the small line under the title, ≤ 24 chars (≤ 32 on `cinematic`)                                                                                                                                                                                           |
| `left` / `right` | `versus`                     | `{ "label": "Before", "lines": ["…"], "mark": "wrong" }` / same with `"right"`; ≤ 3 short lines                                                                                                                                                            |
| `number`         | `number`                     | the figure, ≤ 4 characters reads best ("90%", "3×"); a trailing unit is drawn smaller                                                                                                                                                                      |
| `left` / `right` | `split`                      | `{ "label": "A mano", "object": "clock", "mark": "wrong" }`; `object` is a doodle name, `mark` defaults to ✕ left and ✓ right (`null` for none)                                                                                                            |
| `circle`         | `proof`                      | exact substring of one bubble, circled in red and highlighted; ≤ 20 characters (it never wraps)                                                                                                                                                            |
| `doc`            | `redacted`                   | `{ "title": "Contrato — confidencial", "lines": ["DNI: 12345678Z", "…"] }`: the value after `:` is drawn as a black bar; ≤ 6 lines                                                                                                                         |
| `bar` / `ticker` | `news`                       | the red label (default "Última hora" in Spanish, "Breaking" otherwise) / the white line along the bottom                                                                                                                                                   |
| `kicker`         | `minimal`                    | the small mono label over the headline ("MCP")                                                                                                                                                                                                             |
| `panels`         | `meme`                       | exactly 2 `{ "text": "Programar\n3 meses", "mark"?, "mascot"? }`: the first is the old way (struck out, grey ghost)                                                                                                                                        |
| `rows`           | `tier`                       | 2–4 `{ "label": "Difícil", "value": "Opus", "color"? }`, best first                                                                                                                                                                                        |
| `steps` / `note` | `notebook`                   | 1–3 handwritten steps of ≤ 5 words / a red note, ≤ 18 chars                                                                                                                                                                                                |
| `gallery`        | the spec                     | `true` (or `--gallery`): the gallery round, `gallery/gallery.png` instead of `compare.png` (Gallery round)                                                                                                                                                 |
| `chat`           | `chat`                       | 1–3 bubbles `{ "role": "user"                                                                                                                                                                                                                              | "ai", "text": "…", "mark": "wrong"                                                                            | "right"? }`, ≤ 70 chars each |

Exit code 2 = something overflows or the headline is over 5 words: shorten and re-run. Don't force a smaller font.
