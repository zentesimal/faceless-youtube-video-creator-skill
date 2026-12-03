# Thumbnail playbook (two variants for A/B testing)

Every video ships with **two thumbnails, A and B**, for YouTube Studio's _Test & compare_ (it splits impressions between up to three thumbnails and picks the one with the most watch time). Rendered locally by `scripts/render-thumbnails.mjs` from `thumbs/spec.json`.

## Review rounds (polishing with the user)

The user sees A and B before delivery and approves each one or gives feedback on it (SKILL.md › §7 › Review with the user). To turn feedback into spec edits:

| They say…                    | Try                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| "doesn't pop" / "too flat"   | `light` theme against the dark feed, highlight on a shorter word, a bigger character (fewer props)      |
| "too busy" / "too much"      | drop the `sticker`, cut props or cast to one, fewer headline words                                      |
| "I don't get it" / "unclear" | say the claim plainly (`explain` angle: what is true about the thing), or a picture that shows it       |
| "boring" / "generic"         | a sharper angle (`fear`, `contrarian`, `curiosity`) or the `proof` layout with the real artifact        |
| "too clickbait"              | `explain` or `proof`; the headline only promises what the video delivers                                |
| "the words are wrong"        | redraft 3 headlines from the same angle, pick the strongest; keep the highlight on the tension word     |
| "too soft" / "not direct"    | turn it into a flat statement of the claim: subject + verb + the number or result, no question mark     |
| "funnier" / "forgettable"    | the `joke` angle on a `generated` variant: the claim made literal as a picture (Make the claim literal) |
| "no face" / "use the mascot" | `"character": "mascot"` on a `generated` variant: the mascot reacts and points instead of the presenter |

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
- **No topic labels** (how / why / what / guide…; cómo / por qué / qué / guía…): the title names the topic; the thumbnail says what's true about it.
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

- **Read the promise in `brief.md`** and write one claim per angle (9 lines, a minute's work: each a statement the script proves), in the video's language and at the viewer level. Pick the two strongest, from **different** rows. Good default pairs: `explain` vs `desire` (clarity or payoff?), `desire` vs `fear` (gain or loss?), `curiosity` vs `proof` (question or evidence?). For low viewer levels (0–2) keep one variant `explain` unless the title already explains it; beginners click what they understand (and an `explain` claim is still a claim: "IT ONLY GUESSES", not "WHAT IS AI").
- **Words and image must pull the same way.** A `fear` headline over a smiling, bright scene sends mixed signals; a `desire` headline over a ✕ does too. The character's pose follows the angle (`desire` → `cheer` or `wave`, `fear` → `shock` or `sad`, `curiosity` → `think` or `shrug`, `explain` → `neutral` or `point`, `joke` → `point` or `cheer`; the `mascot` field has `neutral` · `shrug` · `shock` · `wave`, a `scene` cast has all nine poses).
- **Don't over-promise.** `desire` and `fear` must be paid off in the video (the script delivers that outcome or names that mistake); `news` must be actually new; `proof` shows what really happens on screen.
- **Same title, different angle.** The title stays fixed in the test, so the thumbnail angle shouldn't repeat it: if the title is `explain`, an `explain` thumbnail wastes the space; prefer `desire`, `fear` or `curiosity` against it.
- Write the angle in each variant (`"angle": "fear"`, ignored by the renderer) and in the `hypothesis`: "A bets on desire (the better result), B bets on fear (the mistake to avoid)". When Test & compare picks a winner, record it with its angle in the topic sheet's `thumbnail_winner` (`A (desire)`), so the channel learns which angles work for its audience and starts the next test from the winner.
- A third variant (`"C"`) is a good place to try an angle the channel hasn't tested yet.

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

## Generated thumbnails (`generated` layout)

The example above as a layout: the OpenAI Image API makes the **picture** (presenter, metaphor, proof on a screen, with one side left empty), and the renderer draws the **headline** on it in big outlined caps, so the words stay spelled right, can change without paying for a new picture, and still go through every check.

- **When**: the video is in OpenAI mode (the user already pays for pictures), or the user has a picture of their own (`image.src`, e.g. made in ChatGPT). Good as variant B or C against a template A: the hypothesis is "A bets on the short claim, B bets on the joke".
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

## Rules (both variants)

- **Readable at 168×94** (the sidebar size). The renderer's `compare.png` shows both at 640, 360 and 168 px wide: read it and drop anything you can't read at the smallest.
- **≤ 4 words of headline** (5 hard max), **stated as a claim** (Say the claim); a `generated` joke sentence is the exception (≤ 15, its punchline highlighted). The thumbnail doesn't repeat the title; it adds to it. Title "I tested 5 ways to stop ChatGPT making things up" → thumbnail "IT LIED. TWICE."
- One focal point. One highlight (amber block) on the word that carries the tension; at most one `underline` besides it.
- High contrast: `dark` theme (navy) by default; `light` (lilac) for a variant that should stand out on a dark feed.
- **Keep the bottom-right corner empty**: YouTube puts the video length there. The renderer warns if text lands in it.
- Brand is light-touch: the logo tile sits in the top-left corner (`logo: false` to hide it). No URL on the thumbnail.
- Faces: a real photo of the presenter outperforms a drawing, but there's none until the user sends one. Use a background-removed PNG cutout (`photo`). Without it, the ghost mascot stands in (`mascot`; on a `generated` variant, `image.character: "mascot"`), and say so when delivering.
- Nothing misleading: the chat bubbles in a `chat` thumbnail show text that happens in the video.
- **Another company's logo only when the video is about that product** (it names what the viewer searched for: "Google", "ChatGPT"): the user supplies the file (`[name]` token, `thumbs/logos/`), it stays small, and nothing suggests a partnership or endorsement. Never a logo as decoration.
- No real person's face other than the presenter.

## Vertical covers (Shorts)

The same renderer makes a Short's cover at 1080×1920 when the spec has `"format": "short"` (or the Short's `style.json` does, or `--vertical`): `cover-A.png`, `cover-B.png` and a `compare.png` that shows each on the Shorts shelf, in a 3:4 profile-grid crop and small. Layouts `bold`, `question`, `title`, `mood`, `card`; text inside x 60–1020, y 240–1540 (exit 2 otherwise). There's no A/B test for Shorts, so the user picks one: `--pick A` copies it to `cover.png`. Rules for the cover: shorts playbook › Cover.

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

