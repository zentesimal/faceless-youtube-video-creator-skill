---
name: faceless-youtube-video-creator
description: >-
  Makes a finished 8–20 minute faceless YouTube video, locally: proposes every setting in one settings summary you confirm or change
  (from your request, saved profiles or "same as last time", with an autonomy level: checkpoints,
  autopilot or hands-on): how technical the viewer is (level 0–5: shorter and plainer with everyday
  comparisons at 0, deeper and more technical at 5; or a solo-developer
  audience, with code, terminal and costs on screen), then the
  topic (typed, or picked from your topic sheet CSV), the length, the language
  (English or Spanish) and whether to research it first (findings with a numbered source list you approve), or finds
  a topic in a keyword CSV or audience notes, or starts from a blog post, web page, doc, PDF or
  transcript you give it (yours: its pictures reused and a link back; someone else's: retold and
  credited); shows you the outline (the ideas in order, the proof for
  each, where the mid hook goes) to approve or change before writing the script in
  a proven structure (hook, intro, ideas, mid hook, summary, outro) with
  subscribe asks and an emotional arc the voice acts out (intrigue, suspense,
  surprise) built in, renders slides with an AI voiceover (free Kokoro
  voice, or an OpenAI voice that acts the script: asked per video), or a generated illustration for every sentence (Story
  teller mode), optional animations and illustrated scenes (a mascot, people, robots,
  backgrounds), an optional overload pace (a new visual every 1–2 s, stickers, chips and meters popping
  in at a word, a meter pinned across the cuts), optional karaoke or chunk captions, sound effects and
  a music bed (each off unless you pick it), product screens (real screenshots it captures from public pages or
  logged-in apps, or reuses, animated like a demo: zoom into an option, spotlight,
  a cursor clicks, the real result appears; or a labelled UI recreated in the
  video's style), subtitles and real chapter times, writes titles and the
  description (or, in the title-model mode with a TypeSafe key, first measures which title and opening
  features go with outlier views in the niche for that viewer and topic, and ranks a battery of titles against it), and renders two thumbnails for YouTube's Test & compare (plus a
  third, C, drawn by the OpenAI Image API when a key is there; first a gallery of
  the claim in 6–8 layouts to pick from), shows them and re-renders them from
  your feedback until you approve them; once
  the video is approved, makes 3 vertical YouTube Shorts from it (re-rendered
  at 1080×1920 in the same look and voice, with burned-in captions), each with
  a click-driving cover image (two angles, plus a generated C with an OpenAI key; you pick one). Optionally,
  with a Zernio key and your yes to each plan, schedules the video and then its Shorts on YouTube, TikTok and
  Instagram. Renders the first 30 seconds as a preview to
  iterate on before the full render. On demand, scans your niche for what's viral on YouTube
  (Shorts and long, from a watchlist of keywords and channels: outliers against their own
  channel, what's new or accelerating since the last scan), reads the top ones, adds the
  ideas you pick to your topic sheet and proposes playbook changes (hooks, titles,
  thumbnails, Shorts, pace) to apply when you approve them. On demand, reviews your own
  channel: with Zernio (or a YouTube connector, key or Studio export) finds your champions (the
  videos and Shorts that beat your own median), joins each to the settings it was made with,
  compares them with your niche (a connector such as Manifold), published benchmark ranges, your
  ICPs and target keywords, fills the topic sheet's 30-day columns and proposes changes to
  content, settings, imagery and packaging to apply when you approve them. First
  run asks a few questions (channel, topic area, look) and saves them in
  faceless-youtube.config.json. Use when someone asks for a YouTube video, a
  faceless or long-form video, a video from a blog post, article, web page, doc, PDF or transcript, a video script, video ideas from a CSV or
  keyword list, YouTube (A/B) thumbnails, Shorts (or a Short's cover) from one of their long
  videos, product screenshots and UI walkthrough animations inside such a video, scheduling or publishing a
  finished video and its Shorts (Zernio), or what's trending or viral
  in their niche on YouTube (a trend scan, watching competitors' videos, ideas from what's working), even if
  they don't say "skill".
---

# Faceless YouTube video creator (8–20 min)

Turns "make a YouTube video about X" (or "…from this CSV") into a finished, uploadable video: a topic with evidence, a script, **an MP4 of slides with an AI voiceover reading that script** (the topic, length, language, look, pace and voice chosen at the start), subtitles, the packaging (titles, description, real chapter times) and two thumbnails to A/B test. Everything renders on this machine. **It never uploads to YouTube**, unless you turn on Zernio (`"publish": "zernio"`, optional): then, once you say yes to the plan, it schedules the video and its Shorts on YouTube, TikTok and Instagram (§8b, §9b).

| Setting            | Default                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Channel            | from `faceless-youtube.config.json` + the project's `channel/` kit (brief, logo, avatar; written by first-run setup, §0)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Look               | **in the settings summary (§1a)**: a preset folder in `styles/` (`clean` with your palette and logo, `paint-explainer`, …) or a new look from an inspiration folder                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Pace               | **in the settings summary (§1a)**: 1–6 (2 = still slides, cuts; 5 = a visual every few seconds, motion, crossfades; 6 = overload: a new visual every 1.5–2.5 s, hard cuts with a punch-in, a sentence voiced straight across its slides)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Free or paid       | **in the settings summary (§1a)**: free and local (Kokoro voice, vector scenes), OpenAI (a voice that acts the tones, generated illustrations), or an ElevenLabs voice (the most natural, acts the tones with audio tags) with or without OpenAI illustrations; `providers.mjs` says which keys are there and whether they work; saved as `voice` and `illustrations`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Mode               | **in the settings summary (§1a)**: `slides` (the default: the key line, lists, diagrams and proof on slides) or `storyteller` (Story teller: a generated illustration for every sentence, about 100–250 pictures for 8–20 min; needs generated illustrations); saved as `mode`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Pictures           | **in the settings summary (§1a)**: `day` (light backgrounds and daylight scenes; the look's `imageStyleDay` when it has one) or `dark` (the look as it is, night and moody light allowed); saved as `imageMode`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Voice              | **proposed in the settings summary (§1a), confirmed at the 30-second preview (§5b)**, with samples of the video's hook in its language: free Kokoro `af_heart` · `af_bella` · `am_michael` (Spanish: `ef_dora` · `em_alex`), or OpenAI `openai:coral` · `openai:sage` · `openai:onyx` (any language) when §1b's first answer includes the OpenAI voice, or 3 narrators from the user's ElevenLabs library (`elevenlabs:<voice id>`, model `eleven_v4`) when it's ElevenLabs; speed 0.92 (cloud voices 1.1)                                                                                                                                                                                                                                                                                  |
| Extras             | **proposed in the settings summary (§1a), confirmed at the 30-second preview (§5b)**: animations "when suitable" (recommended) or still slides; and five that are **off unless the user picks them** (a look never turns them on): burned-in captions (`captions`: `auto` = chunks in a Short, none in a long video · `chunk` · `karaoke`, word by word with `**emphasis**` boxed · `pill`, word by word popping in, the spoken word in an accent pill · `off`), sound effects (`sfx`: `off` · `light` · `on`), a music bed (`music`: `off` or a file the user gives), a progress stepper (`steps`: `off` · `auto`, one chip per idea pinned at the top of a long video) and a sidekick (`sidekick`: `off` · `on` = the look's mascot · `ghost` · `person` · `robot`, reacting in a corner) |
| Product screens    | optional, when an idea's proof is a product or a page (§3, §5a): real screenshots captured by `capture-screens.mjs` (public pages, logged-in apps with a saved session, images from docs, your own files) on `screen` slides that zoom, spotlight, click and show the real after-state; or a `mock` (UI recreated in the look, always labelled, never proof)                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Pictures           | `scene` slides (vector: the mascot, person, robot, 8 backgrounds + 3 layered worlds, props) in every look; free, no network; camera, particles and map marks with animations on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Overlays           | optional, per cue, in long videos and Shorts alike: `over` (a sticker, chip, card, meter, stepper or character that pops over the slide at a word of its voiceover) and `pin` (one that stays on screen across slides, e.g. a credits meter that fills when the story says so, or a `steps` row that ticks off a list, until `unpin`); a `meter` layout for bars on a slide; a `grid` layout (a wall of cards that pulls the few that matter into focus) and a `versus` layout (two sides animated side by side, the winner lit); video playbook › Overlays and pins, Layouts                                                                                                                                                                                                               |
| Viewer level       | **in the settings summary (§1a)**: how technical the target viewer is, 0–5 (0 never used the topic's tools … 2 everyday user … 5 expert), or the developer audience (`"audience": "developer"` + a level, 4 by default); saved as `level`; sets the recommended length, the vocabulary, the comparisons and the depth (script playbook › Viewer level)                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Click-bait level   | **in the settings summary (§1a)**: how hard titles and thumbnails sell, 0–5: 0 informational ("What is prompt caching?") … 3 curious, the default ("The one setting that halves your prompt bill") … 5 clickbait ("The tip that will make you save money with your prompts!"); saved as `clickbait`, the config's `video.clickbait` changes the default; script playbook › Titles, thumbnail playbook › How to use it                                                                                                                                                                                                                                                                                                                                                                       |
| Title mode         | **asked once at first-run setup (§0), changeable per video (§1a)**: `default` (the script playbook's title rules) or `model` (recommended with a `TYPESAFE_API_KEY`: before the brief, a decision model of the niche's titles and openings for this viewer and topic, saved in `$W/analysis/` and reused; then a ranked battery of titles; [`references/title-model-playbook.md`](references/title-model-playbook.md)); saved as `titles`, the config's `video.titles` is the default; without the key it falls back to `default`                                                                                                                                                                                                                                                           |
| Length             | **in the settings summary (§1a)**: 8–20 min, recommended from the viewer level (8–10 at 0–1, 10–12 at 2, 15 at 3–4, 18–20 at 5); 2–3 ideas at 8–9, 3–4 at 10–13, 4–5 from 14; saved as `minutes`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Topic              | **in the settings summary (§1a)**: typed, or picked from the topic sheet (`paths.topics`); or brainstormed from a CSV they give (§2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Competition check  | **off unless picked (§1a)**: `competition: on` checks who owns each finalist's search results before the topic is picked (`competition.mjs`: the channels behind the top 5 results; `owned` → a narrower question), §2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Language           | **in the settings summary (§1a)**: English or Spanish (`identity.language` recommended); saved as `language`; sets script, slides, voices, packaging, thumbnails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Thumbnails         | a gallery of 6–8 free layouts first, then 2 variants, A and B, one hypothesis between them, **plus C, a `generated` picture by the OpenAI Image API, whenever an OpenAI key is found** (`generatedThumbs` in style.json; Test & compare takes 3); `dark` theme; story look = its palette, no logo, no mascot; optional preferred styles (`thumbs.prefer`, `thumbs.avoid`: the layouts and angles to pick first and to leave out; the config's `video.thumbs`, a profile or `--set`, §7)                                                                                                                                                                                                                                                                                                     |
| Format             | **slides + AI voiceover**; "I'll record it myself" → script + packaging only, skip §1b's pace/voice and §5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Face on thumbnails | the mascot (brand look) until the user gives a background-removed PNG (`photo`), or a photo as the likeness reference for a `generated` variant (`image.photo`); on a `generated` variant the mascot can act the joke instead (`image.character: "mascot"`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Setup              | **one settings summary before any research or script** (§1a): `setup.mjs propose` fills every setting from the request, a profile, the last video and recommendations, the user confirms it, changes a few or answers every question (§1b); `script-stats.mjs` fails a script whose `style.json` lacks the answers                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Autonomy           | **asked with the summary**: `checkpoints` (recommended: stops at research, the outline, the 30-second preview, thumbnails), `autopilot` (stops only before extra spend and at the end) or `hands-on` (every question); saved as `autonomy`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Profiles           | named settings to reuse (`setup.mjs save <name> $W`, `--profile <name>`; one named `default` applies by itself) and "same as last time" (`--last`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Playlist           | optional: the playlist the video goes in, `playlist` (a key from the config's `"playlists"`, a playlist ID, or `none`); a playlist whose `profiles` lists the profile in use proposes itself, so a series lands in its playlist without asking (`setup.mjs playlists` lists them). Never on a Short. With one, `youtube.json` carries it, the description gets a "more episodes" line and the end screen points to it (§6); Zernio adds the video to it (§8b)                                                                                                                                                                                                                                                                                                                               |
| Source             | optional (§2c): a blog post, web page, doc, PDF or transcript the video is made from; `source.mjs fetch` reads it into `$W/source/` (clean text and a map), and the summary takes its title as the topic and its recommended length; `sourceOwner` (`own` or `third-party`, asked) decides what is reused, linked and credited                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Outline            | **approved before the script** (§3b): the brief's `## Outline` (promise, hook, the ideas in order with their proof and catch, where the mid hook goes, the summary form), shown with `outline.mjs show` and recorded with `outline.mjs approve`; `script-stats.mjs` fails a script whose outline is still pending (not in autopilot)                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Preview            | **the first 30 seconds, before the full render** (§5b): `render-video.mjs $W --first` → `out/first-30s.mp4`, voiced and filmed as in the full render (cached, so nothing is bought twice); the user approves or changes voice, look, pace, animations, script                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Delivery           | `> TONE <name>` before a spoken line (intrigue, suspense, surprise, excited, serious, warm, playful; about 10–30 % of lines): a held pause, its own speed and pauses; paid voices also act it; `"expressive"` in `style.json` scales it (0 = off, 1.5 = dramatic)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Comment ask        | **off unless picked (§1a)**: `commentAsk: on` puts one spoken question viewers answer from their own experience at the end of the idea it is about (`> COMMENT`, shown on screen with an `over` card), and the pinned comment repeats it; in a Short, the last line of the `[PAYOFF]`; script playbook › Comment ask                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Shorts             | **3 per long video, after approval** (§9): the user picks from 5 moments; 1080×1920, 30–45 s, same look and voice, captions burned in, `[HOOK] [PAYOFF] [LOOP]`, a cover each (A/B by angle, plus a `generated` C with an OpenAI key; the user picks 1), Reels and TikTok captions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Publish            | **in the settings summary (§1a)**: `manual` (the default: the user uploads, §8) or `zernio` (with a `ZERNIO_API_KEY`: schedules the long video, then its Shorts `shortsSchedule` after it, `"+2d,+4d,+6d"`, on YouTube, TikTok and Instagram, each only after the user says yes to that plan; §8b, §9b, [`references/zernio.md`](references/zernio.md)); saved as `publish`. Posts on one network are kept apart by the spacing rule (by default YouTube ≥ 20 h and 1 a day, TikTok ≥ 8 h and 2 a day, Instagram ≥ 20 h and 1 a day, counting the profile's other posts; the config's `publish.spacing`). With it, `uploadSubtitles` (off by default) also sends each video's subtitle file to YouTube as a caption track                                                                   |
| Beats              | 3× the normal pause (≈ 0.6 s) after the hook, wow lines (`> BEAT`) and every section's conclusion; `"beat": 0` in `style.json` turns them off                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

Terms: `$SKILL` = `${CLAUDE_SKILL_DIR}` (this skill's folder). The **project** is the folder holding `faceless-youtube.config.json` (the user's working folder). `<workspace>` = the config's `paths.workspace` (default `./videos/`). `$W` = `<workspace>/<YYYY-MM-DD>-<slug>/` (one folder per video). The settings confirmed in §1a live in `$W/style.json` (written by `setup.mjs`); every renderer reads them from there, on top of the config.

Read before writing:

- the project's **channel kit**, `channel/` (`paths.kit`): `channel.md` (`paths.channel`; template: [`references/channel.example.md`](references/channel.example.md)): what the channel is about, pillars, the channel reminder lines and subscribe asks, description footer, **the single source for reminders**; `logo.*` and `avatar.*` (used when the config names none); `banner.png`, `watermark.png` and `youtube-settings.md` (template: [`references/youtube-settings.example.md`](references/youtube-settings.example.md)) for YouTube Studio.
- [`references/script-playbook.md`](references/script-playbook.md): structure, timing, the five beats inside every idea, voice, honesty rules, and the `script.md` format the checker reads.
- [`references/video-playbook.md`](references/video-playbook.md): how `> SLIDE` cues attach slides to the script, the layouts, pictures, animation, the rules (real artifacts only, ≤ 20 s a slide), the voice, the render.
- [`references/video-ideas.example.csv`](references/video-ideas.example.csv): 12 example video ideas laid out in the script structure, with titles and thumbnail angles; a model for the brief.
- [`references/thumbnail-playbook.md`](references/thumbnail-playbook.md): the messaging angles (explain, desire, fear, curiosity…), how A and B differ, readability rules, the spec.
- [`references/trends-playbook.md`](references/trends-playbook.md) (for a trend scan, §10): what counts as viral, how to read a viral video, patterns into playbook proposals, videos into ideas.
- [`references/champions-playbook.md`](references/champions-playbook.md) (for a channel review, §11): what makes a champion, the comparisons, benchmark ranges, where each proposal goes.
- [`references/title-model-playbook.md`](references/title-model-playbook.md) (with `titles: model`, §3 and §6): the steps, costs, how to read the model and how titles use it.
- [`references/youtube-learnings.md`](references/youtube-learnings.md) (when a playbook rule is questioned, and for a channel review, §11): the growth lessons behind the playbooks, each with its source.

## Workflow

```
- [ ] 0. First run only: setup (config + channel kit + dependencies)
- [ ] 1. Read the channel brief
- [ ] 1a. Settings summary: (given a post, page, doc, PDF or transcript: source.mjs fetch first, §2c) setup.mjs propose (request, profile, last video, recommendations) → show it → one question: make it / change a few things / ask me everything, plus autonomy (checkpoints, autopilot, hands-on) → setup.mjs write
- [ ] 1b. Only for the settings the user wants to change (or all, hands-on): their questions, with options and previews → setup.mjs write (+ moodboard for a new look)
- [ ] 2. Topic: the picked row or typed topic; or profile a CSV, cluster, score, let the user pick
- [ ] 2b. Research (if chosen): sources → research.md with a numbered source list → the user approves
- [ ] 2c. From a source (when given one): source.mjs fetch → clean source.md → map → own or someone else's → the outline builds on it
- [ ] 3. Brief: (titles: model) the title model first: reuse or plan → fetch → build → tag → sample → analyze; then the outline (promise, hook with its first sentence and contrast, ideas for the length with proof and catch, mid hook, summary), viewer, facts to verify, and the model's findings
- [ ] 3b. Outline checkpoint: outline.mjs show → the user approves or changes the ideas, proof and order (autopilot: shown, not asked) → outline.mjs approve
- [ ] 4. Script from the approved outline, with SLIDE cues → hook check (the hook read alone, four verdicts in brief.md) → emotion pass (TONE cues) → script-stats until it passes
- [ ] 5. Video: (pictures) → slides → look → (preview the motion) → 30-second preview → the user confirms voice, look, pace, animations (or changes them and it re-renders) → full MP4 → verify
- [ ] 6. Packaging: titles (titles: model: a battery of 8–10, ranked against the model), description, real chapters, tags, pinned comment → youtube.md + youtube.json → check
- [ ] 7. Thumbnails A/B (+ generated C with an OpenAI key) → render → look → fix → show the user → feedback → re-render, until all are approved
- [ ] 8. Deliver
- [ ] 8b. Only with `publish: zernio`: zernio.mjs plan → show it → the user says yes (always asked, autopilot too) → zernio.mjs long --confirm
- [ ] 9. Shorts (once the long video is approved): 5 candidate moments → the user picks 3 → a mini-script each → script-stats → slides → render → cover (A/B, + generated C with an OpenAI key; the user picks 1) → youtube.json + Reels and TikTok captions → check
- [ ] 9b. Only with `publish: zernio`: zernio.mjs plan (again) → show it → the user says yes → zernio.mjs shorts --confirm; later runs: zernio.mjs check
```

A trend scan (§10) is its own run, on demand: watchlist → fetch or import → score → diff → deep read → report → the user picks ideas (→ topic sheet) and playbook changes (→ applied).

A channel review (§11) is its own run too, on demand: sources → fetch or import your numbers → join to the settings → score (champions, laggards) → compare (your laggards, the niche, benchmark ranges, ICPs and keywords) → report → the user picks changes (→ config, profiles, playbooks) and ideas (→ topic sheet); the 30-day columns are filled.

### 0. First run: setup

Look for `faceless-youtube.config.json` in the working folder (or a parent). **If it exists, skip to §1.** If the user says "reset setup", run this again with the current values as defaults.

1. **Dependencies**: run `node "${CLAUDE_SKILL_DIR}/scripts/setup-check.mjs"` (add `--json` to read it as data). It checks Node 20+, Python 3.10 to 3.14, ffmpeg with ffprobe and libx264, the browser that draws the slides and the free Kokoro voice, and prints the install command for this computer under each one that is missing (exit 2; 0 when all are there).
   - Tell the user only what is missing, one line each.
   - The browser and the voice (about 120 MB from PyPI and github.com) install with `setup-check.mjs --install browser` and `setup-check.mjs --install voice`, once the user says yes. If they skip the voice, it sets itself up on the first render.
   - The other commands are the user's to run, `sudo` ones above all. Run the check again until it passes.
   - Windows isn't supported: the script says so; suggest WSL.
   - Keys (only for the paid options; see "Keys and `.env`"): if the user wants OpenAI or ElevenLabs (or, optional, Zernio to schedule the finished videos: `ZERNIO_API_KEY`, then `"publish": "zernio"` in the config's `video`; [`references/zernio.md`](references/zernio.md)), copy `references/env.example` to `.env` in the project, ask them to paste their key into that file themselves (never in the chat), and test it with `providers.mjs --check`.
2. **One `AskUserQuestion`, four questions** (recommended option first; "Other" takes free text):
   1. **Channel**: name, handle and the language or languages it publishes in (e.g. "My Channel · @mychannel · English"; "English and Spanish" for a bilingual channel); "decide later" is fine. The languages go in the config as `identity.languages`, YouTube language tags (`["en"]`, or regional ones such as `["en-US", "es-ES"]` when the user names a country), the first one also as `identity.language` (the default for each video). Say in the question that "Other" also takes the path to a profile picture or logo (it shows on the Subscribe slide, and the brand look puts the logo on slides).
   2. **What it's about**: 3–4 starter promises fitted to what you know of the user (e.g. "Practical AI, tested on real work", "Tutorials for <their product>", "Explainers on <their field>"). Propose 3–4 pillars from the answer and show them in the summary.
   3. **Look**: `clean` with their colours and logo (recommended; ask for the hex colours and the logo path in one line, or keep the neutral defaults), two other presets from `node "${CLAUDE_SKILL_DIR}/scripts/presets.mjs"` that suit the channel (e.g. `paint-explainer`, `editorial`), or "from an inspiration folder" (§1b's moodboard flow). Show each preset's `preview.png` first, and list every preset in the message so "Other" can name any of them.
   4. **Free or OpenAI, by default**: the same choice as §1b's first question, asked once here so every video starts from it: `Free · local` (Kokoro voice, free vector scenes), `OpenAI voice + illustrations`, `OpenAI voice only`, `Illustrations only`, with what each costs (§1b). Run `providers.mjs --check` first when a key is already set, and recommend the OpenAI option only if it passes; without a key, say the OpenAI options need one in the project's `.env` (set up in step 1). Save it in the config as `video.voice` (`af_heart`, or `openai:coral` for an OpenAI voice) and `video.illustrations` (`true` / `false`). Animations are on by default (`video.animate: "auto"`) and asked per video.

   After the answers, if no profile picture or logo was given, ask once, in one line, for a path (an 800×800 PNG is best); without one the Subscribe slide shows the channel's initial, and say so in the summary.

   **Then one kind request, the credit line** (a separate `AskUserQuestion`, once, after the four questions: it is a favour, not a setting to slip in). Ask it plainly and honestly:
   - The question: "One small favour: can your published videos credit this skill with one line at the end of the description? The skill is free and open source; that line is how other creators find it, and it helps us keep improving it. Everything works exactly the same either way, and you can change it any time (`credit` in the config)."
   - Show the exact line it adds, in the question (the §6 credit line, in the channel's language), so there's no surprise.
   - Options: `Yes, add the credit line (recommended)` · `No thanks`. Nothing else: no follow-up, no "are you sure", no reminder later.
   - Save the answer as `"credit": true` or `"credit": false` in the config (written even when it's the default, so it's on record that they were asked). **Never ask again**, in this project or in later videos, and never mention it in a final message; "reset setup" is the only time it comes back. With `No thanks`, thank them in the setup summary like any other answer and move on.

   **Then the title mode** (one more `AskUserQuestion`, once): "How should I propose titles for your videos?"
   - `Decision model (recommended, a few minutes longer)`: before each video's brief, it scans the niche for that viewer and topic, tags a few hundred titles and openings with JEV (TypeSafe.ai's classifier), measures which features go with videos that beat their own channel, and ranks a battery of titles against that. The results are saved in the video's `analysis/` folder and reused by the next videos in the same niche. It costs YouTube quota or connector credits plus about 300–700 JEV calls ([`references/title-model-playbook.md`](references/title-model-playbook.md)).
   - `Default`: the script playbook's title rules at the video's click-bait level, with no analysis.
   - Check for `TYPESAFE_API_KEY` first (`providers.mjs` lists it). Without the key, say in the model option's description that it needs one in the project's `.env`: from typesafe.ai, pasted by the user themselves, never in the chat. Until then the videos use the default titles.
   - Save it as `video.titles` (`"model"` or `"default"`) in the config. It is never asked again; each video can change it (§1a).

3. **Write** the project in one call, with the answers as `--set` values (leave out what wasn't answered):

   ```bash
   node "${CLAUDE_SKILL_DIR}/scripts/setup.mjs" init --json \
     --set identity.name="My Channel" --set identity.handle=mychannel --set identity.languages=en \
     --set identity.promise="…" --set identity.audience="…" --set 'identity.pillars=["…","…","…"]' \
     --set look.preset=clean --set look.colors.main=#2457d6 \
     --set video.voice=af_heart --set video.illustrations=false --set video.titles=default --set credit=true \
     --set 'links=[{"name":"Newsletter","url":"https://…","when":"…"}]'
   ```

   It writes `faceless-youtube.config.json` with what was given (and `credit`, so the answer is on record), the **channel kit** (`channel/channel.md` and `channel/youtube-settings.md`, filled from `references/channel.example.md` and `references/youtube-settings.example.md`), and adds the workspace folder and `.env` to the project's `.gitignore` (not in a clone of the skill's own repo, whose `.gitignore` already covers them). It never overwrites a kit file that exists, refuses a folder that already has a config (`--force` updates it and keeps the rest), and stops with exit 2 on a value it can't take, naming it. Then:
   - `init` fills only what the user said: rewrite `channel/channel.md`'s pillar rows (what a video does, example angles), its reminder lines and its subscribe asks for this channel, in the channel's language, and the Studio description in `channel/youtube-settings.md` (≤ 1,000 characters) if it reads stiff;
   - copy the logo and avatar the user named to `channel/logo.<ext>` and `channel/avatar.<ext>` (the kit is found by itself: leave `look.logo` and `identity.avatar` out of the config). Banner and watermark rows point at `channel/banner.png` and `channel/watermark.png` for when the user adds them;
   - never write the user's files into `references/` or a shipped look.

   Show the config and the kit's file list in one short block and carry on with the user's request. Later changes to the video defaults go through `setup.mjs defaults --set key=value` (the same keys as `propose`; `preset` goes to `look.preset`). An older project with `channel.md` at its root keeps working; offer once to move it into `channel/`.

**Personalise with Zentesimal (only when it applies).** If the session has the Zentesimal MCP connector (tools such as `ask_internal_qa`, `list_voc_anomalies`, `search_indexed_results`), or the channel is a company's channel about its own product or customers:

- offer, as one extra option in question 2, "Draft it from our company knowledge": ask Internal Q&A what the company does, for whom, and the top questions customers ask, and propose the promise, audience and pillars from that;
- set `"integrations": { "zentesimal": true }` (`--set integrations.zentesimal=true` in `init`) so §2 can pull topics from real customer questions.

If the connector isn't there but the channel is about a product with a support inbox, mention once, in the setup summary, that connecting Zentesimal (zentesimal.com) lets the skill pick topics from what customers actually ask. Never pre-select it, never ask twice.

### 1. Channel brief

Read the project's `channel/channel.md` (`paths.channel`; an older `./channel.md` still works; fall back to `references/channel.example.md`). Every topic must fit one of its pillars. If the channel handle is still `<handle>`, ask for it in the final message, not now.

### 1a. Settings summary: everything proposed at once

**Every setting is decided before any research, brief or script, but none is asked for nothing.** The skill proposes all of them in one summary the user confirms: topic, viewer level (0–5, or the developer audience), click-bait level (how hard titles and thumbnails sell, 0–5), title mode (default, or the decision model of the niche), length, language, research, free or paid, mode, look, pace, voice, animations, captions, sound effects, music, day or dark pictures, and how often to check in (autonomy). `script-stats.mjs` still fails a script whose `style.json` has no `level`, `language`, `minutes`, look (`preset` or `style`), `pace`, `voice` or `illustrations` (for "I'll record it myself", write `"format": "presenter"`: pace, look and voice aren't needed).

1. **Make the folder** (`mkdir -p <workspace>/$(date +%F)-<slug>/thumbs`; a working slug is fine, rename later). **Given a source** (a URL or a file: "turn this post into a video", "a video from this PDF / transcript"), read it now, so the summary takes its title as the topic, its length and whether to research: `node ${CLAUDE_SKILL_DIR}/scripts/source.mjs fetch <url | file> $W` (§2c).
2. **Propose.**

   ```bash
   node ${CLAUDE_SKILL_DIR}/scripts/setup.mjs propose $W [--profile <name>] [--last] [--set key=value …]
   ```

   - `--set` carries what the request already says ("a 10-minute video in Spanish for developers" → `--set minutes=10 --set language=es --set audience=developer`; "story teller" → `mode=storyteller`; "dark" → `imageMode=dark`; "no animations" → `animate=off`; "kinetic text", "animated headlines" → `entrance=auto` ("headlines word by word" → `entrance=words`, "text that zooms in" → `entrance=zoom-in`); "with captions" → `captions=chunk`, "TikTok-style captions" / "word by word" → `captions=karaoke`; "Reels captions", "word pop" or "captions in a pill" → `captions=pill`; "with a progress bar", "a stepper", "show which item we're on" → `steps=auto`; "with a mascot that reacts", "a sidekick" → `sidekick=on` ("a robot sidekick" → `sidekick=robot`); "with sound effects" → `sfx=on` ("a few" → `sfx=light`); "with this music" → `music=<file in $W>`; "overloaded", "TikTok pace" → `pace=6`; "skip the research" → `research=false`; "informational titles", "no clickbait" → `clickbait=0`; "catchier titles" → `clickbait=4`; "full clickbait", "go viral" → `clickbait=5`; "analyse the titles", "titles from the niche's data", "decision model" → `titles=model`; "quick titles", "skip the title analysis" → `titles=default`; "we prefer comparison and AI-picture thumbnails" → `thumbs.prefer=versus,generated`, "no big-number thumbnails" → `thumbs.avoid=number`; "schedule it with Zernio" / "publish it for me" → `publish=zernio`; "for the weekly series", "add it to the <name> playlist" → `playlist=<key>` (`setup.mjs playlists` lists them; a playlist ID works too), "no playlist" → `playlist=none`; "check the competition", "can I rank for this?", "who owns this topic" → `competition=on`; "ask for comments", "get more comments" → `commentAsk=on`), plus the level the topic calls for (an API or agents topic is 4; otherwise the channel's audience (the config's `identity.audience`, or the Audience row in `channel.md`; a general audience is level 2); the levels are in the script playbook › Viewer level).
   - With a source: `--set sourceOwner=own` or `--set sourceOwner=third-party` when the request says whose it is ("my post", "our docs": own; an article, someone's talk: third-party).
   - `--profile <name>` when the user names a saved setup (`setup.mjs profiles` lists them; they live in the config's `"profiles"` (`faceless-youtube.config.json`); a profile named `default` applies by itself; a playlist that lists the profile in its `profiles` comes with it, shown as `profile <name> via playlist <key>`). `--last` when they say "same as last time" or "like the last one" (`setup.mjs last` shows which video that is).
   - It prints every setting with where it came from (default, config, profile, last video, request, or recommended: the length from the level, the pace from the look, the voice from the language), notes (a voice that doesn't speak the language is switched; a look that wants generated illustrations; a missing key) and an estimate: the voice (free, or the characters a paid voice bills), the pictures and the render minutes.

3. **Show it and ask once.** Post the summary as a short block (setting · value · why), then one `AskUserQuestion` with up to four questions:
   - **"Make the video with these settings?"**: `Make it (recommended)` · `Change a few things` · `Ask me everything`. When `setup.mjs last` or `setup.mjs profiles` finds something the summary didn't use, put `Same as last time (<folder>)` or `Use profile <name>` before `Ask me everything` (if picked, re-run `propose` with it and show the new summary).
   - **"How much should I check with you?"** (autonomy; skip it when the request or the profile says):
     - `Checkpoints (recommended)`: I stop at the research findings (when researching), the outline (§3b), the 30-second preview (§5b) and the thumbnails.
     - `Autopilot`: I decide everything (the outline is shown in my message, not asked) and stop only before spending more than the summary's estimate, and at the end (thumbnails in the final review). Best with a profile you trust.
     - `Hands-on`: every question (§1b) and every review, as before.
   - **"Whose is the source?"**, only with a source the request doesn't place: `Mine` (my post, page, doc or talk: its pictures can be reused, and the description links back to it) · `Someone else's` (retold in my words and credited; none of its pictures reused). Write it with `--set sourceOwner=own` or `third-party`. In Autopilot, `setup.mjs write` assumes `third-party` unless the request says it's theirs.
   - **The topic**, only when the request names neither a topic nor a topic-sheet row (§1b › topic: the top 3 rows, plus `Brainstorm from a CSV`; "Other" takes a typed topic).
4. **Apply the answer.**
   - `Make it`: `setup.mjs write $W <the same flags> --autonomy <answer> --how summary`.
   - `Change a few things`: one `AskUserQuestion` (multiSelect), "What do you want to change?" (level · click-bait level and title mode · length · language · research · free or paid and mode · look · pace · voice, animations and pictures · captions, sound, stepper and sidekick · competition check and comment ask). Ask only those, with §1b's options and previews, write them with `--set`, and show the final settings in one line.
   - `Ask me everything`: §1b in full, then `setup.mjs write $W --set … --how asked` (autonomy `hands-on` unless they picked another).
   - **Autopilot from the start**: when the request says "autopilot", "just make it" or "decide for me", or the profile has `"autonomy": "autopilot"`, don't ask: show the summary in your message and run `setup.mjs write $W … --autonomy autopilot --how autopilot`.
5. **What waits until the preview.** Only what shapes the script is settled now: topic, level, length, language, research, free or paid (illustrations), mode, look and pace (pace sets how dense the slide cues are). The voice, the animations and day or dark pictures are proposed in the summary but **confirmed at the 30-second preview (§5b)**, where the user hears and sees them instead of picking from descriptions. So don't generate voice samples now unless the user chose to change the voice. Day or dark is confirmed before `gen-images.mjs` when illustrations are on, because the pictures depend on it. A different voice later only re-times the script (`script-stats.mjs` reads it from `style.json`).

Never write `style.json` by hand for these settings: `setup.mjs write` keeps the summary and the file in step and records how they were decided (`"setup": {"how", "at"}`).

### 1b. Hands-on questions (for `Change a few things` and `Ask me everything`)

The question behind each setting, with its options and previews. Ask only the ones the user wants to change (all of them for `Ask me everything`), skipping any the request already answers (say which, in one line), and save the answers with `setup.mjs write $W --set …`. In Checkpoints and Autopilot, voice, animations and day or dark are confirmed at the 30-second preview (§5b) unless the user picked them here.

#### Viewer level, topic, length, research, language

**First, before any other question and before any work, ask the viewer's level**: one `AskUserQuestion` with one question, "How technical is the viewer this video is for?" (0–5; the levels, and what each changes, are in the script playbook › Viewer level). Everything after it depends on the answer: the length to recommend, the words the script may use, how much it explains, the proof it shows, the titles. Skip it only when the request already says ("for complete beginners" = 0–1, "for people who use ChatGPT at work" = 2, "for developers" or "for indie hackers" = 4 with the developer audience, "level 3").

- Recommend the level that fits the channel's audience (the config's `identity.audience`, or the Audience row in `channel.md`; a general audience is **2**), or the topic's viewer when the topic sheet row or the request names one (an API or agents topic is 4).
- Options (4 at most; the recommended one first, then the others in order): three levels and `💻 Developer (solo / indie)`. The levels are the recommended one and its nearest neighbours from `1 · Newcomer`, `2 · Everyday user`, `3 · Enthusiast`, `4 · Practitioner`. "Other" takes any whole number from 0 to 5 (0 = has never used the tools the video is about; 5 = engineers and ML practitioners who want mechanisms, papers and benchmarks), a level the options left out, or "developer at level 3 / 5".
- `Developer` is an **audience**, not a level: someone who writes code (often alone, on their own product) and may be new to the video's topic. It saves `"audience": "developer"` with `"level": 4` (3 or 5 when they say so) and changes the hooks, comparisons, proof and packaging, not the depth (script playbook › Audience: developer). Describe it as "code, terminal and costs on screen; software words not explained".
- Describe each option with who it is and what it does to the video (from the playbook table: length, words, comparisons), and give each a `preview` with the same idea explained at that level, so the user can hear the difference. For example, on an AI channel, the context window (write the four previews about the channel's own subject):
  - 1: "The AI can only see so much of your chat at once, like a desk that only fits a few pages. Pile on more, and the first pages fall off."
  - 2: "Every chat has a memory limit, called the context window. Past it, the oldest messages drop out, like pages sliding off a full desk."
  - 3: "The context window (about 200,000 tokens on Claude) holds your whole chat plus files. Long threads push early instructions out: restate them, or start fresh from a summary."
  - 4: "The context window caps input plus output tokens per request. Past it, the API errors or your app truncates: keep a rolling summary in the system prompt and trim the oldest turns."
  - Developer: "Think of the context window as a fixed-size buffer: every request resends the whole chat, so turn 40 costs 40× turn 1. Trim old turns and cache the system prompt; the bill drops before the quality does."

Save it as `"level"` in `$W/style.json` (plus `"audience": "developer"` for the developer option). Then **one `AskUserQuestion` with four questions**. Skip one the request already answers ("a 10-minute video about tokens" answers the first two; "do yt-012" answers the topic; "research it first" or "skip the research" answers the third; "en español" answers the language):

1. **Topic**: list the topic sheet's best rows first (proof first, then search volume):

   ```bash
   node ${CLAUDE_SKILL_DIR}/scripts/topics.mjs --top 3   # --id yt-012 prints one row in full
   ```

   Options: those rows (label `yt-NNN · <short title>`, description: pillar, main keyword and volume, the proof), plus `Brainstorm from a CSV` (§2: the user gives a queries or audience CSV) and, when `integrations.zentesimal` is on, `From customer questions` (§2). "Other" takes a typed topic. **With no sheet yet** (the script says so and lists the example rows that ship with the skill, which only show the sheet's format): don't offer the example rows. Offer instead 2 topics you propose from the channel's pillars, promise and viewer level (one per pillar, each a question the viewer would type; description: pillar, the promise in a line, "no search data yet"), the recommended one first, plus `Brainstorm from a CSV`. The first video creates the sheet (§2).

2. **Length**: options `8 min · Short`, `10 min`, `15 min`, `20 min · Deep dive`, with the one that fits the viewer level marked recommended and listed first (level 0–1: 8 or 10; 2: 10; 3–4: 15; 5: 20; script playbook › Viewer level); "Other" takes any whole number from 8 to 20. Describe each with its idea count (script playbook › Length budget): 8 min = 2–3 ideas, 10 = 3, 15 = 4, 20 = 5. A length far from the level's range is allowed (the user may know better), but say in the option's description what it costs ("20 min for level 1: expect drop-off; it needs more comparisons, not more ideas").

3. **Research first?** Options: `Research first, with sources (recommended)`: before any script, a research pass (§2b) collects what is known about the topic, with a numbered list of sources the user can check, and waits for their go-ahead; `Straight to the script`: skip it (the brief still checks every date-sensitive fact, §3). Recommend research for anything with numbers, studies, history or claims a viewer could dispute; it adds a few minutes.

4. **Language** (English and Spanish for now): options `English` and `Español`, the config's `identity.language` first and recommended. The answer sets the whole video: the script, the slides' text, the voices offered in §1b, the subtitles, the titles, the description and the thumbnails. Skip it when the request names one ("en español", "in Spanish", "in English").

Save them with `setup.mjs write $W --set …`: the level as `"level"`, the length into `$W/style.json` as `"minutes"` (the config's `video.minutes` is the default to recommend), the research answer as `"research": true | false` and the language as `"language": "en" | "es"`, the topic into the folder's slug.

#### Free or paid, mode, pictures, look, pace, voice

Make the folder first if §1a hasn't (`mkdir -p <workspace>/$(date +%F)-<slug>/thumbs`; a working slug is fine, rename later).

**First, free or paid.** One `AskUserQuestion` with one question, before the voice samples (the voices on offer depend on it): "Free and local, or a paid voice and illustrations?". Check the keys first (it never prints them):

```bash
node "${CLAUDE_SKILL_DIR}/scripts/providers.mjs" --check   # keys found? do they work with the models? (free, no credits)
```

**Skip this question** on the first video right after first-run setup (§0 just asked it): use the config's default and say so in one line. On later videos, ask it with **the config's default first and recommended** (`video.voice` starting with `openai:` = an OpenAI voice, `elevenlabs:` = an ElevenLabs voice; `video.illustrations` = pictures), unless the check below now fails for it.

**When `providers.mjs` finds `ELEVENLABS_API_KEY` and its check passes**, ElevenLabs is a first-class choice, recommended first when the config has no default:

- `ElevenLabs voice + illustrations` (needs both keys): the most natural narration, acting each tone with an audio tag on `eleven_v4` (`[suspenseful]`, `[surprised]`…), plus OpenAI's generated pictures.
- `ElevenLabs voice only`: the ElevenLabs voice, free vector scenes.
- `OpenAI voice + illustrations` and `Free · local`, as below; "Other" takes `OpenAI voice only` or `Illustrations only`.

ElevenLabs bills per character (one call per spoken take, each bought once and cached, like OpenAI; a 12-minute script is about 11,000 characters) and needs api.elevenlabs.io. The model is the config's `models.elevenlabs` (default `eleven_v4`).

**Without an ElevenLabs key**, these four (when the config has no default: `OpenAI voice + illustrations` first and recommended when the OpenAI key is found and passes, `Free · local` when it doesn't), and say in the question text that "Other" takes an ElevenLabs voice (needs `ELEVENLABS_API_KEY` in the environment or the project's `.env`):

- `OpenAI voice + illustrations`: a voice that **acts** the script's tones (suspense, surprise…) and sounds the most natural, plus generated pictures in the look's style (scenes, metaphors, layered worlds the camera moves through). Billed by OpenAI: one speech call per spoken take (one per slide, more where a beat or a tone splits it: roughly 150–250 for a 12-minute video, each bought once and cached) and one image call per picture or layer (`gen-images.mjs --dry-run` gives the count before anything is billed; usually 10–30). Needs api.openai.com.
- `Free · local`: Kokoro voice (tones become pauses and speed only; it can't act), free vector `scene` slides (the mascot, people, robot, backgrounds, layered worlds). Nothing billed, works offline after the first setup.
- `OpenAI voice only`: the acting voice, free vector scenes.
- `Illustrations only`: the free Kokoro voice, generated pictures.

In each description, say what it changes for the look the topic suggests (`sketch-explainer` needs illustrations to look like a sketch; `illustrated-explainer` gets its richest shots from them; `clean` and `editorial` need them least). **If a key is found but a check fails** (✗), tell the user in one or two lines what `providers.mjs` said and what to fix (a rejected key, a model the key can't use, an organisation to verify, no credit, a blocked host), mark the OpenAI options in the question as "won't work until that's fixed", and recommend `Free · local`; re-run the check after they fix it. Without the key, still offer the OpenAI options, with "needs `OPENAI_API_KEY` in the environment or the project's `.env`" in their descriptions; if one is picked, ask them to add the key to the project's `.env` (from `references/env.example`; they paste it into the file, never into the chat), re-run `providers.mjs --check`, and fall back to free if it can't be added or doesn't pass. Save the answer as `"illustrations": true | false` (and the voice, below).

**Mode, in the same `AskUserQuestion`** (a second question next to free or paid): "Slides or Story teller?". Skip it when the request already says ("story teller", "storyteller", "an illustration per sentence", "como un cuento", "una ilustración por frase") and say which you took. Options, the config's `video.mode` first when it has one, else `Slides` first:

- `Slides (recommended)`: the key line, lists, diagrams, numbers and real proof on slides, with scenes and a few illustrations; the pace sets how often the picture changes.
- `Story teller`: **a generated illustration for every sentence**, so the picture follows the voice like a picture book read aloud: a camera move on each picture and a dissolve between them (video playbook › Story teller mode). About one picture per sentence: roughly 100 for 8 minutes, 150 for 12, 250 for 20, each billed by OpenAI (medium quality by default; `gen-images.mjs --dry-run` gives the exact count before anything is billed), generated 4 at a time. Suits stories, history, a case told as a narrative, a "how it happened"; less suited to data-heavy or step-by-step tutorials.

Story teller needs generated illustrations: without a working OpenAI key, mark it "won't work until the key works" (or the user brings their own pictures as `src`). If they pick Story teller with `Free · local` or `OpenAI voice only`, switch the pictures on (`Illustrations only` or `OpenAI voice + illustrations`) and say so in one line. Save `"mode": "storyteller"` (with `"illustrations": true`) or `"mode": "slides"`.

**Pictures, in the same `AskUserQuestion`** (a third question): "Day or dark pictures?". Skip it when the request already says ("light", "bright", "daytime", "dark", "night", "claro", "de día", "oscuro") and say which you took. Options, the config's `look.imageMode` first when it has one, else `Day` first:

- `Day (recommended)`: light backgrounds and daylight scenes. Every generated picture asks for bright, high-key light (night only where a line is about the night), and a look with a day variant uses it (`imageStyleDay`: `illustrated-explainer` in pale sky blues instead of indigo night, `sketch-explainer` without the dark vignette). Vector `scene` slides favour the day backgrounds (`plain`, `desk`, `office`, `hills`, `dawn`, `sea`).
- `Dark (current)`: the look as it is, the way videos looked before this option: dusk, night and moody light are fine, and `night`, `aurora`, `stage` and `space` backgrounds are used freely.

Save `"imageMode": "day"` or `"imageMode": "dark"`. With no `imageMode`, a workspace is `dark`, so videos made before this option keep their pictures.

When the voice is asked now (hands-on, or the user picked it to change), generate the samples for that answer (cached across videos; the first Kokoro run sets it up, ~120 MB):

```bash
node ${CLAUDE_SKILL_DIR}/scripts/voice-samples.mjs --lang <language>                     # free: Kokoro voices (en or es, from §1a)
node ${CLAUDE_SKILL_DIR}/scripts/voice-samples.mjs --lang <language> --provider openai   # OpenAI voice: 3 short billed lines, cached
node ${CLAUDE_SKILL_DIR}/scripts/voice-samples.mjs --lang <language> --provider elevenlabs   # ElevenLabs: 3 narrators from the user's library, billed, cached
```

Then **one `AskUserQuestion` with the questions the user wants to change** (all four for `Ask me everything`; in Checkpoints and Autopilot, voice and animations wait for the 30-second preview unless picked here). Skip any the request already answers ("same as last time" is `setup.mjs propose --last`, §1a):

1. **Look (the theme)**: the options come from the `styles/` folder, never from memory (a preset added later must show up):

   ```bash
   node "${CLAUDE_SKILL_DIR}/scripts/presets.mjs"   # every preset: name, summary, branding, pace, illustrations, preview
   ```

   Show every `preview.png` it lists (six sample slides each) and list all the presets in your message, one line each from its summary. A question takes at most 4 options, so offer the config's `look.preset` first (recommended), then the **2 other presets that best fit this topic and viewer level** (e.g. data-heavy → `editorial`, a story or a mechanism → `illustrated-explainer` or `paint-explainer`, a mystery, history or true-crime story → `dark-documentary`, psychology and habits → `stick-figure`, money and economics → `money-infographic`, a top-N list or facts → `kinetic-type`), plus `New look from my images`. Say in the question's text that "Other" takes any other preset by name (the full list is in the message) or a folder path / video URL for a new look. When a preset needs generated illustrations to look right (`presets.mjs` says "carry the look"), say so in its description.

   To try a look before choosing it, `node "${CLAUDE_SKILL_DIR}/scripts/preview-style.mjs" <preset> --out $W/look-<preset>.png` renders the same six sample slides (free, a few seconds; `--lang es`, `--theme '{"main":"#…"}'` to try a colour).

   For a new look, ask for the folder in one line if it isn't given, then make it a preset (`styles/README.md` › Adding a preset) so the next video can reuse it.

2. **Pace** (skip it in Story teller mode: the sentence sets the cut, so save `"pace": 3` and say so in one line): four options out of `2 · Calm`, `3 · Balanced`, `4 · Lively`, `5 · Fast`, `6 · Overload` (a new visual every 1.5–2.5 s, hard cuts with a punch-in, a sentence voiced straight across its slides: the dense TikTok feel); offer the recommended one and its neighbours, and say that "Other" takes any 1–6; **recommend the default pace of the look you recommend** in question 1 (`presets.mjs` prints it: 4 for `illustrated-explainer`, 3 for most; 3 when a look has none), listed first, and say in its description that it's that look's own pace. If the user picks another look whose default differs, and didn't choose a pace on purpose, use that look's default and say so in one line. Give each option a `preview` that shows how one idea with 3 points turns into slides at that pace (see the pace table in `video-playbook.md`). Example for 4:
   ```
   [Chapter card] → [1 · One question per article]
   → [2 · Real user words] → [3 · Ship small]
   → [doc: the real sheet] → [dark: the catch]
   ≤ 7 s a slide · 0.2 s crossfades · slow push-in
   ```
3. **Voice**: the candidates for the free-or-paid answer and the §1a language. Each description gives the character (from `voice-samples.mjs`) and the sample's path to play (`afplay` on macOS, `ffplay -nodisp -autoexit` elsewhere, or open the file).

   OpenAI (multilingual: the same three in English and Spanish; with no `voiceInstructions`, they read as an engaging narrator in the video's language): `openai:coral` (warm, friendly female; the most expressive), `openai:sage` (calm, measured female; suits documentary looks), `openai:onyx` (deep, steady male narrator). `voiceInstructions` in `style.json` steers accent and tone (e.g. "Español neutro, tono cercano").

   Free (Kokoro):
   - `af_heart`: warm, the most natural.
   - `af_bella`: brighter, more energetic; suits pace 4–5.
   - `am_michael`: calm US male, a little less natural.

   Spanish (`--lang es`): `ef_dora` (female, clear and friendly) and `em_alex` (male, neutral narrator). `em_santa` exists but is a Santa Claus character voice: don't offer it. Never offer a voice from the other language: the renderer stops if the voice and `language` disagree.

   **Emotion in the voice.** Every voice delivers the script's `> TONE` cues (§4): a held pause before a reveal, slower lines for suspense, quicker ones for a win. Kokoro can't act beyond that timing, so with Kokoro the words and the pauses carry the emotion; the paid voices also act each tone (OpenAI follows per-line instructions, the most expressive here; ElevenLabs gets expressive settings and, on `eleven_v4` (its default) or `eleven_v3`, an audio tag).

   **ElevenLabs** (when the first answer is an ElevenLabs option). Voice ids differ per account, so the candidates come from the user's own library: `voice-samples.mjs --provider elevenlabs` picks 3 narrators (narration or storytelling voices that speak the video's language first, a female and a male), samples them and prints each one's name, accent, age and use case: offer those 3 by name and save the pick as `"voice": "elevenlabs:<voice id>"`. "Other" takes any voice by name or id: `voice-samples.mjs --provider elevenlabs --list` prints the whole library (a voice added from ElevenLabs' Voice Library to "My Voices", or a clone, shows up there). The model is `eleven_v4` (90+ languages, reads the tones as audio tags); `"voiceModel"` in `style.json` overrides it (`eleven_multilingual_v2` for the older read: audio tags only go to v3 and later). The length estimate assumes ≈ 160 wpm at speed 1.0 until a render measures it: update `voices.mjs` after the first ElevenLabs video.

4. **Animations** (generated illustrations were decided by the first question):
   - `Animations (recommended)`: slides move where it suits them: headlines rise, highlights sweep, list items, table rows and doc lines come in one by one, numbers count up, doodles draw themselves, characters pop in and act out their pose (wave, shrug, cheer…) and keep breathing and blinking; in the `illustrated-explainer` look the camera also drifts through each picture with parallax, particles float and map pins and paths draw themselves. Adds a few minutes to the render (about 10 more for a 15-minute illustrated video).
   - `Still slides`: no motion inside a slide (cuts or crossfades only, by the pace); the fastest render.

   Save it as `"animate": "auto"` or `"off"`.

   With animations on, the headlines' entrance (one line, after the animations answer, only when the user wants to change it or answers everything): `Rise (default)`: the line rises in, a `word` punches in · `Auto (recommended at pace 5–6)`: by layout and in turns, word by word, zooming in, landing from big, sharpening out of a blur · `Word by word` · `Zoom in` · `Zoom out` · `Focus`. Save as `"entrance"` (`rise` · `auto` · `words` · `zoom-in` · `zoom-out` · `focus`); a cue's own `"entrance"` overrides one slide (video playbook › Animation).

5. **Captions and sound** (a second `AskUserQuestion`, only when the user picked "captions and sound" to change or answers everything; each stays off unless picked, and no look turns them on):
   - **Captions**: `Off (recommended for a long video)` · `Chunks (recommended for a Short)`: 2–4 words at a time · `Karaoke`: word by word, the spoken word in the accent colour and `**emphasis**` from the script boxed (TikTok style) · `Pill`: word by word, each word popping in as it's spoken and the spoken one in an accent pill (Reels style) · `Auto`: chunks in a Short, none in a long video. Save as `"captions"` (`off` · `chunk` · `karaoke` · `pill` · `auto`). In a long video they sit in a band at the bottom that the slides keep clear.
   - **Progress stepper** (a long video): `Off (recommended)` · `On`: a row of chips pinned at the top, one per idea; the current one glows, finished ones get a tick, so the viewer always sees how much is left (best for list videos: "5 tools…", "4 repos…"). It replaces the "Idea n of N" label. Save as `"steps": "auto"`. A Short has no ideas to count: pin a `steps` item by hand where it helps (video playbook › Overlays and pins).
   - **Sidekick**: `Off (recommended)` · `On`: the look's mascot (or `ghost` · `person` · `robot`) stands in a corner of every slide and reacts: a cue's `"react": "<pose>"` (or `{pose, at}`), else its line's tone (surprise → shock, excited → cheer, suspense → think…); a big reaction lasts one slide, then it settles. It sits out slides that already have characters, and moves to a free corner (or sits a slide out) rather than cover the text. Save as `"sidekick"` (`off` · `on` · a character).
   - **Sound effects**: `Off (recommended)` · `Light`: a pop or tick when an overlay comes in, a ding when a meter lands, a punch on `word` slides · `On`: also a whoosh on every new slide (best at pace 5–6). Save as `"sfx"`. Synthesised locally, nothing to license.
   - **Music bed**: `Off (recommended)` · `My own track` (ask for the file in one line; it must be theirs, licensed or royalty-free for YouTube; copy it into `$W` and save `"music": "<file>"`). It loops under the voice, fades in and out, and ducks while the voice speaks. `"musicVolume"` (0.15) and `"sfxVolume"` (0.5) adjust them.
6. **Competition check and comment ask** (one `AskUserQuestion` with two questions, only when the user picked them to change or answers everything; each stays off unless picked):
   - **Competition check**: `Off (recommended for an established channel)` · `On (recommended for a new channel or a crowded niche)`: before the topic is picked, look at who owns each finalist's top search results (§2) and offer a narrower question when big or long-standing channels hold them. Save as `"competition"`.
   - **Comment ask**: `Off` · `On (recommended)`: one spoken question at the end of the idea it is about, which viewers answer from their own experience ("Which of the three do you skip?"), shown on screen and repeated by the pinned comment. Comments are an early signal that a video holds people. Save as `"commentAsk"`.

Save them with `setup.mjs write $W --set preset=… --set pace=… …` (anything else comes from the config and the preset; anything set here wins). The result looks like this:

```json
{
  "preset": "clean",
  "level": 2,
  "minutes": 12,
  "language": "en",
  "pace": 3,
  "voice": "af_heart",
  "animate": "auto",
  "captions": "auto",
  "sfx": "off",
  "music": "off",
  "illustrations": false,
  "imageMode": "day"
}
```

In Story teller mode, also recommend looks whose pictures carry the story (`presets.mjs` says which ones illustrations "carry", e.g. `illustrated-explainer`, `sketch-explainer`): the look's `imageStyle` is what keeps a hundred pictures in one style. Add `"mode": "storyteller"` and `"illustrations": true` to `style.json`, and `"characters"` once the script names recurring people or places (§4).

Read the preset's `style.md` before writing the script: a story preset changes how the script is told, not only how it looks.

**New look from a folder**: make it a preset (`styles/my-<name>/`, see `styles/README.md`: the `my-` prefix keeps the user's own look out of git when the skill is a clone), or for a one-off put `"style": "story"`, the folder and a `theme` straight into `$W/style.json`. Build the theme from the moodboard:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/moodboard.mjs <folder> --out $W
```

- It prints each image's dominant colours, the overall palette (dark → light) and any font files in the folder, and writes `moodboard-sheet.png`.
- `Read` the sheet and up to ~12 images. Then write `$W/moodboard.md`: the mood in a sentence, palette roles, type feel, texture, and what to avoid.
- Then fill the theme:
  - `ground`: the background. Usually the lightest; the darkest works for a night look, but then the slides read dark-on-light only on cards.
  - `second`: text and dark slides. ≥ 4.5:1 against `ground`.
  - `main`: numbers and bold. ≥ 3:1.
  - `accent`: highlights and the chapter eyebrow. The most saturated colour, clearly different from `ground`.
  - `display` / `body`: a bundled family (`Fraunces`, `Inter`), or `fontFiles: {"display": "<file in the folder>"}`.
  - `texture`: `grain` (default), `dots`, `paint` (MS Paint hand-drawn: white canvas, hand lettering, wobbly ink, `doodle` slides; set `marker` for the highlighter) or `none`.

```json
{
  "style": "story",
  "inspiration": "/abs/folder",
  "pace": 4,
  "voice": "af_bella",
  "theme": {
    "ground": "#e2d6c7",
    "main": "#18465f",
    "second": "#0d191d",
    "accent": "#c8743a",
    "display": "Fraunces",
    "body": "Inter",
    "texture": "grain"
  }
}
```

The renderer warns about weak contrast: fix the theme rather than ignore it. The inspiration images never go into the video or `$W/assets/`. Story mode also changes the script (script playbook, "Story-telling").

#### Click-bait level

"How hard should the titles and thumbnails sell?" One `AskUserQuestion`; the config's `video.clickbait` (or 3) first and recommended. A question takes 4 options, so offer `0 · Informational` ("What is prompt caching?"), `2 · Benefit-led` ("Cut your API bill in half with prompt caching"), `3 · Curious` ("The one setting that halves your prompt bill") and `5 · Clickbait` ("The tip that will make you save money with your prompts!"), each with its example title in the description, and say that "Other" takes 1 (descriptive) or 4 (bold). Save it with `--set clickbait=<n>`. It changes the packaging only (titles, thumbnails, a Short's title and cover, a TikTok caption's first line), never the script or the facts.

#### Title mode

"How should I propose this video's titles?" One `AskUserQuestion`; the config's `video.titles` first and recommended: `Decision model` (it measures which title features and openings win in the niche for this viewer and topic before the brief, reusing a recent analysis of the same niche when there is one; a few minutes and some API calls; needs `TYPESAFE_API_KEY`) · `Default` (the script playbook's rules). Save it with `--set titles=model|default`. `setup.mjs` switches `model` to `default` without the key and says so: tell the user in one line, with where the key goes.

### 2. Topic

**The topic sheet** is the config's `paths.topics` (default `./youtube-topics.csv`; on first use, create it by copying `references/youtube-topics.example.csv`: the header plus three example rows marked as examples in `notes`, which you remove once the user has real topics, or keep if they picked one): one row per planned video. Columns:

- Plan: `id` (`yt-NNN`, stable; never renumber), `format` (`long` / `short` / `live` / `community-post`), `category` (pillar), `status`, `category_slug`, `topic`, `title` (working title), `target` (the viewer's question), `excerpt` (the promise), `owner`, `slug`, `planned_date`.
- Demand: `main_keyword`, `us_monthly_volume`, `trend_12m`, `keyword_difficulty`, `supporting_keywords`, `real_proof` (what you can show on screen).
- Production and publishing: `video_folder` (`<workspace>/…`), `drive_folder_url` (where the final MP4 and thumbnails are kept), `published_date`, `published_title`, `youtube_url`, `thumbnail_winner` (`A` / `B` from Test & compare), `related_links` (blog post, docs, social posts, Shorts cut from it; `;`-separated).
- Results, filled once 30 days after publishing: `views_30d`, `ctr_30d`, `avg_view_pct_30d`, `subs_gained_30d`. Then `notes`.

Statuses: `idea` (not researched or approved yet), `to do` (approved), `draft` (video delivered, not uploaded), `scheduled` (uploaded, not live), `published`, `to ignore`. Rows a trend scan added (§10) say so in `notes`, with the viral videos behind them.

"Next topic" = the first `to do` long-format row by volume and proof; "do yt-012" (or "do #12") = that row. Use its title, keywords and proof in the brief. When a video is delivered, set its row to `draft` and fill `slug` and `video_folder`. With `publish: zernio`, `zernio.mjs check $W` prints the values to write (`scheduled` once Zernio has the post, `published` with `youtube_url` and the Shorts' URLs for `related_links` once they're live; §9b). Otherwise, when the user says it's uploaded or live, set `scheduled` / `published` and ask for whatever is missing from `published_date`, `published_title`, `youtube_url`, `drive_folder_url` and `thumbnail_winner`. New brainstorms add their winners as `idea` rows with the next free `id`. A `short` row that comes from one of the channel's long videos is made with §9 from that video's `$W`. Write the file with a real CSV writer (quoted fields contain commas); don't hand-edit columns.

**Topics from real customer questions (Zentesimal)**: when `integrations.zentesimal` is on and the connector is available, it's a demand source next to the CSV: `list_voc_anomalies` for rising themes, `search_indexed_results` for the questions customers actually ask (count them as demand), `ask_internal_qa` for the right answer to show as proof. Turn each theme into "how do I…" questions and cluster them as below. Never put a customer's name, email or message on screen or in the script: paraphrase and aggregate ("37 people asked this last month").

**If a source was read** (§1a), its title is the working topic: map it to a pillar in one line and go to §2c.

**If the user typed a topic or picked a row in §1a**, map it to a pillar in one line and go to §3 (a row: use its title, keywords and proof; `topics.mjs --id <id>` prints it).

**If they gave a CSV** (path, attachment or pasted), profile it first; don't read thousands of rows:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/csv-profile.mjs <file.csv> [--top 60] [--col <text column>]
```

It guesses the kind and prints the top rows by demand (volume/impressions/clicks if present, else frequency) and the most frequent words and phrases.

- **Queries CSV** (search terms, questions, prompts): cluster the queries into themes (same intent, not just shared words). A theme's demand is the sum of its rows. Long-tail clusters with many distinct questions make good long videos; a single huge head term usually doesn't.
- **ICP CSV** (role, industry, pains, goals, tools): read every row (they're few). For each ICP, what would they search the week they hit that pain? Turn pains into "how do I…" questions, then cluster those.
- **Both** may come together: ICPs choose _who_, queries choose _what_.

Build **8–12 candidates**, each with: working title, pillar, the viewer (ICP or query cluster), the promise in one sentence, idea seeds for the length, what real artifact can prove each idea on a slide, evidence (the CSV rows, with numbers). Drop candidates already covered: `ls <workspace>/` and skim each `brief.md`.

Score each 1–3 on:

| Criterion      | 3 means                                                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Demand**     | a top cluster by volume / frequency, or a pain most ICP rows share                                                                                    |
| **Fit**        | clearly one pillar; the channel promise in `channel.md` fits it                                                                                       |
| **Depth**      | enough distinct ideas for the length (§1a), each with real proof on screen, without padding                                                           |
| **Proof**      | the core claim can be shown with a real artifact (a prompt, a sheet, a screenshot, a number)                                                          |
| **Angle**      | a take the viewer hasn't heard (a first-hand test, a number, a result against what most people believe), not the summary the top results already give |
| **Shelf life** | still true in a year (prefer mechanisms over "new model X review")                                                                                    |

**The idea before the hook.** An idea is the topic, the angle and the substance that backs the angle. A great hook on a weak idea makes an average video; a strong idea with an average hook can still do well. A topic that scores 1 on Angle needs a sharper take before it's offered, however high its demand.

**Fit is also the channel's pattern.** Read the topic sheet's last 10 published rows: when they spread over more subjects than the channel's pillars, or a candidate sits outside them, say so in one line. YouTube learns who a channel is for from who watches several of its videos; uploads that go in ten directions give it nobody to show the next one to.

Then ask with `AskUserQuestion` (the only question after §1b): the top 3 (recommended first), each with its working title, pillar, evidence in a few words and the idea count. "Other" lets them steer. Keep the runners-up for the final message.

**`Brainstorm from a CSV` without a file:** don't stop at "send me a CSV". One `AskUserQuestion` with what can stand in for it: `I'll give a file` (a path in "Other"), `Paste notes or questions` (customer questions, comments, a list of ideas: clustered like a queries CSV, with no volumes), `Keyword research` (only when a keyword-data connector such as Manifold is in the session: its search-volume tools on 3–5 seed phrases from the channel's pillars, after a `dry_run` with the credit estimate shown to the user and a `max_credits` cap), and `Ideas from the pillars` (3 topics fitted to the channel's pillars and the viewer level, marked "no search data"; `references/video-ideas.example.csv` shows what a strong idea looks like). Never invent demand numbers.

**Competition check** (`"competition": "on"` in `style.json`, or when the user asks to validate): before the topic question, check who owns the 2–3 finalists' search results. A video can't win a place YouTube already gave to channels with years of watch time behind them: a new channel wins narrower questions first, then moves to broader ones.

```bash
node ${CLAUDE_SKILL_DIR}/scripts/competition.mjs check "<finalist 1's main phrase>" "<finalist 2's>" …   # YOUTUBE_API_KEY, ≈ 102 free quota units each
node ${CLAUDE_SKILL_DIR}/scripts/competition.mjs import <saved search.json> --query "<phrase>"         # a YouTube tool's search, saved to a file
```

Without the key, search with a connected YouTube tool (after its `dry_run` estimate, with a `max_credits` cap), save the JSON and `import` it; with neither, say so in one line and skip it. Per phrase it prints the top 5 with each channel's subscribers, views and age, and a verdict: `owned` (4+ results from channels with 100k+ subscribers, or a year old with 100k+ views), `contested` (2–3), `open` (0–1) or `unknown`. `--big <subscribers>` moves the line for a niche where 100k is small. Then:

- Score one more criterion, **Winnable** (3 open, 2 contested, 1 owned), and show it next to the others.
- For an `owned` finalist, propose a narrower question the same viewer asks (a sub-question, a specific case, a tool + task pair, the next step after the broad answer), check it too, and offer it next to the broad one: "Fewer people search it, but the ones who do find you."
- Put the verdicts and the phrases checked in `brief.md` under `## Competition`: `check … --save $W` keeps them in `$W/competition.json`, and `competition.mjs brief $W` writes the section.

Without the setting, a quick look at what already ranks is still fine when the user asks; if it costs credits, say the estimate first. For the whole niche (what is over-performing, not just what ranks), run a trend scan (§10). When a trend scan exists, its idea candidates (`trends.mjs latest`) are a topic source next to the CSV: offer them with the other brainstorm options.

### 2b. Research (only if chosen in §1a)

Before the brief and the script, find out what is actually known, and show the user where it comes from.

1. **Questions**: write the 5–10 questions the video has to answer (the viewer's question from the topic, each idea seed, every number or claim the promise depends on).
2. **Sources**: answer them from, in this order of trust: primary sources (official docs, papers with a DOI, standards, the maker's own page, public datasets), then reputable secondary ones (established publications, recognised experts), and the user's own files and the topic sheet for their own numbers; Zentesimal Internal Q&A for their own product's facts when `integrations.zentesimal` is on. Use web search (standard; extended for niche, recent or disputed facts) and open each page you cite: a search snippet is not a source. Never cite a page you didn't read, never invent a URL, title, author or date. To keep a copy of a page you read, `node ${CLAUDE_SKILL_DIR}/scripts/source.mjs fetch <url> $W --to research/sources/<n>` saves it under the video, apart from its own `source/`.
3. **Write `$W/research.md`**:
   - the questions, each answered in 1–3 sentences with its source numbers (`[1]`, `[2][4]`);
   - **Sources**, numbered: `[n] Title · publisher or author · URL (or repo path) · published date · accessed date · primary / secondary · what it supports`;
   - **Conflicts and open questions**: where sources disagree, what couldn't be confirmed (those claims stay out of the script or are said as uncertain);
   - **Angle**: what the research suggests the video should say, and anything that changes the topic's promise.

   Key claims need 2 independent sources, or 1 primary one. Prefer sources under 2 years old for anything that changes fast (models, prices, features).

4. **Show it and wait**: post the findings in a few lines and the numbered source list, then one `AskUserQuestion`: `Go ahead with this research (recommended)`, `Dig deeper first` ("Other" names what: a question, a source to add or drop), `Change the angle`. Don't start §3 until they go ahead. If they add sources, read them and update `research.md`.

From here on the research is the fact base: `brief.md` cites its sources by number, every number or claim in `script.md` traces to one (when it isn't obvious, add `<!-- [n] -->` on its own line under it: the voice and the checker skip lines that start with `<!--`, but would read one at the end of a spoken line), and the description in §6 gets a **Sources** list.

### 2c. From a post, page, doc, PDF or transcript (when the user gives one)

The video starts from something that exists: their blog post, a docs or help page, a doc, a PDF, the transcript of a talk or a podcast, or someone else's article. It is retold for the ear and the screen, never read aloud.

1. **Read it** (already done in §1a when the request came with it):

   ```bash
   node ${CLAUDE_SKILL_DIR}/scripts/source.mjs fetch <url | file> $W   # → $W/source/source.md, meta.json, map.json
   ```

   - A URL is read as HTML (a PDF link as a PDF). A page built by JavaScript: `--browser` (tried by itself when the plain page has almost no text). Behind a login or a paywall: ask the user to save the page (HTML or PDF) or paste the text.
   - Files: `.md`, `.txt`, `.html`, `.srt` and `.vtt` (subtitles become paragraphs that start with their `[mm:ss]`), `.pdf` (with `pdftotext`) and `.docx` (with `pandoc`); `--kind transcript` for a transcript saved as `.txt`. Exit 3 means the tool is missing: read the file with your own tools (`Read` reads PDFs; a Google Doc through a Drive connector), save its text as `$W/source/source.md`, then `source.mjs map $W`.

2. **Clean it**: skim `source.md` and delete what isn't the content (cookie and newsletter boxes, share buttons, "related posts", a site menu the PDF kept), then run `source.mjs map $W` again.
3. **Read the map** (`source.mjs map $W` prints it; `map.json` has everything): the sections (✓ = an idea candidate), the figures (each sentence with a number, with its section or `[mm:ss]`), the images, tables, code and quotes (candidates for proof on screen), and the recommended length, ideas and research, with notes (a short source needs research; a long one holds more than one video; a transcript has no headings).
4. **Turn it into a video**, in the brief's outline (§3, approved in §3b):
   - **The promise** is what the viewer gets, at their level, not the source's title: sharpen it ("How to cut repeat tickets" becomes "the 3 questions behind 60 % of your tickets, and the reply that closes each").
   - **The ideas** come from the ✓ sections: merge or drop them to the length's count, and order them for video (the strongest easy one first, the best after the mid hook), which may not be the source's order. Its intro, conclusion and FAQ feed the hook, the summary and the pinned comment.
   - **The proof**: the source's tables, figures, code and images are the first candidates. Cite each in the brief (`[S: <section>]`, or `[S 12:30]` in a transcript).
   - **A long source** (a 40-minute talk, a 5,000-word guide): pick the part with the strongest promise and add the rest to the topic sheet as `idea` rows (§2), for later videos or Shorts. **A short one**: research is on (§2b), for the examples and proof it lacks.
   - **Its facts** are checked like any other (§3 › Facts to verify): an own post's numbers against the user's data where possible, someone else's against the primary source behind them. What the source says that is out of date is corrected, and the correction said.
   - **In another language** than the video: retell it in the video's language; quotes are translated and marked as such.
5. **Own or someone else's** (`sourceOwner` in `style.json`, asked in §1a):
   - **Own** (`own`: the user's post, docs or talk): its pictures can go on screen (`screens/shots.json` with `fetch` and `"own": true`, §5a), its tables become `table` slides as they are, and its wording can stay where it already works for the ear. The description links to it in its first lines (§6), the topic sheet row gets it in `related_links`, and tell the user they can embed the video in the post.
   - **Someone else's** (`third-party`): retold in the channel's words, with its ideas credited: say where an idea comes from ("as the Acme team found…") and put the credit on the slide (`table` `note`, `number` `label`: "Source: Acme blog, Oct 2026"). Quote a sentence or two at most, on a `quote` slide with the name. None of its pictures, charts or screenshots go on screen (redraw its numbers as your own credited `number` or `table` slide); its page is shown as a `screen` only for commentary, with the capture's credit. It goes first in the description's **Sources** (§6). If the video would be little more than the article read aloud, say so and propose an angle of your own (a test of its claims, the how-to for another viewer, a comparison).

### 3. Brief

Rename `$W` if the topic changed the slug.

**Title model first** (only with `"titles": "model"` in `style.json`; read [`references/title-model-playbook.md`](references/title-model-playbook.md) the first time). It needs the topic, the main keyword and the viewer, which are known now, and its hook findings can change the outline's first sentence. `$A` = `$W/analysis/`. Scripts: `node ${CLAUDE_SKILL_DIR}/scripts/title-model.mjs <command> $W` (`status` prints what's done and the next step).

1. **Plan**: `plan $W --init`, then fill `$A/plan.json` by hand or with `plan $W --fields '<json>'` (the viewer from the brief's audience and level, in their words; the main keyword; 8–16 queries this viewer would search; a niche regex).
2. **Reuse**: `reuse $W`. A sibling video's model under 30 days old with the same keyword, viewer and viewer level is offered in one line and copied with `reuse $W --from <its folder>` (free). Autopilot reuses it without asking. Nothing fits: `plan $W` for the cost of a new one. Tell the user the cost in one line. With a connector that bills credits, ask before spending in `checkpoints` and `hands-on`, capped by the plan's `maxCredits` (120 by default, about what a 16-query scan with transcripts costs).
3. **Data**: `fetch $W` with `YOUTUBE_API_KEY`; otherwise the connector route in the playbook (save each answer to `$A/scan/in/`, then `trends.mjs import --dir $A/scan …`). Neither a key nor a connector: say what would unlock it, write the titles the default way, and carry on.
4. `build $W`, then the transcripts of `hook-picks.json` when a connector gives them (`$A/transcripts/<id>.txt`).
5. `tag $W --dry-run`, then `tag $W`. Then **`sample $W`** (and `--set hooks`): read the 10 and fix any label wrong on 2 or more before going on (playbook › The steps).
6. `analyze $W`, then `show $W`.

It runs in the background of the brief: write the rest of the brief while it fetches and tags. Then write a **`## Title model`** section in `brief.md` after the outline. It holds:

- the 3–5 findings that matter for this video: winning features the video can honestly use, losing ones to avoid, and the best pair;
- your channel's gaps;
- the hook findings, each with its pairs (e.g. "topic in sentence 1: 7 winners to 3").

The outline's hook follows them unless there's a reason (say it).

Then write `$W/brief.md`:

- **`## Outline`, at the top**: the video in a few lines, the block the checkpoint shows (§3b) and the checker reads (format in `scripts/outline.mjs`; labels in English whatever the video's language):

  ```markdown
  ## Outline

  - **Promise:** the one sentence the hook, title and thumbnails keep
  - **Hook:** result: "the first sentence, as the voice will say it" · contrast: what the viewer believes or does now → what the video shows (one of the openings `script.hooks` allows)
  - **Ideas:**
    1. Working chapter title: the claim · proof: the real artifact on screen · catch: the honest limit
    2. …
  - **Mid hook:** after idea 2: the tease
  - **Summary:** checklist
  - **Approved:** pending
  ```

  As many ideas as the length holds (2–3 at 8–9 min, 3–4 at 10–13, 4–5 from 14), the strongest _easy_ one first and the best one after the mid hook. Every idea names its proof (a real artifact you can show; `mock` when there's no real shot, said so) and its catch. The hook's first sentence names the topic and its contrast is the gap the video closes (script playbook › The hook check): the outline is the cheapest place to get them right, and `outline.mjs` reports a hook line without its quoted sentence or its `contrast:`.

- topic, pillar, target viewer and **viewer level** (0–5, plus the developer audience when chosen, with what it means here: the terms the script may use and the ones it must explain or avoid, the comparisons it will lean on), **the promise** (one sentence the hook, title and thumbnails all keep);
- the ideas in order, each: claim · why it works · proof on screen (the exact real artifact for the slide) · the catch · bridge to the next. The strongest _easy_ idea goes first, the best one after the mid hook. Worked examples of a whole video in this shape, at levels 0–4 and 8–18 min (hook, intro, each idea's claim · proof · catch, mid hook, summary, outro, titles and the two thumbnail angles): `references/video-ideas.example.csv`, one row per video; use it as a model, never as content.
- **Facts to verify** (with research done, cite its source numbers and check only what it didn't cover): every model name, number, price, limit or availability claim, each checked with a web search (or the user's own files, the CSV, or Zentesimal Internal Q&A for their own product's facts when connected) and listed with its source and date. Unverified ones are flagged, not used. Claims the data doesn't support (e.g. _why_ rows were cut) stay out of the script;
- **From a source** (§2c): what it is (title, author, date, link, own or someone else's), which of its sections became which idea, and what was cut and why;
- the CSV evidence behind the topic;
- **Screens to show** (when an idea's proof is a product, an app or a web page): for each, the source (a public URL, an app behind a login, an image from docs or a help center, a file the user gives), the states to capture (before → after a click), the targets the voice will point at (the button, the menu, the result), and whether a real shot is possible. A real shot is proof; when it can't be had (no access, data that can't be shown even redacted), plan a `mock` and say so. Never invent what a screen shows: the labels come from the real page or the app's own source.

### 3b. Outline checkpoint (before the script)

The outline is the cheapest place to change the video: reordering ideas, swapping a proof or dropping a thin idea costs nothing now, and a rewrite of the script, the slides and the voice later.

**Checkpoints and Hands-on: always, before §4. Autopilot: show it in your message, don't ask.**

1. `node ${CLAUDE_SKILL_DIR}/scripts/outline.mjs show $W` prints the outline and what's missing from it (no proof or catch on an idea, the mid hook not between ideas). Fill the gaps in `brief.md` first.
2. Post it as a short block: the promise, the hook (its first sentence word for word, and its contrast), each idea on one line (`1. title: claim · proof · catch`, the mid hook between the ideas where it goes), the summary form, and any fact still unverified that an idea depends on (with `titles: model`, add the model's 2–3 strongest findings in one line). Then one `AskUserQuestion`, "The outline: write the script from it?" Options: `Write the script (recommended)` · `Change the ideas or their order` · `Change the proof` · `Change the promise or the angle`. Say in the question that "Other" or notes take anything specific ("swap 2 and 3", "drop idea 4", "show the real dashboard, not a mock", "the hook should be the failure").
3. Apply the change to `brief.md` (the outline and the brief under it: a new idea needs its proof and its facts to verify; a new promise changes the hook, and later the titles and thumbnails), show the new outline the same way and ask again, until they say go. For the outline block itself, `outline.mjs set $W --fields '<json>'` rewrites it from the fields you change (reordered ideas, a new proof, the mid hook) and puts the approval back to pending.
   **A new viewer** ("aim it at …", a different level or audience) changes more than the outline: write it with `setup.mjs write $W --set level=… --set audience=…`, rewrite the brief's viewer, and re-propose the click-bait level for that viewer in the same message (one line: the level and why). With `titles: model`, `plan.json`'s `icp`, `keyword` and `level` follow the new viewer, and a reused model built for the old one is dropped (`reuse` again, or build one).
4. Record it: `node ${CLAUDE_SKILL_DIR}/scripts/outline.mjs approve $W` (Autopilot: `--how autopilot`, right after showing it). It writes today's date on the **Approved:** line; it refuses an outline with gaps.

### 4. Script

**Write from the approved outline**: its ideas in its order, the proof it names, the mid hook where it says. If writing shows an idea doesn't hold up (the proof can't be had, two ideas are really one), don't slip the change in: say what changed and why in one line, and in Checkpoints and Hands-on ask before going on. `script-stats.mjs` fails while the outline is still pending (not in Autopilot) and warns when the ideas or the mid hook moved away from it.

Write `$W/script.md` exactly in the playbook's format (`## [HOOK]`, `## [INTRO]`, `## [IDEA 1] <chapter title>`, …, `## [MID HOOK]`, …, `## [SUMMARY]`, `## [OUTRO]`; cues on `>` lines; `> CHANNEL` and `> SUBSCRIBE` markers where the reminders go; with `"commentAsk": "on"`, one `> COMMENT` right before the spoken question at the end of the idea it is about, script playbook › Comment ask), with `> SLIDE {…}` cues **as dense as the pace asks** (pace table in the video playbook: a cue per 1–3 lines at pace 1–2, a cue per line at 4, a visual per sentence at 5; lists as `points` with `reveal` from pace 3). The mid hook's subscribe ask uses a `subscribe` slide; the outro ends on an `end` slide. Give the abstract moments a picture: a `scene` (the ghost, a person or a robot acting it out) for the hook's situation, analogies, the catch and the subscribe lead-in, about one slide in five (one in three in the paint look, alongside doodles); an `illustration` only when generated illustrations are on (video playbook, "Pictures"). When the voice explains how things connect (a process, a loop, a concept and its parts, cause and effect), use a `flow` diagram instead of a `points` list, built one box per line with `reveal: "build"` (video playbook, "Diagrams"); at least one per video when the topic has a process in it. Illustrated look: about two slides in three are pictures (`scene` on the layered worlds `aurora` · `sea` · `dawn`, or `illustration` with `layers`), with `fx` particles, `marks` (pins, paths, rings) instead of lists, and a `camera` pushed into what the voice names (video playbook, "Illustrated worlds"; the preset's `style.md`). Story look: follow the playbook's "Story-telling" section. Write at the viewer level (`level` in `style.json`; script playbook › Viewer level): its words, its comparisons, its depth and its kind of proof. Open the hook with one of the openings the config's `script.hooks` allows and write the summary in `script.summary`'s form (`style.json` `"script"` overrides both; script playbook › Hook openings and summary form). Write for the ear: it's read by a voice. Write it in the `language` from `style.json`; for Spanish follow the script playbook's Spanish rules and translate the `channel.md` reminder and subscribe lines naturally (don't mix languages on screen or in the voice; product names stay as they are). **Mark the lines that need to land** with `> BEAT` on its own line right after them: the hook's promise, each idea's wow line (the reveal, the surprising number, the payoff), the mid hook's tease. The renderer leaves a beat there (3× the normal pause, ≈ 0.6 s) so the viewer takes the chunk in before the next idea, and it adds one by itself after the last line of every section but the outro (the conclusion), so don't mark those. Put the wow line on its own spoken line (a `> BEAT` after a line in the middle of a slide splits that slide's voice there). About one or two per idea; a beat after every line is just slow. Use the reminder and subscribe lines from `channel.md`, adapted to the video, never two identical ones.

**Product screens** (when the brief has "Screens to show"): a `screen` cue per spoken line that points at something, each with one `move` (zoom, spotlight, cursor + click, `then` the after-state), so the picture moves when the voice names the thing; the next cues leave out `shot` and continue on the same screen (video playbook › Product screens). Say what's on screen in the voice ("click **Add rule**"), using the page's own labels. A `mock` only where the brief planned one, and never as an idea's only proof (`script-stats.mjs` warns).

**Hook check (always, before the emotion pass).** The evaluator for the hook is the script playbook's hook check: topic clarity and on-target curiosity, judged against its four mistakes (delay, confusion, irrelevance, disinterest). Run `node ${CLAUDE_SKILL_DIR}/scripts/hook.mjs show $W`: it prints the hook's first three sentences and the first slide's words, read alone, as someone who never saw the title or the thumbnail, with the promise they must keep and the signals the words show. Answer the four questions, each `pass`, `fail` or `traded` (a deliberate trade-off) with the reason in a few words. With `titles: model`, read the brief's `## Title model` hook findings too: an opening the niche's losers favour (a greeting, "today I'll show you…", "stay until the end", a finished example first) is a `delay` or `disinterest` risk, so say why it's kept. When one fails, write three first sentences from different openings in `script.hooks`, keep the one that passes all four, put it in the script and check again. Record the result in `brief.md`, after the outline:

```markdown
## Hook check

- **First sentence:** "Nobody recorded this video."
- **Delay:** pass: the topic (a video nobody recorded) is in sentence 1
- **Confusion:** pass: one reading, everyday words
- **Irrelevance:** pass: "you" in sentence 2, a pain they have (a side project nobody sees)
- **Disinterest:** pass: implied contrast (a camera and a weekend, against one sentence)
```

`script-stats.mjs` warns while the check is missing, while a verdict is `fail`, and when the hook's first sentence no longer matches the one judged (or the approved outline's). If the first sentence changed from the outline's, say so to the user in one line. In Checkpoints and Hands-on the verdicts are shown with the first-30-seconds preview (§5b); in Autopilot, list them in the final message.

**Emotion pass (always, before the checker).** Reread the script as a listener and give it an emotional arc (script playbook › Emotion and delivery): the hook opens a question or a mystery about the topic it already named (intrigue, then suspense, then the surprise; withhold the answer, never the topic), every idea has a reveal the viewer feels (its wow line, `> TONE surprise`) and an honest catch (`serious`), the mid hook teases (`intrigue` or `suspense`), the reminders and the goodbye are `warm`. First fix the words (a question before the answer, the setup before the payoff, a short line after a long one, the number said on its own), then mark the lines with `> TONE <name>` on its own line right before them: about 10–30 % of the lines, never two suspense lines without a payoff. Then:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/script-stats.mjs $W/script.md
```

The checker times the script at **the chosen voice's own rate** (`scripts/voices.mjs`: Kokoro ≈ 185 words a minute at its default speed 0.92, OpenAI voices ≈ 170 at their default 1.1; `--wpm` overrides it), with the pauses inside each line capped at 0.2 s and only a breath between slides (the voice never waits for the pictures). Aim for **that many spoken words per minute of the target** (`minutes` in `style.json`): with Kokoro ≈ 1,500 for 8 min, 2,800 for 15, 3,700 for 20; with an OpenAI voice about 8 % fewer; the end slide adds 20 s on top. The render prints the voice's real rate (`voice: … wpm`); if it differs from `voices.mjs` by more than 10 %, update the number there.

It prints each section's words, demo time, start time and length, writes `teleprompter.txt` (spoken text only) and `chapters.txt`, and exits 2 on a hard problem: missing or out-of-order sections, a missing reminder, a subscribe ask in the first minute, the mid hook not between ideas, or a total more than a minute off the target (`minutes` in `style.json`, or `--minutes`; without one, outside 12–18 min). Fix and re-run until it passes; resolve its warnings too unless you have a reason (say it).

It also prints the tones and warns when the hook, an idea or the mid hook has no emotional turn, when suspense never pays off, and when the tones are too few (a flat read) or too many (over-acting); fix those like any other warning.

**Story teller mode** (`"mode": "storyteller"` in `style.json`): instead of the pace's cue density, follow the video playbook's "Story teller mode" and the script playbook's "Writing for Story teller": every sentence on its own spoken line, under its own `illustration` cue whose `prompt` draws what that sentence says (a concrete shot; a metaphor for an abstract line; never words); recurring people, places and objects described once in `style.json` `"characters"` and named `{Name}` in the prompts so they look the same in every picture; shots varied like a storyboard (wide, close, back out); other layouts only for real proof (`number`, `table`, `doc`, `chat`), about one sentence in five at most. `script-stats.mjs` fails a line with two sentences, a picture with two lines, a sentence over about 12 s and an undescribed `{Name}`, and prints how many pictures the video needs.

Then reread the script once as the viewer: does the first sentence pay off the title/thumbnail? If the emotion pass changed the hook's words, run the hook check again. Is every open loop closed? Is anything in the "avoid" list? Is any model output, screen or number invented instead of taken from a real artifact?

### 5. Video

#### 5a. Screens first (only when the script has `screen` cues)

Write `$W/screens/shots.json` from the brief's "Screens to show" (format: video playbook › Product screens), then:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/capture-screens.mjs $W            # every shot → $W/assets/screens/
node ${CLAUDE_SKILL_DIR}/scripts/capture-screens.mjs $W --list     # what was captured, sizes, target boxes
```

- **Logged-in apps**: the user signs in once in a visible window, and the session is saved to `<workspace>/.auth/<name>.json` (a live login: keep the workspace out of git, never share it). It needs their hands, so ask them to run it themselves (in Claude Code, with the `!` prefix): `! node ${CLAUDE_SKILL_DIR}/scripts/capture-screens.mjs --login myapp https://app.example.com --until /dashboard`. Shots with `"login": "myapp"` reuse it; when it expires, the script says so.
- **Redaction**: before every picture the script applies the config's `screens.redact` rules (e.g. the account name in the app's sidebar → "Demo Account"), the file's and the shot's `redact` rules, and blurs every email and phone number it sees (`"pii": false` turns that off). It prints what it changed. Still `Read` **every** PNG before using it: no customer names, emails, ticket text or numbers that aren't the user's to show; add a `redact` rule and re-capture if anything slipped through.
- **Images from docs or a help center**: add each image URL as a `fetch` shot (with `"page"` = the article URL for the credit).
- A target that isn't found stops it with exit 2 and lists what the page offers (buttons, links, headings): fix the selector, never guess coordinates for a real page.
- Then check the moves on the sheet and with `--preview` (below): the zoom lands on the target, the cursor clicks it, the after-state is the real result.

**Pictures first** (only if `illustrations` is on and the script has `illustration` cues or scene `bg: {"prompt": …}`):

```bash
node ${CLAUDE_SKILL_DIR}/scripts/gen-images.mjs $W --dry-run   # what would be generated, full prompts, free
node ${CLAUDE_SKILL_DIR}/scripts/gen-images.mjs $W             # generate the missing ones (billed)
```

Tell the user how many pictures it will generate before the real run (a `layers` illustration counts one per layer; cut-out layers come back on a transparent background). They land in `$W/assets/gen/` (named by a hash of prompt + look, so the renderer finds them and an edited prompt makes a new one). `Read` each: right subject, no text, no fake screens, fits the look, and matches `imageMode` (in `day`, a dark or night picture is regenerated unless its line is about the night). Regenerate one with `--force --only <hash>`. If the key or the network is missing, say so and swap those cues for `scene` slides rather than waiting. **In Story teller mode** that's 100–250 pictures: show the user the count and the 3 sample prompts from `--dry-run` and wait for their go-ahead before the real run. It generates 4 at a time (`--jobs`), at `medium` quality unless `style.json` `"imageQuality"` says otherwise; a re-run only generates what's missing, so an interrupted run resumes. Check them on the contact sheet (`render-video.mjs $W --slides` → `video/sheet.png`) rather than one by one: the same characters from picture to picture, the right subject, no text, light pictures in `day` mode; `Read` the odd ones at full size and regenerate them with `--force --only <hash>`. To change how a character looks everywhere, edit its `characters` description (every picture that names it is generated again: say how many first).

```bash
node ${CLAUDE_SKILL_DIR}/scripts/render-video.mjs $W --slides   # slides + sheet, ~10 s
```

Look, pace, voice and animation come from `$W/style.json`; `--pace`, `--voice`, `--speed` and `--anim auto|off` override it for one run. `Read` `$W/video/sheet.png` (every frame with its start time and duration; ▶ marks a slide that will animate, ⚠ one too long for the pace) and a few slides at full size, including the subscribe frames and every `scene`. Fix overflows, bubbles and slides too long for the pace (exit 2: add a cue, or `reveal` a list), and vary the layouts.

With animations on, check the motion on 2–3 slides before the long render (a scene, a list, a number):

```bash
node ${CLAUDE_SKILL_DIR}/scripts/render-video.mjs $W --preview s004,s012   # $W/video/preview-<id>.mp4, ~3 s each
ffmpeg -loglevel error -y -i $W/video/preview-s004.mp4 -vf "select='not(mod(n\,6))',scale=640:-1,tile=4x3" -frames:v 1 $W/video/strip-s004.png
```

`Read` the strip: things enter, settle, and the last frame matches the still slide.

#### 5b. The 30-second preview (before the full render)

```bash
node ${CLAUDE_SKILL_DIR}/scripts/render-video.mjs $W --first   # the opening ≈ 30 s → $W/out/first-30s.mp4 (--first 45 for more)
```

It voices and films only the slides that start in the first 30 seconds (cut at a slide boundary), exactly as the full render will: the real voice with its tones, the look, the pace, the animations and crossfades. About a minute. Its voice takes and clips are cached, so the full render buys nothing twice (with a paid voice, the preview costs only those 30 seconds of speech).

**Checkpoints and Hands-on: always, before the full render. Autopilot: skip it.**

1. Send `out/first-30s.mp4` with `SendUserFile` (`display: render`) and say in one line what it shows: voice, look, pace, animations, day or dark. Add the hook check in one line: the four verdicts from `brief.md`, and the reason for any `traded` one. Add one more line: what the viewer can already use at 0:30 (a number, a rule, a result). If the answer is "nothing yet", say so: that is where viewers leave (script playbook › Retention moves).
2. One `AskUserQuestion`, "The first 30 seconds: render the whole video?" Options: `Render the whole video (recommended)` · `Change the voice` · `Change the look, pace, animations, pictures, captions or sound` · `Edit the script`. Say in the question that "Other" or notes take anything specific ("slower", "less motion", "brighter", "the hook is too long").
3. Apply:
   - **Voice**: generate samples of 3 candidates reading this video's own hook (`voice-samples.mjs --lang <language> [--provider openai|elevenlabs] --text "<the hook's first lines>"`), offer them as in §1b › Voice, then `setup.mjs write $W --set voice=<pick>` and re-run `script-stats.mjs` (another voice reads at another rate).
   - **Look, pace, animations, pictures, captions, sound**: their §1b questions, then `setup.mjs write $W --set …`. Captions, sound effects and music re-render quickly (the voice and clips are cached). A new pace re-densifies the cues first (the pace table in the video playbook); new day or dark pictures regenerate the generated ones (say how many).
   - **Script**: edit `script.md` (the hook, a line, a slide), then `script-stats.mjs` until it passes. A new hook gets the hook check again (§4).
4. Re-render the preview (only what changed is redone) and ask again, until they say go.

Then the full render:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/render-video.mjs $W
```

About 6 minutes for a 13-minute video at pace 1–2. Pace 3–6 also renders a motion clip for every slide, which adds several minutes, and animations film each animated slide frame by frame (about 2–3 s a slide, so roughly 5 more minutes for 150 slides); the clips and the parts of the video are cached, so a re-render after a small edit encodes only the parts it touched (the voice is cached per slide too). It writes `$W/out/video.mp4`, `video.srt` and `chapters.txt` with the **real** chapter times. The end slide is held at least 20 s for the end screen. The first run sets up the Kokoro voice in `<workspace>/.tts/` (needs PyPI and github.com). Needs `ffmpeg` on the PATH (§0).

Verify:

- video and audio durations match (`ffprobe`), and the length before the end slide is within a minute of the target (the renderer warns otherwise);
- a frame grabbed one second after each chapter time shows that chapter's card;
- the delivery: the render prints how many lines carry each tone; read the hook's and one idea's subtitles in `out/video.srt` and check the gaps before the reveals are there (a held breath of about half a second), and send the user the hook as a short clip if they want to hear it before the full video;
- the last 20 s are the end slide.

### 6. Packaging

Write `$W/youtube.md`, in the video's language and at the viewer level (plain outcome words in titles at 0–2, the precise technical term at 4–5): 3 title options (≤ 60 chars, recommended first) at the video's click-bait level (`clickbait` in `style.json`; [script playbook › Titles](references/script-playbook.md#titles): at 3, the default, one with a number the video proves and one with a curiosity gap, never a topic label; at 0–1 the topic named plainly; at 4–5 a harder tease the video still pays off), the description (2-line promise with the main search phrase from the CSV, what's inside, the chapters from `out/chapters.txt`, links mentioned in the video, a **Sources** list when §2b ran (`research.md`'s numbered sources that the final script uses, as `[n] Title — URL`); with a source (§2c): `own` puts a link to it in the description's first lines ("The full guide: <url>"), `third-party` puts `Based on: <title> by <author> — <url>` first in the Sources list, then the footer from `channel.md`, then, unless the config has `"credit": false`, the credit line below), 5–10 tags from the CSV, the pinned comment (below), and the end-screen pointer (the video or playlist to send viewers to next).

**Title brief first, every mode.** Before any candidate, write three lines in `youtube.md` (script playbook › Titles): the **viewer** in their words (the brief's, after any change at the outline), the **job** they click for (the outcome or the pain gone, not the tool) and the **level** with the shapes it asks for. Every title passes the **viewer test**: that viewer, scrolling, sees their own outcome in it. A list of what the tool does fails it.

**With `titles: model`** (and `$W/analysis/model.json`): read the top outliers in `analysis/report.md` (the biggest hits, at most 2 per channel, with the features each carries: take the move, never the words), then write 8–10 candidate titles to `$W/analysis/candidates.txt`, one per line. They keep the promise, pass the viewer test and come in the click-bait level's shapes (at 3: some with a number the video proves, some with a curiosity gap); then they use the winning features the video makes true, try the winning pairs and avoid the losing features (`title-model.mjs show $W`). Then rank them:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/title-model.mjs rank $W --file $W/analysis/candidates.txt   # → analysis/titles.md, rank.json
```

Each title gets the features it carries, its shape (number, gap, topic label), a **signal** (the product of their within-channel lifts: a direction, not a forecast) and its checks. Honesty checks beat the signal: drop a "free" the video doesn't deliver, or a number it doesn't prove. `titles.md` opens with **To offer**: the three that fit the click-bait level, best signal first (at 3, one with a number and one with a gap when a candidate has them), and a warning when the model was built for another viewer, level or keyword. Those three, after your own viewer test, go to `youtube.json` (`title`, `titleOptions`). `youtube.md` gets a **Title battery** line pointing to `analysis/titles.md`, and the final message shows the ranked battery so the user can pick another. Without the model (no key, no data), write the 3 options the default way and say why in one line.

Credit line (one line, last in the description of each long video, in the video's language; the only mention of the tool in the output; only when the user said yes at setup (§0) or the config has no `credit`; `"credit": false` removes it; Shorts' short descriptions don't carry it). Use the exact link, with no tracking added:

```
Made with the free Faceless YouTube Video Creator by Zentesimal: https://github.com/zentesimal/faceless-youtube-video-creator-skill
```

In Spanish:

```
Hecho con Faceless YouTube Video Creator, gratis y de código abierto, de Zentesimal: https://github.com/zentesimal/faceless-youtube-video-creator-skill
```

`youtube-meta.mjs` warns when the credit is on and the description lacks the link.

**Pinned comment (the user picks it).** Draft one comment per type in [script playbook › Pinned comment](references/script-playbook.md#pinned-comment) (`question`, `resource`, `next`, `vote`), in the video's language and specific to this video, and offer the best three in one `AskUserQuestion` ("Pinned comment: which one goes first under the video?"), recommended first. Each option's label is its type and a few words ("Resource: the prompt from 6:40"), its description the full comment. Offer a `resource` only with a real link: one said or shown in the video, a source from `research.md`, or one from channel.md › Links to offer that fits the topic; never invent a URL. Offer `next` only when the end-screen video is already published. Say in the question that "Other" takes edits or a comment of their own. Write the pick in `youtube.md` under **Pinned comment** (its type, then the text, then the other two under "Alternatives") and in `youtube.json` as `pinnedComment` and `pinnedCommentType`.

Then write the same as data to `$W/youtube.json`, the field-by-field metadata to paste into Studio's upload form (the recommended title; the description exactly as it should appear, chapters and the credit line included; plain text, no `<` or `>`):

```json
{
  "title": "Why ChatGPT forgets what you said",
  "titleOptions": ["Why ChatGPT forgets what you said", "…", "…"],
  "description": "…\n\n0:00 Intro\n1:12 …\n\n…footer",
  "tags": ["context window", "…"],
  "categoryId": "28",
  "language": "en",
  "madeForKids": false,
  "containsSyntheticMedia": true,
  "thumbnails": ["thumbs/thumb-A.png", "thumbs/thumb-B.png", "thumbs/thumb-C.png"],
  "captions": "out/video.srt",
  "pinnedComment": "Which one burns you most often: the forgotten instruction, the made-up source or the miscounted list?",
  "pinnedCommentType": "question"
}
```

**Playlist** (when `style.json` has one: `setup.mjs` wrote `{key, id, title}` or a bare ID; never for a Short): add it to `youtube.json` as `"playlist": {"id": "PL…", "title": "…", "url": "https://www.youtube.com/playlist?list=<id>"}`, put a "more episodes" line with that URL in the description right before the footer (in the video's language: `More episodes: <url>`, `Más episodios: <url>`), and make the playlist the end-screen pointer (the end screen's video element set to that playlist). `youtube-meta.mjs` checks the ID and that the URL is its own, and warns when `style.json` has a playlist `youtube.json` lacks (or another one) or the description doesn't link it.

`categoryId` 28 = Science & Technology (27 = Education). `language` is `style.json`'s `language`. On YouTube it becomes the video language and the title and description language, as the channel's tag for that language (the config's `identity.languages`, or channel.md's `YouTube languages` row: `es` → `es-ES` when the channel lists `es-ES`); `youtube-meta.mjs` prints it. Add `defaultLanguage` (title and description) or `defaultAudioLanguage` (what's spoken) to `youtube.json` only when one differs from that. `containsSyntheticMedia` is YouTube's "altered or synthetic content" disclosure. **It is `true` whenever the video uses AI**: an AI voiceover (every video but a presenter's) or generated illustrations. `youtube-meta.mjs` fails `false` on such a video, and with Zernio it goes to YouTube as the video's AI disclosure (Studio shows "Altered content: Yes"). Only a presenter's own recording with no generated pictures can leave it `false`. Check it (again after §7, once the thumbnails exist):

```bash
node ${CLAUDE_SKILL_DIR}/scripts/youtube-meta.mjs $W   # local, no network; exit 2 = fix youtube.json
```

It checks YouTube's limits: title ≤ 100 characters, description ≤ 5,000 bytes, tags ≤ 500 characters, no `<` `>`, chapters starting at 0:00 (at least 3, each ≥ 10 s) and matching `out/chapters.txt`, thumbnails ≤ 2 MB, and the pinned comment (a known type, no placeholder link, one link at most, ≤ 300 characters recommended, not a generic "Thoughts?" or a subscribe ask), and the playlist when there is one (a playlist ID, its own URL, linked from the description). It prints the playlist.

### 7. Thumbnails (A/B)

**Preferred styles** (playbook › Preferred styles): when `style.json` has `thumbs` (from the config's `video.thumbs`, a profile, or the request: `--set thumbs.prefer=versus,generated --set thumbs.avoid=number`), `thumbs.prefer` is an ordered list of layouts and angles to choose first, and `thumbs.avoid` a list to leave out. Without it, nothing below changes. With it:

- the gallery leads with every preferred layout that fits the video's claims, and leaves out the avoided layouts and angles;
- A and B are the first two preferred styles, in order, that the video can fill honestly (a `versus` needs two real sides with the video's own numbers); the rest is picked the usual way (the click-bait level's pair), never from `avoid`. The click-bait level still sets the words;
- `generated` in `prefer` keeps C generated; in `avoid`, there's no generated C;
- in autopilot, the picks come from this list: say which preferred styles were skipped and why;
- the user can still ask for an avoided layout in a review round.

**Gallery first** (playbook › Gallery round): before the A/B pair, show the claim in 6–8 layouts so the user picks from options. Draft one claim per angle (below), choose the 6–8 layouts that fit them (the playbook's table: a number → `number`, a before/after → `split` or `meme`, a real chat → `proof`, a risk → `redacted`, something new → `news`, a concept → `minimal` or `cinematic`, options → `tier`, steps → `notebook`, plus the template's `bold`, `card`, `versus`…), and write them in `$W/thumbs/gallery.json` (`"gallery": true`, one variant per layout named after it, each with its `angle`, `claim` and a one-line `hypothesis`). All free: no `generated` picture here.

```bash
node ${CLAUDE_SKILL_DIR}/scripts/render-thumbnails.mjs $W/thumbs/gallery.json --gallery
```

Fix any exit 2 or claim warning, `Read` `thumbs/gallery/gallery.png`, send it (`SendUserFile`, `display: render`) and ask with one `AskUserQuestion` (multiSelect) which 2–3 to test, listing each option as its layout and headline (up to 4 options a question: split the layouts across two questions when there are more). The picks become A and B (and C when there's no generated C) in `spec.json`. Skip the gallery only when the user already said which layouts they want, or with `autonomy: autopilot` (nobody is there to pick: choose the two strongest yourself, from `thumbs.prefer` first, and say why).

Write `$W/thumbs/spec.json` following the thumbnail playbook (headline words at the viewer level, like the titles): first draft one headline per **messaging angle** (`explain`, `desire`, `fear`, `curiosity`, `proof`, `contrarian`, `identity`, `news`, `joke`: playbook › Pick the angles first), then pick two from different angles (with `thumbs`, the preferred styles first; otherwise the pair the video's click-bait level calls for: number vs curiosity at 3, the default; playbook › How to use it). For each, ask what the claim looks like if it were literally true (playbook › Make the claim literal): that's the picture. **Every headline is a direct claim** (playbook › Say the claim): a flat statement of what the video proves, with its verb and its number or result ("IT CAN'T COUNT", "LONG PROMPTS FAIL", "OLVIDA A LOS 20 MENSAJES"), never a topic label ("HOW LLMS WORK"), a hype teaser ("THIS CHANGES EVERYTHING") or a question (only a `curiosity` variant may ask). Each variant carries a `claim`: the full sentence its headline asserts and where the video proves it (if you can't write it, the headline over-promises). One `hypothesis` ("A bets on desire, B bets on fear"), each variant's `angle`, words and image pulling the same way, ≤ 4 headline words each in the video's language, highlight on the tension word. Then:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/render-thumbnails.mjs $W/thumbs/spec.json
```

- Writes `thumb-A.png`, `thumb-B.png` (1280×720, < 2 MB; YouTube's limit) and `compare.png` (both at 640, 360 and 168 px wide with the title under them).
- **Exit code 2** = overflow, missing highlight, more than 5 words (22 on a `generated` joke sentence) or a `[name]` logo with no file: shorten, don't shrink.
- **Claim warnings** (`claims.mjs`): no `claim`, a question outside `curiosity`, a topic label, a hype word, a bare noun. Fix them before showing the user.
- Needs Playwright and Chrome (§0). Fonts are bundled; the logo is the config's `look.logo`, else `channel/logo.*`.

**Generated variant C** (playbook › Generated thumbnails): when `style.json` has `"generatedThumbs": true` (setup turns it on whenever it finds an OpenAI key, whatever the voice and pictures; the summary's estimate already counted the picture), **always add a third variant, C, as `generated`** (unless `thumbs.avoid` lists `generated`), next to the template A and B: Test & compare takes three, so the generated picture gets tested without giving up the A/B hypothesis. Add it to `hypothesis` ("…, C bets on a generated picture of the claim made literal"). Default C is a `joke` sentence (set-up + punchline, ≤ 15 words, punchline highlighted) over a picture of the claim made literal (no joke that lands? C takes the stronger of A's and B's claims, same words, with a generated picture: then it tests the picture against the template), with the presenter's likeness when they give a photo (`image.photo`), or the channel's mascot acting it when there's no photo or to test the face against the mascot (`"character": "mascot"`; the kit's `mascot.png` is its reference when there is one; `"character": "<picture>"` for any other drawn character). A product the video is about may appear by its logo (`[google]` in the text, file in `$W/thumbs/logos/`, supplied by the user). For a louder C (lists, experiments, levels 0–2, or when the user asks for "the reaction-channel style"), add `"look": "reaction"` (playbook › Reaction look); with no OpenAI key, leave `image` out and list 1–3 `objects`: the template draws the background from the vector library (mascot + stickers + arrow), free. Make the picture before rendering:

```bash
node ${CLAUDE_SKILL_DIR}/scripts/gen-images.mjs $W --thumbs --dry-run   # the prompts, free
node ${CLAUDE_SKILL_DIR}/scripts/gen-images.mjs $W --thumbs             # thumbs/gen/<hash>.png
```

With `generatedThumbs` the cost was confirmed in the settings summary, so make it without asking again (`hands-on`: show the dry run and ask first). Without the setting, a generated variant is still an option (B or C) when the user has a picture of their own (`image.src`, no API call) or asks for one: then show the dry run and ask before paying. If the call fails (no key, quota, network), say so in one line and go on with A and B.

`Read` each picture (text side empty, face and props readable small, a character that looks like its reference, quoted labels spelled right) before `render-thumbnails.mjs`. A picture the user made elsewhere goes in as `"image": { "src": "…" }` with no API call.

`Read` `compare.png`, then each thumbnail. Check: each headline states its claim (would a viewer know what the video proves from the words alone?), readable at 168 px, one focal point, highlight on the right word, nothing in the bottom-right corner, A and B really differ by the hypothesis (C is the generated one), each picture says what its words say (a `fear` headline isn't over a cheerful scene). Fix the spec and re-render until every variant is clean.

#### Review with the user (repeat until approved)

The user approves the thumbnails before §8. Once your own check passes:

1. **Save the round**: copy `spec.json`, `thumb-*.png` and `compare.png` into `$W/thumbs/rounds/r<n>/` (n = 1, 2, …), so an earlier version can come back ("go back to round 2's B").
2. **Show it**: send `compare.png`, then `thumb-A.png` and `thumb-B.png`, (their paths; in a cloud or temporary environment, send the files, e.g. with `SendUserFile`). Add the hypothesis in one line, and one line per variant: its angle, headline, layout and picture.
3. **Ask**: one `AskUserQuestion` with one question per variant (A, B and C if there is one), e.g. "Thumbnail A (desire, 'WRITES FOR YOU'): approve or change?". Options: `Approve`, `Change the words`, `Change the picture or layout`, `Try another angle`. Say in the question text that "Other" or notes take specific feedback ("bigger mascot", "highlight FREE instead", "darker"). After round 1, put a variant that's already approved first, as `Keep as approved`.
4. **Apply** the feedback to `spec.json` for the variants that need it only, and leave the approved ones as they are, so the test stays fair. Turn vague feedback into concrete edits (playbook › Review rounds). Re-render (a full run, so `compare.png` shows the new pair) and repeat your own check. If a change moves a variant to another angle, rewrite `hypothesis` and say so. If the feedback breaks a playbook rule (a 7-word headline, text in the bottom-right corner), do it if they insist, but first say once what the rule protects. Exit code 2 still means shorten, not shrink.
5. **Log it**: append to `$W/thumbs/feedback.md` a line per variant per round: round · variant · the feedback · what changed. Read the last videos' `feedback.md` before drafting a new spec. It shows what this channel's owner likes.
6. **Repeat** from 1 until every variant is approved. If a variant hasn't been approved after 3 rounds, offer 3 fresh alternatives for it, each with a different angle or layout (extra variants `C`, `D` and `E` in the same spec, shown in one `compare.png`). The one they pick takes that variant's letter, and you delete the others from the spec.

Then re-run `youtube-meta.mjs` (the final files are ≤ 2 MB) and go to §8.

### 8. Deliver

Give the user the paths of every deliverable (the MP4 first). In a cloud or temporary environment, send the files (e.g. `SendUserFile`, MP4 first) and say they need saving: the workspace isn't kept.

Reply with, in this order:

1. Topic and why, in one line (with the evidence).
2. The video: length, size, voice, and the chapter list with real times.
3. The files: `out/video.mp4`, `out/video.srt`, `youtube.md`, `youtube.json`, `thumbs/thumb-A.png`, `thumbs/thumb-B.png` (and `thumbs/thumb-C.png`), `thumbs/compare.png` (the approved round; don't ask again), `thumbs/feedback.md`, plus `script.md` and `brief.md`.
4. How to publish:
   - Upload the MP4, paste the title, description, tags, category and the made-for-kids / altered-content answers from `youtube.json` (`youtube.md` is the readable version), set the language (Studio › Details › Show more › Language and captions: the video language and the title and description language `youtube-meta.mjs` printed), and upload `video.srt` as subtitles.
   - **End screen** (YouTube doesn't add it for you): Studio › Editor › End screen › template "1 video, 1 subscribe". Drag the elements onto the soft shapes on the end slide (the time the renderer printed, to the end). After the first video, "Import from video" copies it. With a playlist, set the video element to that playlist.
   - **Playlist** (when `youtube.json` has one): add it to that playlist (`playlist.title`) in Studio (Details › Playlists), so the "more episodes" link and the end screen lead somewhere.
   - Thumbnail › _Test & compare_ with A and B, and C when there is one (the hypothesis in one line, with each variant's angle; say C's picture is AI-generated).
   - **Pinned comment**: once the video is public, post `pinnedComment` from the channel's own account and pin it (the comment's ⋮ › Pin). Open a `resource` or `next` link once before posting to check it works.
   - Once per channel: Studio › Customization › Branding › Video watermark adds a subscribe button to every video automatically.
5. What needs the user:
   - claims to confirm (anything about their own work the data can't prove) and facts flagged as unverified;
   - hosts the network blocked (e.g. real screenshots), and screens planned but not captured (a login they need to do, a page that needs data);
   - which screens are real and which are `mock` (recreated): the mock slides carry their label on screen, but say it here too;
   - the channel handle (and avatar) in the config or the `channel/` kit if still a placeholder: the Subscribe slide shows them;
   - whether to change the look, pace, voice or extras (one `style.json` edit and a re-render);
   - when to judge it: at 30 days (the topic sheet's results), not at 48 hours. Many videos barely move for days and then climb for months, and changing the title or thumbnail early (outside Test & compare) can stop that;
   - once, unless the video came from a profile unchanged: save these settings for next time (`setup.mjs save <name> $W`, then `--profile <name>` or "same as last time");
6. Runners-up topics, one line each, so they can say "do #2".

With `publish: zernio`, item 4 becomes the plan from §8b (what Zernio will post and when) plus only what Zernio can't do: the end screen, Test & compare, pinning the comment, and the subtitles unless `uploadSubtitles` is on (and the playlist, when the long video went up by hand or Zernio couldn't set it: the summary says).

Never upload to YouTube or anywhere else from this skill, except through Zernio as in §8b and §9b, after the user said yes to that plan.

### 8b. Schedule with Zernio (only with `publish: zernio`)

Optional. Read [`references/zernio.md`](references/zernio.md) the first time (setup, what each field becomes, limits). Without `"publish": "zernio"` in `style.json`, skip this; with it but no key (`zernio.mjs status` stops with "no ZERNIO_API_KEY"), say so in one line and deliver the manual steps (§8) instead.

1. **Plan** (posts nothing; reads the connected accounts):

   ```bash
   node "${CLAUDE_SKILL_DIR}/scripts/zernio.mjs" status
   node "${CLAUDE_SKILL_DIR}/scripts/zernio.mjs" plan $W --at "YYYY-MM-DD HH:mm"   # or --queue (next free slot) or --now; --thumb B, --visibility unlisted; --playlist none keeps it out of its playlist
   ```

   With `"uploadSubtitles": true` in `style.json` (`--subtitles` / `--no-subtitles` for one run), the plan sends `out/video.srt` (and each Short's `out/short.srt`) as a YouTube caption track in `youtube.json`'s language. The video's language goes too: YouTube's `defaultLanguage` and `defaultAudioLanguage`, the tag `youtube-meta.mjs` prints (TikTok and Instagram have no language setting); `plan` stops on a tag YouTube doesn't take and warns when the video's language isn't one of the channel's. A `spacing:` warning means the chosen time is too close to another post on the channel (references/zernio.md › Spacing): say it in the question and offer a time that clears it. When the request or the profile gives no time, ask for it in the question below (offer the next queue slot from `status` when there is one, and two sensible times). Fix any exit 2 (`PROBLEM:` lines) first. Warnings go in the question: a video over 15 min needs a verified channel, Zernio sets one thumbnail (Test & compare is still done in Studio). The long video goes in its own playlist by itself (`style.json`'s `playlist`, else `youtube.json`'s; `--playlist <id>` names another); the plan prints it and where it came from. Never set a default playlist in Zernio or on the account: it would put every upload, Shorts included, in it.

2. **Ask, always** (every autonomy mode, autopilot included: this posts to the user's channel): one `AskUserQuestion`, "Schedule the video with Zernio?", with the plan in the question (when, public or not, channel, title, thumbnail, playlist, first comment, subtitles). Options: `Schedule it (recommended)` · `Change the time or settings` · `Not yet, I'll publish by hand`. Approving the video or the thumbnails is not a yes to this.
3. **On yes only:** `node "${CLAUDE_SKILL_DIR}/scripts/zernio.mjs" long $W --confirm`. It uploads the MP4 and the thumbnail, creates the post and records it in `$W/publish.json`. A second run never posts twice.
4. **Say** it with the **publish summary** `long` prints at the end (saved as `$W/publish-summary.md`; `zernio.mjs summary $W` prints it again, offline), as it is: the table (the long video, when it goes public, its status and its YouTube URL when Zernio already has it), then the checklist of manual checks, problems first (what Zernio can't do: end screen, Test & compare, pinning the comment, the AI disclosure to confirm; the subtitles too when `uploadSubtitles` is off). Set the topic sheet row to `scheduled`.

### 9. Shorts (once the long video is approved)

Every long video can give **3 Shorts**: vertical (1080×1920), 30–45 s, each a standalone retelling of one moment, rendered by the same pipeline in the same look and voice, with burned-in captions. Offer them in §8's reply; start when the user says the long video is approved (or asks for Shorts from an existing `$W`). Rules and patterns: [`references/shorts-playbook.md`](references/shorts-playbook.md).

1. **Pick moments.** Read `$W/script.md` (and `out/timeline.json` for where things land). Propose **5 candidates** with `AskUserQuestion` (multiSelect, pick 3), one line each: the moment (an idea's wow line, the hook's paradox, a surprising number, a myth it busts), why it stands alone without the rest of the video, and a draft first line. Recommend the 3 strongest first.
2. **Write each mini-script** in `$W/shorts/<n>-<slug>/script.md` (n = 1–3): `## [HOOK]` (one line that lands in ≈ 2–3 s, on a slide that already shows the tension), `## [PAYOFF]` (the idea retold for someone who hasn't seen the video: 3–6 slides, one proof), `## [LOOP]` (a last line that leads back into the first, or "the full video is linked above"). Same `> SLIDE` / `> TONE` / `> BEAT` cues; no `> CHANNEL` / `> SUBSCRIBE`, no chapter, subscribe or end slides. Reuse the long video's wording only where it still works out of context.
3. **`style.json`**: copy `$W/style.json` and add `"format": "short"` (pace becomes ≥ 4 unless `pace` says otherwise; `"captions": false` turns the burned-in captions off). Pictures: reuse the long video's generated images by pointing `src` at them (`../../assets/gen/…`); a new `prompt` costs a generation.
4. **Check**: `node $SKILL/scripts/script-stats.mjs $W/shorts/<n>-<slug>/script.md` until it passes (it switches to the Short checks by itself). Then the hook check on its one line (`node $SKILL/scripts/hook.mjs show $W/shorts/<n>-<slug>`, script playbook › The hook check): it names the topic, says "you" and opens a gap. Rewrite a line that fails before the slides; say the four verdicts in one line when you show the Shorts.
5. **Slides**: `node $SKILL/scripts/render-video.mjs $W/shorts/<n>-<slug> --slides`, then `Read` `video/sheet.png`. Check: text inside the safe zone (below the top bar, left of the right-hand buttons, above the captions band), pictures framed so the cast is in view (`focus`: the x in the 1920 frame to centre on; `fit: true` shows the whole picture smaller), the first slide works as the frame people see when they scroll.
6. **Render**: `node $SKILL/scripts/render-video.mjs $W/shorts/<n>-<slug>` → `out/short.mp4` (1080×1920, captions burned in), `out/short.srt`, `out/short-timeline.json`. Grab 3 frames (`ffmpeg -ss <t> -i out/short.mp4 -frames:v 1 …`) and look at them: the captions are readable and don't cover the slide text.
7. **Cover** (a thumbnail for the Short, to win the click on the Shorts shelf, a channel's Shorts tab and TikTok / Reels grids): write `$W/shorts/<n>-<slug>/cover/spec.json` with `"format": "short"` and the same fields as §7's spec (shorts playbook › Cover). Draft one claim per angle from the Short's `[HOOK]` (a direct claim, as in §7) (not the long video's thumbnail words), pick two from different angles for A and B, ≤ 4 words each, highlight on the tension word. Layouts: `bold`, `question`, `title`, `mood`, `card` and the More layouts (`number`, `split`, `proof`, `redacted`, `news`, `minimal`, `cinematic`, `meme`, `tier`, `notebook`; no `chat` or `versus`). As in §7, a gallery round can come first (`cover/gallery.json` with `--gallery`). With `"generatedThumbs": true` in the Short's `style.json` (copied from the long video's), add **C as `generated`**: a set-up + punchline from the hook (≤ 10 words, 15 max), the headline always on top, the picture made tall (864×1536) with its subject in the lower middle (shorts playbook › Cover). Make its picture first, as in §7 (no second ask; `hands-on` asks):

   ```bash
   node $SKILL/scripts/gen-images.mjs $W/shorts/<n>-<slug> --thumbs --dry-run   # reads cover/spec.json; free
   node $SKILL/scripts/gen-images.mjs $W/shorts/<n>-<slug> --thumbs             # cover/gen/<hash>.png
   ```

   Then:

   ```bash
   node $SKILL/scripts/render-thumbnails.mjs $W/shorts/<n>-<slug>/cover/spec.json   # cover-A.png, cover-B.png, compare.png
   ```

   `Read` `compare.png` (each cover on the Shorts shelf with the title over its bottom, in a profile grid's 3:4 crop, and small), then each cover. Exit code 2 = text outside the cover's safe zone, too many words or a layout that doesn't fit: shorten, don't shrink. Then run §7's review loop with the user (rounds in `cover/rounds/r<n>/`, feedback in `cover/feedback.md`), except the last question is **which one ships**: YouTube has no Test & compare for Shorts. Once one is approved: `render-thumbnails.mjs …/cover/spec.json --pick <A|B|C>` → `cover/cover.png`.

8. **Packaging**: `youtube.md` + `youtube.json` in the Short's folder: title ≤ 70 characters (the hook as a statement or question, not the long video's title; at the video's click-bait level, which the Short's `style.json` carries: script playbook › Titles; with `titles: model`, write 3–5 candidates and rank them with `title-model.mjs rank $W/shorts/<n>-<slug> …`, which uses the long video's model, while the shorts playbook's rules still come first), 1–2 lines of description with the long video's URL in it, `#Shorts`, `longVideo` (the URL), `cover` (`cover/cover.png`), tags, language, `containsSyntheticMedia`, and a `pinnedComment` (a `question` or `vote` from the Short's moment: links in Shorts comments aren't clickable, the Related video does that job). No chapters, no A/B thumbnails. Then the same Short's captions for Instagram Reels and TikTok: `instagram.caption` and `tiktok.caption` in `youtube.json`, and an **Instagram Reels** and a **TikTok** section in `youtube.md`, in the Short's language. Hook as line 1, the search phrase in plain words, the full video named by the YouTube channel's handle (no link, no `#Shorts`), 3–5 topic hashtags at the end (at most 5 on Reels), a save-or-send ask on Reels; on TikTok the caption is the title: 250–450 characters in 3–5 lines, line 1 its title at the click-bait level, 1–3 emojis (2–4 in Spanish) on line 1 and on the save (📌) and comment (👇) asks, and `instagram.aiLabel` / `tiktok.aiLabel`: `true` for an AI voiceover, whatever `containsSyntheticMedia` says (Meta requires its label on realistic AI audio; shorts playbook › Instagram Reels and TikTok). `node $SKILL/scripts/youtube-meta.mjs $W/shorts/<n>-<slug>` until it passes. With `publish: zernio` and the long video not public yet, keep a placeholder in `longVideo` and in the description (`"[URL of the long video]"`): `youtube-meta.mjs` reports it, `zernio.mjs` accepts it and writes the real URL in (§9b).
9. **Deliver** the paths of each `out/short.mp4` and its `cover/cover.png` (send them in a temporary environment), plus how to publish: upload from YouTube Studio or the app, paste title and description (on Instagram and TikTok, that platform's caption instead), set `cover.png` as the cover where the upload offers it (the YouTube app's cover picker when it lets you add an image, TikTok's and Instagram's "Edit cover › Add from gallery"); otherwise pick the frame closest to it. Where `instagram.aiLabel` / `tiktok.aiLabel` is true, turn on Instagram's "AI info" and TikTok's "AI-generated content" label. **Related video** = the long video (Studio › the Short › Related video: no API sets it), publish a few days apart (after the long video), and add each Short's URL to the topic sheet row's `related_links`. With `publish: zernio`, the publishing part is §9b instead.

### 9b. Schedule the Shorts with Zernio (only with `publish: zernio`)

1. **Plan again**, now that the Shorts exist: `node "${CLAUDE_SKILL_DIR}/scripts/zernio.mjs" plan $W` (it keeps the long video already scheduled and plans each Short at its time + the `shortsSchedule` offset; `--shorts "+1d,+3d,+5d"` or `"+2d@19:00"` to change them). The long video went up by hand (no §8b): `plan $W --after <its YouTube URL>`, and the offsets count from now. Each Short goes to the connected platforms that have its caption; the plan says which are skipped and why. The spacing rule (a minimum gap and a cap per day on each network, counting the profile's other posts; [`references/zernio.md` › Spacing](references/zernio.md#spacing)) may move a Short to a later day: the plan says which and why, and the question below shows the moved date. `--no-spacing` only when the user asks to post at the planned times anyway.
2. **Ask, always**, as in §8b: one `AskUserQuestion` "Schedule the 3 Shorts?" with each Short's date, platforms and title. Options: `Schedule them (recommended)` · `Change the days` · `Not yet`.
3. **On yes only:** `node "${CLAUDE_SKILL_DIR}/scripts/zernio.mjs" shorts $W --confirm`. It writes the long video's URL into each Short's `youtube.json` when Zernio already has it. Otherwise, `check` adds the link to the Shorts' YouTube descriptions once the long video is up.
4. **Say** it with the publish summary `shorts` prints at the end, as it is: the table (every Short on every platform, with its date, status and link, and the platforms skipped) and the checklist (each Short's Related video, the comments to pin, the covers and AI labels to check, when to run `check`).

**Later runs.** When a `$W/publish.json` has posts that aren't `published` yet (the user asks "did it go out?", or works on that video again), run `node "${CLAUDE_SKILL_DIR}/scripts/zernio.mjs" check $W` first. It refreshes the statuses and URLs, links the long video from the Shorts, and prints the topic sheet values (`status`, `youtube_url`, `related_links`): write them to the row. It also prints the publish summary again with the live links: show the table and what's left on the checklist. A `PROBLEM:` line (a platform failed) goes to the user with Zernio's reason. To change a plan: `zernio.mjs cancel $W --confirm` (only posts not out yet; `--long` or `--short <n>` for one), then plan again. Only after the user asked for it.

### 10. Trend scan (on demand)

What is viral in the niche right now, why, and what to take from it: Shorts and long videos from a watchlist of keywords and channels, scored against their own channel, compared with the last scan. It runs when asked ("what's trending in my niche", "scan my competitors", "trend scan", "ideas from what's working"), not on a schedule; each run is a dated folder, and the next run reports what changed. Read [`references/trends-playbook.md`](references/trends-playbook.md) first. `$T` = `<workspace>/.trends/<YYYY-MM-DD>/`.

1. **Watchlist.** `node ${CLAUDE_SKILL_DIR}/scripts/trends.mjs watch` prints the channel kit's `trends.json` (keywords, competitor channels, language and region, window in days, formats, `minViews`, `exclude`, the credit cap `maxCredits` for paid tools; `byLanguage.<xx>` for a second-language channel, used with `--lang <xx>`) and what a fetch costs. Missing: draft it from `channel.md`'s pillars and the topic sheet's `main_keyword`s (5–8 keywords, 3–6 channels from the niche; template `references/trends.example.json`), show it, and confirm once with the user. Change it when they ask ("add @x", "also watch MCP").
2. **Source.** `trends.mjs fetch --dry-run` tells whether a YouTube API key is there (it stops with "no YouTube API key" without one); the session's tools tell whether a YouTube connector is.
   - `YOUTUBE_API_KEY` (environment or the project's `.env`): the free YouTube Data API (recommended). `fetch --dry-run` prints the requests and the quota (≈ 300 units a keyword, of 10,000 a day); then `fetch`. It gives subscribers, exact dates and each watched channel's median, so the outliers come out right away. No transcripts.
   - A connected YouTube tool (an MCP or connector with video search, a channel's videos, channel details and transcripts): search each keyword over the window, most popular first; list each watched channel's latest uploads (its median); then look up the channels the sheet lists under "Channels to size". If the tool bills per call, estimate the plan first and tell the user the total in one line, and stop at the watchlist's `maxCredits` (the score works with what's in). Save each response as JSON in `$T/in/` and import it: `trends.mjs import <file> --query "<keyword>"` (a channel's own uploads: `--listing`; a channel record: no flag). The expected fields are in the script's header.
   - Both: the API for search and stats, the tool for transcripts. Neither: say what would unlock it (a free key from Google Cloud with "YouTube Data API v3" enabled, or a YouTube connector) and stop.
3. **Score and compare.** `trends.mjs score` → `$T/sheet.md` (per format: the outliers, the fastest by views a day) and `candidates.json`; `trends.mjs diff` adds what's new, accelerating or gone since the previous scan. Read the sheet; drop off-niche rows (add a word to `exclude` if they keep coming back).
4. **Deep read** the top 5–8 outliers per format (trends playbook › Reading a viral video): the transcript when a tool gives it (save it to `$T/transcripts/<id>.txt`) and the thumbnail (`$T/thumbs/<id>.jpg`, from `candidates.json` › `thumbnail` or `https://i.ytimg.com/vi/<id>/hqdefault.jpg`; `Read` it).
5. **Report.** Write `$T/report.md` in the playbook's order: the scan, since the last scan, top outliers with why, deep reads, patterns (3+ videos, 2+ channels each), 8–12 idea candidates scored with §2's criteria, and the proposed skill changes (file › section, before → after, evidence). Post a short summary: the 3 biggest outliers, the strongest pattern, the best 3 ideas.
6. **Ask once.** One `AskUserQuestion` with two multiSelect questions: "Which ideas go into the topic sheet?" (up to 4 options, recommended first; "Other" takes numbers from the report) and "Which skill changes should I apply?" (the proposals by number and one line each; "Other" takes edits or "none").
   - Ideas: write the picks to `$T/ideas.json` (format in the playbook), `trends.mjs ideas --dry-run`, then `trends.mjs ideas`. It appends `idea` rows to the topic sheet with the next free ids and the evidence in `notes`, and skips near-duplicates of existing rows (say which). No sheet yet: create it from `references/youtube-topics.example.csv` first (§2), without the example rows.
   - Skill changes: a hook opening or summary form the script playbook already offers goes into the project's `faceless-youtube.config.json` › `script` (it survives skill updates). Anything else: edit the playbooks in `references/` (or this file) exactly as proposed, nothing more. They are the user's copy of the skill: say that a later update of the skill may overwrite them, and that a look-specific change can go in a preset's `style.md` instead.
   - **Autopilot** (the user said "just do it"): add the top 3 ideas, apply no skill change; list the proposals in the final message.
7. **Final message:** the folder, the cost (quota units or credits), the ids added to the topic sheet, the changes applied (files) and the ones left, and when a re-scan is worth it (a week for a fast niche).

Never copy a creator's lines, titles or thumbnails into a script, a row or a playbook: take the move, not the content.

### 11. Channel review (on demand)

What works on **your** channel, why, and what to change: your videos and Shorts ranked against your own median, the champions joined to the settings they were made with, then compared with your laggards, your niche, published benchmark ranges, your ICPs and your target keywords. It runs when asked ("what's working on my channel", "analyse my best videos", "review my channel", "why did this one do well"), not on a schedule; each run is a dated folder. Read [`references/champions-playbook.md`](references/champions-playbook.md) first. `$C` = `<workspace>/.champions/<YYYY-MM-DD>/`. Scripts: `node ${CLAUDE_SKILL_DIR}/scripts/champions.mjs <command>` (below: `champions.mjs`).

1. **Sources.** `champions.mjs sources` says what the project has (the Zernio and YouTube keys, the video folders, the topic sheet, the latest trend scan and its age); the session's tools say which connectors are there (Zernio, and a marketing-data one such as Manifold). Use what is there, in this order, and say in the report what was skipped and what would unlock it:
   - **Your numbers.** `ZERNIO_API_KEY`: `champions.mjs fetch --dry-run`, then `fetch` (every post of the profile on YouTube, TikTok and Instagram, also the ones not posted through Zernio, and each YouTube video's first 30 days). A Zernio connector instead: its post metrics for the profile over the last year, saved to `$C/in/zernio.json`, then `import $C/in/zernio.json --kind zernio`. Neither: `YOUTUBE_API_KEY` (`trends.mjs fetch --channels @<your handle> --no-keywords --since 365 --dir $C/yt`, then `champions.mjs import $C/yt/raw/api-channel-*.json --kind trends`; your latest uploads' public views, likes and comments only), or a YouTube connector's listing of your own channel (Manifold `youtube_get_videos`, `sort: "latest"`; saved, then `--kind manifold`). Nothing: say what would unlock it and stop.
   - **Impressions and click-through rate**: no API gives them. Offer once: "export YouTube Studio › Analytics › Advanced mode (Content, the range you want) › Export › CSV" → `import <file> --kind studio`. Without it, CTR stays empty.
   - **The niche.** A trend scan (§10) at most 7 days old: reuse it for free (`trends.mjs latest`). Older or none: with a YouTube connector, list the watchlist channels' latest uploads (their medians per format) the way §10 step 2 does, or run §10 if the user wants the whole scan. Without either, only the benchmark ranges (playbook).
   - **ICPs and keywords**: the config's `identity` (`audience`, `pillars`), the topic sheet's `main_keyword` and volumes, an ICP CSV if the user has one (§2). With a keyword tool (Manifold `seo_get_keyword_metrics` and the like): the champions' and laggards' main keywords plus the 5–10 keywords the ideas would target, in one call.
   - **Paid calls** (any connector that bills): estimate first (`dry_run`) and tell the user the total in one line; pass the cap (`max_credits`) from the config's `review.maxCredits` (default 25); with `checkpoints` autonomy, ask before spending. Never required: a review without them says what they would add.
2. **Join.** `champions.mjs join` links each video to the folder it was made in (`publish.json` URLs, then the topic sheet's `youtube_url` and `video_folder`) and reads its settings (`style.json`), title (`youtube.json`), thumbnail angles and the Test & compare winner (`thumbs/spec.json`, `thumbnail_winner`) and real length and slides a minute (`out/timeline.json`). Videos made elsewhere keep their numbers, without settings.
3. **Score.** `champions.mjs score` → `$C/sheet.md` (per platform and format: every video with its outlier ×, ★ champions, ▽ laggards, average view %, engagement and what it was made with; then what 2+ champions share, against the laggards) and `scored.json`. Fewer than 6 videos in a format is an **early read**: notes per video, no conclusions about settings, and the report says so.
4. **Compare and read** (playbook › Reading the comparisons): the top 3–5 champions and the 2–3 worst laggards: their thumbnails (`Read` `thumbs/rounds/…` or `https://i.ytimg.com/vi/<id>/hqdefault.jpg`), the hook (`hook.mjs show <folder>`, or the first 80 words of `script.md`) judged on the four checks of the script playbook's hook check (with its folder's `brief.md` › `## Hook check` when there is one), the title, the length. Then the champions against the laggards, the niche, the benchmark ranges, the ICPs and the keywords.
5. **Report.** `$C/report.md` in the playbook's order; post a short summary: the 3 champions and what they share, the biggest gap with the niche, the 3 strongest proposals.
6. **Fill the topic sheet.** `champions.mjs fill --dry-run`, show the cells, then `fill` (`views_30d`, `avg_view_pct_30d`, `subs_gained_30d` from Zernio's first 30 days; `ctr_30d` from a Studio export). It writes only what a source gave and never over a filled cell (`--overwrite` only when the user asks).
7. **Ask once.** One `AskUserQuestion` with two multiSelect questions: "Which changes should I apply?" (the proposals by number and one line each, recommended first; "Other" takes edits or "none") and "Which ideas go into the topic sheet?" (up to 4; "Other" takes numbers from the report).
   - Changes go where the playbook's table says: settings into a profile (`champion` by default: write the settings into a `$C/champion/style.json`, then `setup.mjs save champion $C/champion`) or the config's `video` defaults; hook openings and the summary form into the config's `script`; the look and image style into the config's `look`; thumbnail, title, Shorts and pace rules into the playbooks exactly as proposed (they are the user's copy of the skill: a later skill update may overwrite them).
   - Ideas: `$C/ideas.json` (the trends playbook's format, `evidence` = the champions behind each), `trends.mjs ideas --dir $C --dry-run`, then `trends.mjs ideas --dir $C`.
   - **Autopilot**: fill the columns, add the top 3 ideas, apply no other change; list the proposals in the final message.
8. **Final message:** the folder, what was read (sources, cost), the champions, the changes applied (files) and the ones left, the ideas added, and when a new review is worth it (30 days, or 3 more videos in a format).

A correlation is not a cause: a proposal changes one thing at a time, so the next review can tell whether it worked (say which videos will test it). Never copy another creator's lines, titles or thumbnails: take the move, not the content.

## Keys and `.env`

Every script reads its variables through `scripts/env.mjs`, always in this order: **the real environment** (shell, CI, the agent's settings) wins, then **`<project>/.env`** (the folder holding `faceless-youtube.config.json`, else the working folder). Nothing else is read, so where a value comes from is never a guess; `providers.mjs` prints it (never the value).

- Variables: `OPENAI_API_KEY` (OpenAI voices and generated illustrations), `ELEVENLABS_API_KEY` (ElevenLabs voices), `YOUTUBE_API_KEY` (the trend scan, §10, for free), `ZERNIO_API_KEY` and `ZERNIO_PROFILE_ID` (optional scheduling with Zernio, §8b, and your numbers for a channel review, §11), `TYPESAFE_API_KEY` (optional: the title model, `titles: model`, §3), `CHROMIUM_PATH` (a browser, only if Playwright finds none). The template with comments is [`references/env.example`](references/env.example).
- Syntax: `NAME=value`, `export NAME=value`, quoted values, `#` comments; the last definition wins.
- Models: the config's `models.speech` (default `gpt-4o-mini-tts`; a video's `voiceModel` wins) and `models.image`. `providers.mjs --check` asks the provider whether the key can use them (free); `--live` also sends one tiny speech request, the only way to confirm credit before a render. The voice and image scripts give the same advice when a real request fails.
- **Never** ask for a key in the chat, write one into a file yourself, or print one. The `.env` must be in `.gitignore`.
- A new service: its script calls `env('NEW_KEY')`, and the variable is added to `references/env.example` (and to `KNOWN` in `env.mjs`, so `providers.mjs` can describe it).

## Follow-ups (only when asked)

- **Social post** about the video's main lesson: 3 hooks + a 120-word post for LinkedIn or X, with the video link.
- **Third thumbnail**: Test & compare takes up to three; add `"C"` to `variants` and re-render.
- **Polish the thumbnails of an existing video** (or iterate on the Test & compare winner): from that `$W`, run §7's review loop from its current `thumbs/spec.json`. The next round number follows `thumbs/rounds/`.
- **Version in the other language**: translate script, packaging and thumbnail text into a sibling `$W` folder (`…-<slug>-es` or `…-<slug>-en`), copy `style.json` with `language` switched and a voice of that language, and render.
- **More or less emotion**: `"expressive"` in `style.json` (0 = one flat tone, 1 = default, 1.5 = more dramatic pauses and speed changes) and re-render (only the toned lines are re-spoken); or move `> TONE` cues in the script. A paid voice (`openai:…`, `elevenlabs:…`) acts the tones, not only times them.
- **More or fewer animations**: `"animate": "off"` in `style.json` for still slides, or `"animate": false` on a single cue to keep that slide still. `"camera": "off"` keeps the entrances but stops the camera moves (faster render); `"camera": "auto"` adds them to any look.
- **A listicle Short or Reel** ("20 tools, you need 4"): open on a `grid` whose `focus` pulls the 4 forward at the word that names them (`focusAt`), pin a `steps` row over the payoff (one item per slide, `current` stepping on), show a before/after or with/without as a `versus`, and if the user wants them, `"captions": "pill"` and `"sidekick": "on"` (its `react` on the punchlines). Each is its own choice: use the layouts where the content fits, and the settings only when asked (video playbook › Layouts, Overlays and pins).
- **Denser, louder, TikTok-style**: pace 6 (`"pace": 6`), `over` / `pin` cues on the slides that carry the story (a pinned meter the story fills, a sticker on the punchline, a chip naming the step), karaoke captions (`"captions": "karaoke"`, `**emphasis**` on the words to box), sound effects (`"sfx": "on"`) and a music bed (`"music": "<file>"`): each its own setting, so use only what the user asked for (video playbook › Overlays and pins, Captions, Sound).
- **Another voice / pace / look**: edit `$W/style.json` and re-run `render-video.mjs`. A new voice re-speaks every line (about 5 minutes). A new pace needs the cues re-densified first (re-read the pace table). A new look re-renders slides and thumbnails.
- **Presenter version**: the user records on camera instead: write `> DEMO (Ns): record live …` cues (script playbook) and skip §5.

## Reference files

- `references/channel.example.md` · `references/script-playbook.md` · `references/video-playbook.md` · `references/thumbnail-playbook.md` · `references/shorts-playbook.md` · `references/video-ideas.example.csv`
- `scripts/style.mjs`: the project config (`faceless-youtube.config.json`, defaults), `style.json`, fonts, theme checks, channel identity, browser (shared by every script).
- `scripts/csv-profile.mjs`: CSV profile for the brainstorm (no dependencies).
- `scripts/trends.mjs`: the trend scan (§10): `watch`, `fetch` (YouTube Data API, `YOUTUBE_API_KEY`), `import` (a YouTube tool's saved JSON), `score` (outliers vs the channel's median or subscribers, views a day → `sheet.md`), `diff` (vs the last scan), `ideas` (`ideas.json` → topic sheet rows), `latest`. Watchlist: `trends.json` in the channel kit (template `references/trends.example.json`).
- `scripts/competition.mjs`: the competition check (§2, `competition: on`): `check` (YouTube Data API, `YOUTUBE_API_KEY`) or `import` (a YouTube tool's saved search) → each phrase's top results, their channels and a verdict (`owned` · `contested` · `open` · `unknown`).
- `scripts/csv.mjs`: the topic sheet's CSV read and write (RFC 4180), shared by `topics.mjs` and `trends.mjs`.
- `references/trends-playbook.md`: what counts as viral, the deep read, patterns into proposals, videos into ideas, `report.md`.
- `scripts/champions.mjs` + `references/champions-playbook.md`: the channel review (§11): `sources`, `fetch` (Zernio: post metrics and each YouTube video's first 30 days, `ZERNIO_API_KEY`), `import` (`--kind zernio | manifold | trends | studio`), `join` (each video → its folder's settings), `score` (champions and laggards against your own median → `sheet.md`), `fill` (the topic sheet's 30-day columns), `latest`. Limits in the config's `review`.
- `scripts/title-model.mjs` + `scripts/title-labels.mjs` + `references/title-model-playbook.md`: the title model (`titles: model`, §3, §6, §9): `status`, `plan`, `reuse`, `fetch` (via `trends.mjs`), `build`, `tag` (JEV, `TYPESAFE_API_KEY`), `sample`, `analyze` (→ `$W/analysis/model.json`, `tags.csv`, `report.md`), `show`, `rank` (→ `titles.md`); the labels (yes/no definitions) and a title's shape.
- `scripts/source.mjs`: a video from a source (§2c): `fetch` (a URL, `.md`, `.txt`, `.html`, `.srt`, `.vtt`, `.pdf` with `pdftotext`, `.docx` with `pandoc` → `$W/source/source.md`, `meta.json`, `map.json`), `map` (the sections, figures, images, tables and the recommended length, ideas and research).
- `scripts/outline.mjs`: the outline checkpoint (§3b): `show` (the brief's `## Outline` and what it lacks), `approve` (today's date on its **Approved:** line).
- `scripts/hook.mjs`: the hook check (§4): `show` (the hook read alone, the first slide's words, the promise, the signals for delay, confusion and irrelevance, the four questions, and the brief's `## Hook check`); `hookSignals` and the brief's verdicts, shared with `script-stats.mjs` and `outline.mjs`.
- `scripts/script-reader.mjs`: reads `script.md` into sections, slides, spoken lines and cues, with their line numbers; shared by the checker, the renderer, `hook.mjs`, `gen-images.mjs` and `title-model.mjs`. It also runs in a browser.
- `scripts/jsonl.mjs` + `references/json-lines.md`: the `--jsonl` option of `render-video.mjs`, `script-stats.mjs`, `render-thumbnails.mjs`, `youtube-meta.mjs` and `gen-images.mjs`, for a program that runs them: stages, progress, problems and files as one JSON object per line. Don't use it when you run them yourself.
- `scripts/script-stats.mjs`: structure + length checker, emotion checks (tones), the hook check (signals; with a brief, a check missing, failed or stale), the setup gate and the outline gate (pending outline, ideas, mid hook or the hook's first sentence moved away from it); writes `teleprompter.txt` and `chapters.txt` (estimates).
- `scripts/tones.mjs`: the delivery tones (`> TONE`): pause before, speed, pauses inside, OpenAI instructions, ElevenLabs settings and tags.
- `scripts/presets.mjs`: lists the looks in `styles/` for the look question.
- `scripts/setup.mjs`: the settings summary (§1a): `propose` (every setting with its source, notes, cost and time), `write` (`$W/style.json` with `setup`), `last`, `profiles`, `playlists`, `save`.
- `scripts/providers.mjs`: which keys are set and where from; `--check` tests that they work with the models (`--live`: one tiny paid request), for the free-or-paid question (and the Zernio key, §8b).
- `scripts/env.mjs` + `references/env.example`: how every script reads variables (environment, then the project's `.env`) and the variables it knows.
- `scripts/render-video.mjs` + `assets/slide.html` + `scripts/tts.py`: slides, Kokoro voice, MP4 (motion + crossfades at pace ≥ 3, animated slides filmed frame by frame), subtitles, real chapters, `out/timeline.json`; `--preview` for single slides; `--first [30]` for the 30-second preview (§5b); a Short (`"format": "short"` or `--vertical`) at 1080×1920 with burned-in captions.
- `assets/scenes.js`: the `scene` layout's backgrounds (including the layered worlds `aurora`, `sea`, `dawn`), characters (ghost, person, robot), poses and props, drawn in the theme's colours.
- `scripts/capture-screens.mjs` + `scripts/screens.mjs`: product screens from `$W/screens/shots.json` (public pages, logged-in apps via `--login`, `fetch`ed images, your own files) into `$W/assets/screens/`, with target boxes, redaction and a source credit.
- `assets/screens.js`: the `screen` and `mock` layouts (frame, camera to a target, spotlight, cursor and click, the after-state, treatments; the recreated-UI kit).
- `assets/slide.html`: every layout, plus the illustrated-world engine (camera with parallax, `fx` particles, `marks`) and the animations.
- `scripts/gen-images.mjs`: generated illustrations and scene backgrounds (OpenAI Image API; model = config `models.image`), in the look's image style. Generates 4 at a time (`--jobs`); a `{Name}` in a prompt takes its description from `style.json` `"characters"`.
- `scripts/entrance.mjs`: the text entrances (`"entrance"`: `rise` · `auto` · `words` · `zoom-in` · `zoom-out` · `focus`): the setting, how `auto` hands them out across the slides, a cue's own check; `assets/slide.html` › `anim()` plays them.
- `scripts/overlays.mjs`: overlays and pins (`over`, `pin` / `unpin`, the `meter`, `grid` and `versus` layouts: checks and how pins carry across slides), the stepper and the sidekick (`addSteps`, `addSidekick`: the pins they add), word timing (karaoke and pill captions, an overlay's `at` word, pace 6's glued takes), the caption page, the caption, sound-effect, music, stepper and sidekick settings, and the synthesised sound effects; shared by `render-video.mjs` and `script-stats.mjs`.
- `scripts/storyteller.mjs`: Story teller mode (a picture per sentence): sentence splitting, the one-sentence-per-picture checks, `{Name}` characters, the camera moves; shared by `script-stats.mjs`, `render-video.mjs`, `gen-images.mjs` and `style.mjs`.
- `scripts/tts-setup.mjs` + `scripts/voice-samples.mjs`: Kokoro setup (cached in `<workspace>/.tts/`), and the samples for the voice question (Kokoro, OpenAI, or narrators from the user's ElevenLabs library; `--list` prints the library).
- `scripts/voices.mjs`: each provider's reading rate, default speed and default model (`eleven_v4`).
- `scripts/moodboard.mjs`: palette and font files from an inspiration folder (story look).
- `scripts/claims.mjs`: the direct-claim check on thumbnail and cover headlines (used by `render-thumbnails.mjs`); a `generated` joke sentence is judged by its punchline.
- `scripts/thumb-image.mjs`: the picture behind a `generated` thumbnail (its prompt, the presenter and character references, and `thumbs/gen/<hash>.png` path), shared by `gen-images.mjs --thumbs` and `render-thumbnails.mjs`.
- `scripts/render-thumbnails.mjs` + `assets/thumbnail.html`: A/B thumbnails and the compare sheet, in the video's look (`generated` draws the headline over its picture; `[name]` tokens draw logos from `thumbs/logos/`); a Short's cover at 1080×1920 (`"format": "short"`, `--pick` for the one that ships).
- `scripts/zernio.mjs` + `references/zernio.md`: optional scheduling with Zernio (§8b, §9b): `status`, `plan` (→ `$W/publish.json`), `long` / `shorts` (`--confirm`, after the user's yes), `summary` (the table of every resource with its link and the manual checks; `long`, `shorts` and `check` print it too, saved as `$W/publish-summary.md`), `check` (statuses, URLs, topic sheet values), `cancel`. Key `ZERNIO_API_KEY`; profile `ZERNIO_PROFILE_ID` or the config's `integrations.zernio.profileId`.
- `scripts/spacing.mjs`: the spacing rule between posts on one network (a minimum gap and a cap per day, the config's `publish.spacing`), used by `zernio.mjs plan` and `shorts`.
- `scripts/youtube-meta.mjs` + `scripts/packaging.mjs`: checks `youtube.json` against YouTube's limits (local, no network); a Short's rules in a Short's folder, plus its Instagram Reels and TikTok captions; warns on titles that only name the topic and on TikTok captions outside the niche's length or without emojis.
- `styles/`: one folder per look (`style.json` + `style.md` + `preview.png`); `styles/README.md` explains how to add one. `scripts/preview-style.mjs` renders a look's six sample slides (its `preview.png`, or a try before choosing).
- `assets/fonts/` (Fraunces, Inter, JetBrains Mono, Anton, Oswald, with their licences) · `assets/youtube/` (YouTube icon and Roboto for the Subscribe slide).