| Field            | Layouts        | Notes                                                                                                                                                                           |
| ---------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `claim`          | all            | the full sentence the headline asserts and where the video proves it (Say the claim); not rendered, checked by `claims.mjs`                                                     |
| `angle`          | all            | the messaging angle (`explain` · `desire` · `fear` · `curiosity` · `proof` · `contrarian` · `identity` · `news` · `joke`); a note for the test, the renderer ignores it         |
| `layout`         | all            | `bold` · `versus` · `chat` · `question` · `title` · `mood` · `card` (Feed layouts above) · `generated` (Generated thumbnails)                                                   |
| `text`           | all            | the headline; `\n` picks the break. Auto-sized from 168 px down to 84 px, then it's an overflow                                                                                 |
| `highlight`      | all            | exact substring of `text` that gets the amber block                                                                                                                             |
| `underline`      | all            | exact substring of `text` underlined in the accent colour (one twist word; optional)                                                                                            |
| `[name]` in text | all            | the logo `logos/<name>.svg\|png` next to the spec, inline at cap height; only for a product the video is about (Rules)                                                          |
| `image`          | `generated`    | `{ "prompt": "the scene", "photo": "me.png"?, "character": "mascot"                                                                                                             | "hero.png"?, "style": "…"? }`(made by`gen-images.mjs --thumbs`) or `{ "src": "picture.png" }` (used as it is) |
| `textSide`       | `generated`    | `right` (default) · `left` · `top`: where the picture stays empty and the headline goes                                                                                         |
| `sticker`        | all            | small rotated amber tag, ≤ 14 chars ("4 fixes", "TESTED", "2026")                                                                                                               |
| `theme`          | all            | `dark` (default) or `light`                                                                                                                                                     |
| `logo`           | all            | `false` hides the corner logo                                                                                                                                                   |
| `photo`          | `bold`, feed   | path (relative to the spec) to the presenter cutout PNG; takes the right side                                                                                                   |
| `mascot`         | `bold`, `chat` | `neutral` · `shrug` · `shock` · `wave` · `none` (default `neutral` when there's no photo)                                                                                       |
| `doodle`         | `bold`, `chat` | a Paint doodle instead of the ghost (any name from `assets/doodles.js`, e.g. `camera`, `button`); the paint look turns on by itself when the video's style has `texture: paint` |
| `scene`          | feed layouts   | `{ "bg": "night", "cast": ["robot:think"], "props": ["laptop"] }`, as on a `scene` slide (video playbook): backgrounds, `ghost` / `person` / `robot` in 9 poses, props          |
| `tag`            | `title`        | the small line under the title, ≤ 24 chars                                                                                                                                      |
| `left` / `right` | `versus`       | `{ "label": "Before", "lines": ["…"], "mark": "wrong" }` / same with `"right"`; ≤ 3 short lines                                                                                 |
| `chat`           | `chat`         | 1–3 bubbles `{ "role": "user"                                                                                                                                                   | "ai", "text": "…", "mark": "wrong"                                                                            | "right"? }`, ≤ 70 chars each |

Exit code 2 = something overflows or the headline is over 5 words: shorten and re-run. Don't force a smaller font.
