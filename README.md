# Faceless YouTube Video Creator

[![skills.sh](https://skills.sh/b/zentesimal/faceless-youtube-video-creator-skill)](https://skills.sh/zentesimal/faceless-youtube-video-creator-skill)

**[Website](https://www.openvideocreator.com/?utm_source=github&utm_medium=oss&utm_campaign=faceless-youtube-video-creator-skill)** · [Quickstart](#quickstart) · [Changelog](CHANGELOG.md) · [Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md)

**A Claude Code skill that makes the whole faceless YouTube video, on your machine:** topic, script, AI voiceover, animated slides with illustrated scenes, subtitles, chapters, title, description and two A/B thumbnails. You type "make a YouTube video about how tokens work" and get an MP4 you can upload.

Built and used by [Zentesimal](https://zentesimal.com/?utm_source=github&utm_medium=oss&utm_campaign=faceless-youtube-video-creator-skill) for our own channel. Free and MIT-licensed.

![Frames from a video made with this skill](docs/preview.png)

## Quickstart

1. **Install the skill** in Claude Code:

   ```
   /plugin marketplace add zentesimal/faceless-youtube-video-creator-skill
   /plugin install faceless-youtube-video-creator@zentesimal-skills
   ```

   Or with the [skills CLI](https://skills.sh/docs):

   ```bash
   npx skills add zentesimal/faceless-youtube-video-creator-skill
   ```

   Or from npm, in your project's folder (it copies the skill into `.claude/` and never overwrites a file you changed):

   ```bash
   npx @zentesimal/faceless-youtube-video-creator
   ```

   Or copy `skills/faceless-youtube-video-creator/` into your project's `.claude/skills/` (or `~/.claude/skills/` for every project).

2. **Install the tools it renders with** (once): Node 20+, Python 3.10 to 3.14, `ffmpeg` (`brew install ffmpeg` · `sudo apt install ffmpeg`). `node skills/faceless-youtube-video-creator/scripts/setup-check.mjs` says what is missing and the command for each. The skill installs Playwright and the free voice model on first use. On Windows, use WSL.

3. **Ask for a video** in an empty folder:

   ```
   Make a YouTube video about why AI models make things up
   ```

   The first time, it asks four questions (channel name, what the channel is about, the look, extras) and saves them in `faceless-youtube.config.json`. Every video then starts with **one settings summary**: the topic, how technical your viewer is (or whether they're developers), the length (8–20 minutes), the language (English or Spanish for now), whether to research it first, free or OpenAI, the look, the pace, the voice and animations, each filled from your request, your config, a saved profile or your last video, with an estimate of the cost and render time. You say "make it", change a few things, or answer every question. You also choose how often it checks in with you: at each checkpoint, only at the end (autopilot), or at every step. It shows you **the outline** (the ideas in order, the proof each one shows, where the mid-video hook goes) to approve or change while that's still cheap, writes the script, renders **the first 30 seconds** for you to approve or change (voice, look, pace, animations, words), then renders the whole video and hands you the files.

   Or start from something you already have: **"Turn this post into a video: https://yourblog.com/post"** (a web page, a doc, a PDF, or a talk's or podcast's transcript work too). It reads it into clean text, proposes the length from it, and retells it for video: your own content can reuse its pictures and links back to it; someone else's is retold in your words and credited.

   Before picking a topic, you can ask **"what's trending in my niche on YouTube?"**: it scans the keywords and channels you watch, shows what is beating its own channel, adds the ideas you pick to your topic sheet and proposes playbook changes.

## What you get

For each video, in `videos/<date>-<slug>/`:

- `out/video.mp4`: 1920×1080, 8–20 minutes (you choose), AI voiceover over slides, loudness-normalised.
- `out/video.srt` and `out/chapters.txt`: subtitles and **real** chapter times for the description.
- `youtube.md`: three title options, the description, tags, a pinned comment (you pick one of three: a question for the comments, a link to a resource, the next video or a vote) and the end-screen plan.
- `thumbs/gallery/gallery.png`: the claim drawn in 6–8 layouts (a huge number, before/after, the real chat circled, a breaking-news bar, a meme, a tier list, a notebook…), so you pick which ones to test.
- `thumbs/thumb-A.png`, `thumbs/thumb-B.png` (and `thumb-C.png`, generated, with an OpenAI key): thumbnails that test one hypothesis, for YouTube's Test & compare. You review them before delivery, and the skill re-renders from your feedback until you approve them.
- `shorts/<n>-<slug>/out/short.mp4` (when you ask, once the video is approved): three vertical Shorts, 30–45 s, in the same look and voice, with burned-in captions, each with its `cover/cover.png` (a 1080×1920 cover image to upload with it) and a caption for Instagram Reels and one for TikTok, hashtags included.
- `source/` (when the video is made from a post, page, doc, PDF or transcript): `source.md` (the clean text), `meta.json` and `map.json` (its sections, figures, images and the recommended length).
- `script.md`, `brief.md`: the script (with every slide cue) and the brief behind it: the outline you approved, the research and its sources.
- `analysis/` (with the title model on, `"titles": "model"`): which title and opening features go with videos that beat their own channel in your niche, for this video's viewer and topic (`report.md`, `model.json`, `tags.csv`), and this video's candidate titles ranked against it (`titles.md`). The next video in the same niche reuses it.

For each trend scan (when you ask "what's trending in my niche?"), in `videos/.trends/<date>/`: `sheet.md` (the outliers and the fastest Shorts and long videos, and what changed since the last scan), `report.md` (why the top ones work, patterns, ideas, proposed playbook changes), and the raw data.

For each channel review (when you ask "what's working on my channel?"), in `videos/.champions/<date>/`: `sheet.md` (your videos and Shorts against your own median, the champions and laggards, what the champions share), `report.md` (deep reads, the niche and benchmark comparison, ICP and keyword fit, ideas, proposed changes), and the raw numbers.

## The whole flow

From finding the topic to a long video, its Shorts and the captions for Instagram Reels and TikTok. Each box stops for you where you see a ✋ (unless you choose autopilot), and nothing is uploaded for you.

```mermaid
flowchart TD
    subgraph research["1 · Find the topic"]
        direction TB
        trends["Trend scan of your niche<br/>keywords + competitor channels<br/>YouTube Data API or a YouTube connector"]
        outliers["Outliers and what's accelerating<br/>sheet.md"]
        deepread["Deep read of the top videos<br/>hook, title, structure, thumbnail<br/>report.md: patterns and ideas"]
        inputs["Your own sources<br/>an idea, a search-query CSV,<br/>keyword research, audience notes,<br/>customer questions"]
        sheet[("Topic sheet<br/>youtube-topics.csv")]
        trends --> outliers --> deepread
        deepread -- "✋ ideas you pick" --> sheet
        inputs --> sheet
    end

    deepread -. "✋ changes you approve:<br/>playbooks, config script" .-> script

    subgraph long["2 · Make the long video"]
        direction TB
        topic["✋ Pick the topic<br/>scored on demand, fit, depth, proof, shelf life"]
        settings["✋ One settings summary<br/>level, length, language, look,<br/>pace, voice, free or paid"]
        sources["Research with numbered sources<br/>optional · ✋ approve the findings"]
        brief["Brief<br/>angle, ideas, proof to show<br/>✋ approve the outline"]
        script["Script<br/>hook, intro, ideas, mid hook,<br/>summary, outro + slide cues<br/>checked by script-stats"]
        preview["✋ First 30 seconds<br/>voice, look, pace, animations"]
        render["Full render<br/>video.mp4 1920×1080,<br/>subtitles, real chapters"]
        package["Packaging<br/>3 titles, description, tags,<br/>✋ pinned comment, youtube.json"]
        thumbs["✋ Two A/B thumbnails<br/>reviewed until you approve both"]
        postsource["Or your post, a page, a doc,<br/>a PDF or a transcript<br/>read into clean text + a map"]
        postsource --> settings
        topic --> settings --> sources --> brief --> script --> preview --> render --> package --> thumbs
    end

    sheet --> topic

    subgraph shorts["3 · Vertical videos"]
        direction TB
        moments["5 moments that stand alone<br/>✋ you pick 3"]
        shortscript["Short script per moment<br/>hook, payoff, loop · 30–45 s"]
        vertical["Vertical render<br/>short.mp4 1080×1920,<br/>burned-in captions"]
        cover["✋ Cover image<br/>two designs, you pick one"]
        captions["Ready-to-paste captions<br/>YouTube Short title + link to the long video<br/>Instagram Reels caption + AI label<br/>TikTok caption + AI label"]
        moments --> shortscript --> vertical --> cover --> captions
    end

    thumbs -- "✋ long video approved" --> moments

    publish(["You publish, or ✋ Zernio schedules it<br/>YouTube · Instagram · TikTok"])
    thumbs --> publish
    captions --> publish
    review["Channel review<br/>your champions vs your laggards, the niche,<br/>benchmark ranges, your ICPs and keywords<br/>Zernio, a YouTube connector or key, a Studio export"]
    publish --> review
    review -- "30-day results" --> sheet
    review -. "✋ changes you approve:<br/>profiles, config, playbooks" .-> settings
```

## What it does

- **Topics with evidence**: from your idea, a keyword or search-query CSV, audience notes, or a topic sheet it keeps for you (`youtube-topics.csv`: ideas, statuses, links and 30-day results). It starts from three example rows (growing flowers, what Zentesimal does, peeling potatoes) that you replace with your own.
- **Research you can check**: optionally, before any script, it researches the topic and shows you the findings with a numbered source list (title, link, dates, primary or secondary); you approve, dig deeper or change the angle. The sources end up in the video's description.
- **A video from what you already have**: give it a blog post or page (a URL), a doc, a PDF, or the subtitles or transcript of a talk or podcast. `source.mjs` reads it into clean text (headings, tables, code, images; a transcript with its timestamps) and maps it: the sections that can become ideas, the figures that can be proof, and the length it fits. The video retells it for the ear (a better order for video, the promise sharpened for your viewer), never reads it aloud. Your own post: its pictures can go on screen and the description links back to it. Someone else's article: retold in your words with the ideas credited on screen and in the description, and none of its pictures reused.
- **An outline you approve before the script**: the promise, the hook's first sentence and its contrast, the ideas in order with the proof each one shows and its catch, and where the mid-video hook goes, in a few lines. Swap two ideas, drop a thin one or ask for a real screen instead of a mock while it costs nothing; the checker then holds the script to the outline you approved.
- **A script that holds attention**: hook, intro, 2–5 ideas (as many as the length holds) with proof on screen, a mid-video subscribe ask, summary, outro; a checker flags missing parts and wrong lengths.
- **A hook checked before anything is voiced**: every hook is read on its own and judged on four checks: the topic named in the first sentence (no warm-up), nothing to misread, the viewer in it ("you", a pain they already have), and a gap between what they believe and what the video shows. The verdicts go in the brief, the checker flags warm-up openings, long first sentences and hooks that never say "you", and the same checks score the hooks of viral videos and of your own best and worst videos.
- **Free local voiceover**: Kokoro voices (English and Spanish), no API key, or optionally a paid OpenAI voice or an ElevenLabs voice from your own library (sampled before you pick, `eleven_v4` by default) with your own key; it keeps talking (no dead air between slides), with a short beat after the lines that need to land.
- **A voice with emotion**: every script gets an emotional arc (a hook that builds intrigue and suspense, a surprise on each idea's reveal, a serious catch, a warm goodbye), marked line by line with `> TONE` cues. Every voice gets the timing (a held breath before the reveal, slower suspense, quicker wins); OpenAI and ElevenLabs voices act it too. The checker warns about a flat read or over-acting; `"expressive"` in `style.json` turns it up or down.
- **Slides that move**: pace 1–5, headlines that rise, come in word by word, zoom or sharpen out of a blur, lists that build, numbers that count up, doodles that draw themselves. Animations are optional.
- **An overloaded, TikTok-style edit when you want one**: pace 6 (a new visual every 1.5–2.5 s, hard cuts with a punch-in, a sentence voiced straight across its cuts), stickers, chips, cards and meters that pop in on the word that says them, a meter pinned across the cuts that fills when the story does, karaoke captions, sound effects (synthesised, nothing to license) and a music bed you supply. Each is its own setting and off unless you pick it, in long videos and Shorts alike.
- **Listicle motion for Reels and Shorts**: a wall of cards that pulls the few that matter into focus on the word that names them, a stepper pinned at the top that ticks off each item, a side-by-side "without vs with" that animates both sides and lights the winner, a sidekick (the mascot, a person or a robot) that reacts in a corner, and captions that pop each word in a pill. The layouts are there when the content fits; the stepper, the sidekick and pill captions are settings, off unless you pick them.
- **Characters and scenes**: a mascot, people and a robot in 9 poses with speech bubbles, 8 backgrounds and props, all drawn in your colours. Free and offline.
- **Thumbnails that state a direct claim**: each headline says what the video proves ("IT CAN'T COUNT"), not a topic label or a vague teaser, and the renderer warns when one slips in.
- **Thumbnails in styles common on the home feed**: a big outlined question, a documentary title, a moody one-liner or a question card, over the same scenes as the slides.
- **Joke thumbnails over a generated picture**: the claim made literal as one picture ("the best place to hide a dead body is the second page of Google", with a skeleton), your face from a photo you give (or your mascot acting the joke, from a picture of it), and the headline drawn on top so it's always spelled right. Optional, with an OpenAI key or a picture of your own.
- **Your look**: your palette, fonts and logo (`clean`), a hand-drawn MS Paint look (`paint-explainer`), pencil-and-ink sketches on warm paper (`sketch-explainer`), a data-first magazine look (`editorial`), an animated flat-vector world with a moving camera, particles and map pins (`illustrated-explainer`), or a new look built from a folder of images you like. See [Looks](#looks).
- **One summary instead of a questionnaire**: every setting (viewer level, topic, length, language, research, free or OpenAI, the look, the pace, the voice, animations) is proposed at once, with where each value came from and what it will cost; you confirm it, change a few things, or answer every question. The checker won't pass a script until the settings are saved.
- **Profiles and "same as last time"**: save a video's settings under a name (`setup.mjs save weekly <video folder>`) and start the next one from it, or from your last video.
- **Playlists for your series**: list your playlists once in the config and link each to the profiles that make its videos. A video made with that profile goes in its playlist: its description gets a "more episodes" link, the end screen points to the playlist, and Zernio adds it when it schedules the video. Shorts never go in one.
- **Choose how hands-on you are**: checkpoints (research, the outline, the 30-second preview, thumbnails), autopilot (it stops only before extra spend and at the end), or every question.
- **See the first 30 seconds before the full render**: the opening, voiced and animated exactly as the final video will be, in about a minute. Change the voice (samples read your own hook), the look, the pace or the words and re-render it in seconds; the full render reuses all of it, so a paid voice is never bought twice.
- **Made for your viewer**: it asks first how technical your viewer is (0–5) and writes to that level: plain words and everyday comparisons for newcomers, the precise vocabulary and a deeper dive for experts. Processes and loops become animated `flow` diagrams that build with the voice.
- **Optional generated illustrations** with the OpenAI Image API, in your look's style.
- **Story teller mode**: a generated illustration for every sentence, so the picture follows the voice like a picture book read aloud, with a camera move on each picture and a dissolve between them. Describe your recurring characters once and they look the same in every picture. About 100 pictures for an 8-minute video (billed by OpenAI; the skill gives you the exact count before anything is spent).
- **Product screens, animated like a demo**: list the screens an idea needs (a public page, your app behind a login, an image from your docs) and `capture-screens.mjs` captures them with Playwright, before and after a click, recording where each button is. On screen they sit in a browser, window or phone frame in your look, and the camera zooms into the option the voice names, spotlights it, a cursor clicks it and the real result fades in. Emails and phone numbers are blurred and your own redaction rules applied before every picture. When a real shot isn't possible, a `mock` recreates the UI in your look's style, always labelled "Recreated from …" on screen.
- **A channel kit**: one `channel/` folder with your channel brief, logo, avatar and the description, keywords and upload defaults to paste into YouTube Studio.
- **Upload-ready metadata**: `youtube.json` with the title, description (chapters included), tags, category and disclosure answers to paste into YouTube Studio, checked against YouTube's limits.
- **Shorts from every video**: it proposes five moments that stand on their own, you pick three, and each is rewritten as a 30–45 s Short (hook, payoff, a line that loops) and rendered vertically with big captions, ready to link to the long video. Each Short also gets a cover image (two designs on different angles, you pick the one that ships) and ready-to-paste captions for Instagram Reels and TikTok, written to each app's habits, with 3–5 topic hashtags.
- **Trend scan of your niche** (on demand): from a watchlist of keywords and competitor channels, it finds the Shorts and long videos that beat their own channel (views against the channel's median, or its subscribers), what is new or accelerating since the last scan, reads the top ones (hook, title pattern, structure, thumbnail angle), adds the ideas you pick to your topic sheet, and proposes changes to the playbooks (hooks, titles, thumbnails, Shorts, pace) that it applies only when you approve them. Free with a YouTube Data API key, or through any connected YouTube tool.
- **Channel review** (on demand): reads your own numbers on YouTube, TikTok and Instagram with Zernio (or a YouTube connector, a YouTube key, a Studio export for click-through rate). It ranks every video and Short against your channel's own median and joins each champion to the settings it was made with: look, pace, voice, length, title shape, thumbnail angle. It compares the champions with your laggards, your niche (a trend scan, or a connector such as Manifold), published benchmark ranges with their sources, and your ICPs and target keywords. It fills the topic sheet's 30-day columns, adds the ideas you pick, and saves the changes you approve: a `champion` profile, the config's defaults, the playbooks. Small channels get an "early read", with no conclusions drawn from too few videos.
- **Optional scheduling with Zernio**: with a [Zernio](https://zernio.com) key and `"publish": "zernio"`, it shows you the plan (when the video goes public, its thumbnail and first comment, and each Short's day and platforms), and only after you say yes it uploads the video to YouTube and schedules the Shorts on YouTube Shorts, TikTok and Instagram Reels a few days after it, with their captions, covers and AI labels. It also checks later whether they went out, and links the long video from the Shorts. After each upload it prints a publish summary: a table of every video and Short on every platform with its time, status and link, and a checklist of what's left to check by hand (the end screen, the comment to pin, each Short's Related video, covers and AI labels). It asks every time, even in autopilot.
- **Posts kept apart on each network**: with Zernio, the schedule counts the profile's other posts and keeps a minimum gap and a daily cap per network (`publish.spacing`), moving a Short to a later day and saying why.
- **Never uploads anything on its own.** You review and publish, or say yes to Zernio's schedule.

## Configuration

`faceless-youtube.config.json` in your project (created by the first run; full example: [`references/faceless-youtube.config.example.json`](skills/faceless-youtube-video-creator/references/faceless-youtube.config.example.json)).

| Key                                                          | Default                                                                  | What it sets                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `identity.name`, `identity.handle`                           | `My Channel`                                                             | the wordmark, the Subscribe slide, the description footer                                                                                                                                                                                                                                                                                                                                                                              |
| `identity.language`, `identity.languages`                    | `en`, `["en"]`                                                           | the default video language, and the languages the channel publishes in as YouTube language tags (`["en-US", "es-ES"]`): each video's language is set on YouTube with that tag                                                                                                                                                                                                                                                          |
| `identity.promise`, `audience`, `pillars`                    | —                                                                        | what topics fit and how the channel lines sound                                                                                                                                                                                                                                                                                                                                                                                        |
| `look.preset`                                                | `clean`                                                                  | the default look (`clean`, `paint-explainer`, `sketch-explainer`, `editorial`, `illustrated-explainer`, `dark-documentary`, `stick-figure`, `money-infographic`, `kinetic-type`, or your own in `styles/`)                                                                                                                                                                                                                             |
| `look.colors`, `look.fonts`, `look.logo`                     | neutral blue/amber, Fraunces + Inter, `channel/logo.*`                   | your brand on every slide and thumbnail                                                                                                                                                                                                                                                                                                                                                                                                |
| `look.mascot`                                                | `ghost`                                                                  | the default character in scenes (`ghost`, `person`, `robot`)                                                                                                                                                                                                                                                                                                                                                                           |
| `video.minutes`, `pace`, `voice`, `animate`, `illustrations` | `15`, `3`, `af_heart`, `auto`, `false`                                   | defaults for each video's settings summary (you confirm or change them per video; length 8–20 min)                                                                                                                                                                                                                                                                                                                                     |
| `video.clickbait`                                            | `3`                                                                      | how hard titles and thumbnails sell, 0–5: 0 informational ("What is prompt caching?") … 3 curious … 5 clickbait ("The tip that will make you save money with your prompts!"); each video confirms or changes it ([Titles](skills/faceless-youtube-video-creator/references/script-playbook.md#titles))                                                                                                                                 |
| `video.titles`                                               | `default`                                                                | how titles are proposed, asked once at setup: `default` (the title rules) or `model` (before the brief, it measures which title and opening features go with outlier views in your niche for that viewer and topic, then ranks a battery of titles against it; saved in the video's `analysis/` folder and reused; needs `TYPESAFE_API_KEY`) ([title model](skills/faceless-youtube-video-creator/references/title-model-playbook.md)) |
| `video.thumbs`                                               | —                                                                        | the thumbnail styles your viewers click: `prefer`, an ordered list of layouts and angles to choose first, and `avoid`, the ones to leave out, e.g. `{"prefer": ["versus", "generated"], "avoid": ["number"]}`; without it, A and B follow the click-bait level ([preferred styles](skills/faceless-youtube-video-creator/references/thumbnail-playbook.md#preferred-styles-thumbsprefer-thumbsavoid))                                  |
| `video.competition`, `video.commentAsk`                      | `off`, `off`                                                             | `competition: on` checks who owns each finalist's search results before the topic is picked and offers a narrower question when big channels hold them (`competition.mjs`, `YOUTUBE_API_KEY` or a YouTube tool); `commentAsk: on` puts one spoken comment question at the end of an idea, on screen too, repeated by the pinned comment                                                                                                |
| `script.hooks`, `script.summary`                             | `["result", "failure", "claim"]`, `checklist`                            | how scripts open and close: add `expert` or `old-way` to the hooks; `questions` or `auto` for the summary (script playbook)                                                                                                                                                                                                                                                                                                            |
| `profiles`                                                   | —                                                                        | named settings to reuse (`setup.mjs save <name> <video folder>`); one named `default` applies by itself                                                                                                                                                                                                                                                                                                                                |
| `playlists`                                                  | —                                                                        | your YouTube playlists: `"<key>": {"id": "PL…", "title": "…", "profiles": ["<profile>"], "note": "…"}`; a playlist proposes itself for videos made with a profile it lists (`--set playlist=<key>` or `none` per video; `setup.mjs playlists` lists them)                                                                                                                                                                              |
| `paths.workspace`, `topics`, `kit`, `channel`                | `./videos`, `./youtube-topics.csv`, `./channel`, `./channel/channel.md`  | where things live                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `models.image`                                               | `gpt-image-2.5-sunburst`                                                 | the image model for generated illustrations                                                                                                                                                                                                                                                                                                                                                                                            |
| `screens.redact`                                             | `[]`                                                                     | redactions before every product screenshot (e.g. `{"host": "app.example.com", "selector": ".account-name", "text": "Demo Account"}`)                                                                                                                                                                                                                                                                                                   |
| `publish.spacing`                                            | YouTube ≥ 20h, 1 a day · TikTok ≥ 8h, 2 a day · Instagram ≥ 20h, 1 a day | how far apart Zernio schedules posts on each network, counting the profile's other posts (`false` turns it off; [Spacing](skills/faceless-youtube-video-creator/references/zernio.md#spacing))                                                                                                                                                                                                                                         |
| `credit`                                                     | `true`                                                                   | the one-line credit at the end of each long video's description, asked once at setup (`false` removes it)                                                                                                                                                                                                                                                                                                                              |
| `integrations.zentesimal`                                    | `false`                                                                  | topics from your customers' real questions (below)                                                                                                                                                                                                                                                                                                                                                                                     |

Per video, `videos/<…>/style.json` overrides the length, look, pace, voice, extras and the `script` moves.

## Your channel kit

Everything about your channel lives in one folder, written by the first run and read by every video:

```
channel/
├── channel.md           # the brief: name, handle, promise, audience, pillars, channel lines, subscribe asks, description footer
├── logo.png             # your logo on slides and thumbnails (used when the config's look.logo is empty)
├── avatar.png           # your profile picture, also on the Subscribe slide (used when identity.avatar is empty)
├── mascot.png           # optional: your mascot's artwork, the reference when a generated thumbnail puts it in
├── banner.png           # optional: your channel banner, 2560×1440
├── watermark.png        # optional: the video watermark, 150×150
├── trends.json          # optional: the trend scan's watchlist (keywords and channels to watch, window, budget)
└── youtube-settings.md  # what to paste in YouTube Studio: description, keywords, links, upload defaults
```

Templates: [`references/channel.example.md`](skills/faceless-youtube-video-creator/references/channel.example.md) and [`references/youtube-settings.example.md`](skills/faceless-youtube-video-creator/references/youtube-settings.example.md). An older project with `channel.md` at its root keeps working.

## Working from a clone

If you cloned this repo and run Claude Code inside it, your own files live next to the skill and stay out of git (see [`.gitignore`](.gitignore)), so `git pull` brings updates without conflicts and `git status` stays clean. The first run writes them for you; to set them up by hand, copy the samples:

```bash
R=skills/faceless-youtube-video-creator/references
cp $R/faceless-youtube.config.example.json faceless-youtube.config.json   # brand, look, voice, paths
mkdir -p channel
cp $R/channel.example.md channel/channel.md                               # name, promise, pillars, channel lines
cp $R/youtube-settings.example.md channel/youtube-settings.md             # what to paste in YouTube Studio
cp $R/youtube-topics.example.csv youtube-topics.csv                       # your topic sheet
cp $R/env.example .env                                                    # only for the paid voices / images / trend scan
cp $R/trends.example.json channel/trends.json                             # optional: the trend scan's watchlist
```

Then drop your `logo.png` and `avatar.png` into `channel/` and edit the copies.

| Ignored                        | What it is                                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `faceless-youtube.config.json` | your channel's config: identity, brand colours and fonts, defaults                                                               |
| `channel/`                     | your channel kit (brief, logo, avatar, banner, YouTube settings, trend watchlist)                                                |
| `youtube-topics.csv`           | your topic sheet                                                                                                                 |
| `videos/`                      | every video's workspace: scripts, renders, thumbnails; trend scans in `videos/.trends/`, channel reviews in `videos/.champions/` |
| `.env`, `.env.*`               | your API keys                                                                                                                    |
| `skills/*/styles/my-*/`        | your own looks: name a new preset `my-<name>` and it stays private                                                               |
| `*.local.*`                    | any other personal file, e.g. `notes.local.md`                                                                                   |

Never edit the files in `references/` or a shipped look in `styles/` for your channel: copy them first (a look to `styles/my-<name>/`). Edits there are what `git pull` would conflict with.

To change the skill itself, run its tests before and after: `npm test` in `skills/faceless-youtube-video-creator` (Node's built-in runner, offline; see [CONTRIBUTING.md](CONTRIBUTING.md#tests)). GitHub Actions runs them on every pull request.

## Use from a program

Another program can run the scripts instead of Claude Code:

- **`--jsonl`** on `render-video.mjs`, `script-stats.mjs`, `render-thumbnails.mjs`, `youtube-meta.mjs` and `gen-images.mjs` prints stages, progress, problems and files as JSON lines ([format](skills/faceless-youtube-video-creator/references/json-lines.md)).
- **The engine** in [`mcp/`](mcp/) runs them as jobs: it starts a script in your project folder, follows its lines, cancels it together with everything it started, and runs one render per video at a time. Node 20+ on macOS or Linux, no dependencies.

```js
import { createEngine } from '<repo>/mcp/lib/engine.mjs'

const engine = createEngine()
const job = engine.start({
  project: '/path/to/project',
  script: 'render-video',
  args: ['videos/my-video']
})
job.on('event', (e) => console.log(e.type, e.stage ?? e.message ?? ''))
const result = await job.result // { ok, status, code, problems, warnings, files, … }
```

`job.cancel()` stops it. Start the same job again to pick up from what was finished. The rest of the API is in [`mcp/README.md`](mcp/README.md).

## Looks

![The nine shipped looks, six sample slides each](docs/styles.png)

Nine looks ship with the skill: `clean` (your brand), `paint-explainer`, `sketch-explainer`, `editorial` and `illustrated-explainer`, plus four modelled on what fast-growing faceless genres look like on YouTube today (a December 2026 study of their most-viewed recent videos and thumbnails; no channel copied): `dark-documentary` (mysteries, history, true crime), `stick-figure` (psychology and habits), `money-infographic` (money and economics) and `kinetic-type` (top-N lists, facts, motivation). Each folder in [`styles/`](skills/faceless-youtube-video-creator/styles/README.md) has its own `preview.png`. The previews use the free vector scenes; with generated illustrations on, `sketch-explainer`, `illustrated-explainer` and `stick-figure` pictures follow their own image style (the stick figures need them).

Try one before you pick it: `node scripts/preview-style.mjs <look>` renders the six sample slides in a few seconds, free (`--lang es`, `--theme '{"main":"#c0392b"}'` to try a colour). It works on your own `my-*` looks too.

A look can also carry its own CSS (`"css"` in its theme, a string or a list of lines) for what colours and fonts can't say: uppercase headlines, a solid highlight box, bigger screenshots. See `references/video-playbook.md` › Look.

## Requirements

### Required

| What                              | Why                                                                                                                          | Install / check                                                                            |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Claude Code                       | runs the skill                                                                                                               | https://claude.com/claude-code                                                             |
| Node 20+                          | every script                                                                                                                 | `node -v`                                                                                  |
| Playwright + Chromium (or Chrome) | renders slides and thumbnails                                                                                                | `npm install --prefix <skill folder>`, then `npx playwright install chromium` if no Chrome |
| Python 3.10 to 3.14 with `venv`   | the free Kokoro voice runs in its own virtualenv                                                                             | `python3 --version`                                                                        |
| `ffmpeg` (with `ffprobe`)         | encodes the video, checks durations                                                                                          | `brew install ffmpeg` · `sudo apt install ffmpeg`                                          |
| Network on the first run          | npm, PyPI and github.com: Playwright, kokoro-onnx, the voice model (~120 MB)                                                 | once; cached in `videos/.tts/`                                                             |
| Disk                              | ~300 MB for the voice setup; ~150 MB per 15-minute video while rendering (clips are cached); the final MP4 is ~2 MB a minute | —                                                                                          |

No YouTube account or login, and it never uploads unless you turn on Zernio scheduling (optional) and say yes to that video's plan. Apart from that, the only times it talks to YouTube are the optional trend scan, which reads public video data with your own `YOUTUBE_API_KEY` or through a YouTube connector you've added, and the optional channel review, which reads your own numbers the same way or through Zernio. No telemetry.

### Optional

| What                                                                                                                               | Turns on                                                                                                                                                                                                                                                  | Notes                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `OPENAI_API_KEY` (environment or your project's `.env`) + access to `api.openai.com`                                               | generated illustrations and scene backgrounds, and a generated third thumbnail (C) for the video and each Short's cover                                                                                                                                   | each picture is a billed OpenAI Image API call; `sketch-explainer` looks best with them. Without a key, scenes stay free and offline                                                                                                                                                 |
| `OPENAI_API_KEY` or `ELEVENLABS_API_KEY` (environment or your project's `.env`) + access to `api.openai.com` / `api.elevenlabs.io` | paid voices: `"voice": "openai:coral"` or `"elevenlabs:<voice id>"`                                                                                                                                                                                       | billed per line by the provider, each line bought once (cached). They act the script's tones (suspense, surprise…); Kokoro, the free default, only times them. Put the keys in your project's `.env` (template: `references/env.example`) and test them with `providers.mjs --check` |
| Web search and page access in Claude Code                                                                                          | the research step: facts with a numbered, checkable source list                                                                                                                                                                                           | pages your network blocks can't be cited; those facts are flagged instead                                                                                                                                                                                                            |
| A transcript or SEO connector (any)                                                                                                | reading a reference video's transcript for a new look; search volumes for your topic sheet; the trend scan's search, channel sizes and transcripts                                                                                                        | optional; the skill works from your own CSVs without it                                                                                                                                                                                                                              |
| `YOUTUBE_API_KEY` (environment or your project's `.env`; a Google Cloud key with "YouTube Data API v3" enabled)                    | the trend scan for free: search, views, subscribers, exact dates                                                                                                                                                                                          | free quota of 10,000 units a day; a scan of 8 keywords is about 2,500. A YouTube connector (any) works instead, and adds transcripts                                                                                                                                                 |
| `TYPESAFE_API_KEY` (environment or your project's `.env`; from [TypeSafe.ai](https://typesafe.ai))                                 | the title model (`"titles": "model"`, `scripts/title-model.mjs`): JEV, TypeSafe's classifier, tags a few hundred of your niche's titles and openings with yes/no questions, so the skill can measure what goes with outlier views before proposing titles | billed per call, one per title or opening (usually 300–700 per model, reused across videos in the same niche). It also needs the niche's data: `YOUTUBE_API_KEY` or a YouTube connector. Without the key, titles follow the default rules                                            |
| `ZERNIO_API_KEY` (environment or your project's `.env`) and your channels connected in [Zernio](https://zernio.com)                | scheduling the finished video and its Shorts on YouTube, TikTok and Instagram (`"publish": "zernio"`, `scripts/zernio.mjs`); your numbers for the channel review (`scripts/champions.mjs`, needs Zernio's analytics)                                      | Zernio bills per connected account, not per post. Nothing is posted until you say yes to the plan. The subtitles can go too (`uploadSubtitles`); the end screen, Test & compare and pinning the comment stay in Studio. See `references/zernio.md`                                   |
| A signed-in browser session (`capture-screens.mjs --login <name> <url>`, once)                                                     | product screens from apps behind a login                                                                                                                                                                                                                  | saved in `<workspace>/.auth/` (a live login: keep the workspace out of git). Public pages need no login                                                                                                                                                                              |
| `pdftotext` (poppler: `brew install poppler` · `sudo apt install poppler-utils`)                                                   | making a video from a PDF (without it, Claude reads the PDF and saves its text)                                                                                                                                                                           |
| `pandoc` (`brew install pandoc` · `sudo apt install pandoc`)                                                                       | making a video from a `.docx` (or export the doc as PDF, Markdown or text)                                                                                                                                                                                |
| Zentesimal connector                                                                                                               | topics from your customers' real questions                                                                                                                                                                                                                | see below                                                                                                                                                                                                                                                                            |

## Roadmap

Ideas we're considering for upcoming versions. Want one sooner, or have another? [Open an idea issue](../../issues/new?template=idea.md) and say why.

**Status:** ✅ Shipped · 🔜 Next · 🤔 Considering

| Idea                                         | What it would do                                                                                                                                                                                                                                                                                                                                                                                                     | Status              |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Engine for programs                          | Runs the scripts as jobs that another program can start, follow and cancel, one render per video at a time; the base for the MCP server and the web UI                                                                                                                                                                                                                                                               | ✅ In 0.23.0        |
| Setup check                                  | Names each tool a video needs that is missing, with the install command for your computer, and installs the browser and the free voice when you say yes                                                                                                                                                                                                                                                              | ✅ In 0.24.0        |
| Install from npm                             | `npx @zentesimal/faceless-youtube-video-creator` copies the skill into your project's `.claude/`, never overwrites a file you changed, and `uninstall` removes only what it added                                                                                                                                                                                                                                    | ✅ In 0.25.0        |
| Setup and planning steps for programs        | Sets up a project in one call, saves defaults, profiles and keys, rewrites the outline from fields, and keeps the research pages, the competition check and the title model's plan in the video folder: the steps the web studio runs                                                                                                                                                                                | ✅ In 0.25.0        |
| Title model                                  | Before proposing titles, measures which title and opening features go with outlier views in your niche, for that video's viewer and topic (tagged by JEV, compared inside each channel), stores it in the video's folder for later videos, and ranks a battery of titles against it                                                                                                                                  | ✅ Shipped (0.19.0) |
| Kinetic headlines                            | Headlines that come in word by word, zoom in, land from big or sharpen out of a blur, by layout and in turns; optional                                                                                                                                                                                                                                                                                               | ✅ Shipped (0.18.0) |
| Listicle motion                              | A grid that pulls the few that matter into focus, a stepper that ticks off each item, a versus that lights the winner, a reacting sidekick and pill captions, each optional                                                                                                                                                                                                                                          | ✅ Shipped (0.16.0) |
| Channel review                               | Your champions (the videos and Shorts that beat your own median) joined to the settings they were made with, compared with your laggards, your niche, benchmark ranges, your ICPs and keywords; the topic sheet's 30-day columns filled; changes and ideas on approval                                                                                                                                               | ✅ Shipped (0.15.0) |
| Genre looks and a look preview               | Four looks from today's fast-growing faceless genres (dark documentary, stick figure, money infographic, kinetic type), and six sample slides in any look in seconds before you pick it                                                                                                                                                                                                                              | ✅ Shipped (0.14.0) |
| Payoff titles and TikTok captions            | A click-bait level (0 informational … 5 clickbait) for titles and thumbnails, titles with a number or a curiosity gap at the default level, A/B thumbnails to match, and TikTok captions sized and marked up like the niche's best posts                                                                                                                                                                             | ✅ Shipped (0.14.0) |
| Spacing between posts                        | A minimum gap and a daily cap per network when Zernio schedules, counting the profile's other posts                                                                                                                                                                                                                                                                                                                  | ✅ Shipped (0.14.0) |
| Channel languages                            | The languages your channel publishes in, as YouTube language tags; each video's language is set on YouTube (video language, title and description language) when Zernio uploads it                                                                                                                                                                                                                                   | ✅ Shipped (0.13.0) |
| Publish summary                              | After the upload, a table of every video and Short with its platform, time, status and link, and a checklist of the manual checks left                                                                                                                                                                                                                                                                               | ✅ Shipped (0.12.0) |
| Automated tests                              | Unit tests for the scripts, regression tests for past fixes and a slides smoke test, run by `npm test` and on every pull request                                                                                                                                                                                                                                                                                     | ✅ Shipped (0.11.2) |
| Overload pace, overlays, captions, sound     | Pace 6, stickers, chips and meters that pop in on a word, a pinned meter, karaoke captions, sound effects and a music bed, each optional                                                                                                                                                                                                                                                                             | ✅ Shipped (0.11.1) |
| Schedule with Zernio                         | Once you approve the plan, the video goes to YouTube and its Shorts to YouTube, TikTok and Instagram, a few days apart                                                                                                                                                                                                                                                                                               | ✅ Shipped (0.11.0) |
| Turn a post, page or transcript into a video | Start from a blog post, URL, doc, PDF or podcast transcript instead of a topic                                                                                                                                                                                                                                                                                                                                       | ✅ Shipped (0.10.0) |
| Outline checkpoint                           | Approve the brief's outline (ideas, proof, order) before the script is written, when changes are still cheap                                                                                                                                                                                                                                                                                                         | ✅ Shipped (0.9.0)  |
| Trend scan                                   | What's viral in your niche (Shorts and long), what changed since the last scan, ideas into the topic sheet, playbook changes on approval                                                                                                                                                                                                                                                                             | ✅ Shipped (0.8.0)  |
| Settings summary, profiles, autonomy         | One summary of every setting instead of 12 questions; saved profiles and "same as last time"; checkpoints, autopilot or hands-on                                                                                                                                                                                                                                                                                     | ✅ Shipped (0.7.0)  |
| 30-second preview                            | Render the opening with the real voice and motion, iterate, then render the whole video                                                                                                                                                                                                                                                                                                                              | ✅ Shipped (0.7.0)  |
| Schedule with the YouTube API directly       | Upload and schedule straight into YouTube Studio with your own Google account (YouTube Data API: `publishAt`, thumbnail, captions, playlist, language and per-language titles and descriptions), no third party and no per-account cost, beyond what Zernio exposes. TikTok and Instagram would stay on Zernio; the end screen, Test & compare, pinning a comment and a Short's Related video have no API either way | 🔜 Next             |
| Revision loop after the render               | "Fix slide 23", "idea 2 drags", "slower on the reveal": rounds of changes like the thumbnail review, re-rendering only what changed                                                                                                                                                                                                                                                                                  | 🔜 Next             |
| Format templates                             | Beyond the explainer: tutorial (result first, steps), news roundup, versus, story or case study, top-N list, myth-busting, each with its own structure, checks and thumbnail angles                                                                                                                                                                                                                                  | 🔜 Next             |
| Open-source MCP server                       | The video tools as an open-source MCP server, so any MCP client (not only Claude Code) can make videos, running locally on your own API keys                                                                                                                                                                                                                                                                         | 🔜 Next             |
| Web UI                                       | The same flow in a browser: settings, outline, script, slides and render, running on your own API keys                                                                                                                                                                                                                                                                                                               | 🔜 Next             |
| One cost estimate for everything             | Voice, pictures and render time totalled before anything is billed (the summary estimates it today; the exact counts still come step by step)                                                                                                                                                                                                                                                                        | 🤔 Considering      |
| "I already have a script"                    | Skip the topic and the writing, go straight to the slides and the render                                                                                                                                                                                                                                                                                                                                             | 🤔 Considering      |
| Thumbnails or packaging only                 | Titles, description and A/B thumbnails for a video made elsewhere                                                                                                                                                                                                                                                                                                                                                    | 🤔 Considering      |
| Shorts from any video                        | Cut Shorts from any MP4 plus its transcript, not only from videos made here                                                                                                                                                                                                                                                                                                                                          | 🤔 Considering      |
| Standalone Shorts                            | A Short from a topic, without a long video first                                                                                                                                                                                                                                                                                                                                                                     | 🤔 Considering      |
| Batch from the topic sheet                   | Make several videos in a row from the topic sheet's `to do` rows                                                                                                                                                                                                                                                                                                                                                     | 🤔 Considering      |
| Wider lengths                                | A quick 3–6 minute video and a 20–40 minute deep dive, beside today's 8–20                                                                                                                                                                                                                                                                                                                                           | 🤔 Considering      |
| More languages                               | French, Italian, Portuguese, Japanese, Hindi, Chinese (Kokoro), and any language with the OpenAI and ElevenLabs voices                                                                                                                                                                                                                                                                                               | 🤔 Considering      |
| Pillars as a warning                         | An off-pillar topic gets a warning instead of a stop                                                                                                                                                                                                                                                                                                                                                                 | 🤔 Considering      |
| Optional channel asks                        | Turn off subscribe asks and channel reminders for course lessons, onboarding, training or client videos                                                                                                                                                                                                                                                                                                              | 🤔 Considering      |

## Case study: 549 Spanish AI-video titles and hooks

In December 2026 we used the skill's [trend scan](#what-it-does) to study what the Spanish-language niche "making videos with AI" puts in its titles and in its first 30 seconds, and made a video about it for our channel, [Dosis Diaria de IA](https://www.youtube.com/@dosisdiariadeIA).

**How we measured it**

- **The videos**: 549 long videos from 38 Spanish-language channels, published in the year to December 2026, found with 16 YouTube searches and each channel's latest 30 uploads.
- **Performance**: each video against its own channel (its views ÷ the median of the channel's latest 30 uploads), so a small channel's hit counts as much as a big channel's.
- **Tags**: the titles, and the first ~80 spoken words (about 30 s), tagged with yes/no questions by JEV, the classifier we use at Zentesimal (TypeSafe.ai). That's 16 title tags and 21 hook tags; a tag counts at P ≥ 0.7. A sample was checked by hand.
- **Comparisons**: titles inside each channel (its titles with a tag against its titles without it). Hooks: each channel's best video against its worst (27 pairs).

**Titles**

| In the title                                         | Against the same channel's other titles | Channels where it helps |
| ---------------------------------------------------- | --------------------------------------: | ----------------------: |
| "Free" + a concrete result ("long videos", "Shorts") |                                **3.9×** |                17 of 19 |
| "Free", "unlimited", "no subscription"               |                                **3.1×** |                20 of 24 |
| News ("just launched") + a strong word ("insane")    |                                    3.1× |                16 of 17 |
| Hype words ("BRUTAL", "crazy", 🤯)                   |                                    1.8× |                21 of 29 |
| Two or more words in capitals                        |                                    1.7× |                18 of 28 |
| News ("just launched", "new AI", "finally")          |                                    1.6× |                17 of 28 |
| Naming the tool (Veo, Seedance, Higgsfield…)         |                                    1.1× |                18 of 31 |
| A mystery ("this AI", "the trick")                   |                                    1.1× |                17 of 29 |
| A number                                             |                                    1.2× |                 9 of 30 |
| A money promise ("monetise", "€ a month")            |                                **0.9×** |                 5 of 16 |
| Eight words or fewer                                 |                                    0.6× |                 5 of 18 |
| No word in capitals                                  |                                **0.6×** |                 8 of 32 |

**Hooks (the first 30 seconds)**

| The opening…                          | Each channel's best video | Its worst video |
| ------------------------------------- | ------------------------: | --------------: |
| Promises it's free                    |                      29 % |             7 % |
| Names the topic in the first sentence |                      39 % |            26 % |
| Opens on news ("X just launched…")    |                      14 % |             4 % |
| Opens on a problem the viewer has     |                      14 % |             4 % |
| "Today I'm going to show you…"        |                      46 % |            59 % |
| Shows a finished example first        |                       7 % |            22 % |
| Tells a personal story                |                      18 % |            30 % |
| Asks you to "stay until the end"      |                       0 % |            11 % |

**What we take from it**

1. "Free" is the strongest signal in this niche's titles, and only when it's true: a "free" that asks for a card loses the viewer.
2. Pair it with a concrete result the viewer can picture finished.
3. Capitals and news add; money promises and very short titles subtract; naming the tool or leaving a mystery barely changes anything.
4. The best video of each channel says the topic and the promise in its first sentence more often; the worst one warms up first.

**Caveats**

- **Correlation, not cause.** "Free" may be the topic (free tools are what people search for) as much as the word.
- **Hooks are tendencies.** With 27 pairs, no hook difference is statistically significant.
- **Scope.** No Shorts, approximate dates, the Science & Technology category judged from the channels, and one niche's audience, not every audience.
- **Read before you trust a classifier.** One label (the "open loop") had to be rewritten after a hand check, and the finding it produced disappeared.

**Do it for your niche**: run a trend scan ([SKILL.md §10](skills/faceless-youtube-video-creator/SKILL.md)) to find the videos that beat their own channel, read their hooks with the hook check, and compare each channel with itself before you compare channels with each other.

## Channels made with it

Channels that make their videos with this skill and keep [the credit line](#built-by-zentesimal) in their descriptions. Every channel here was checked by us: its published videos link back to this repo. It's our thank-you, and a free way for people who find the skill to find your channel too.

| Channel                     | Language | What it's about | A video with the credit |
| --------------------------- | -------- | --------------- | ----------------------- |
| _Yours could be the first._ |          |                 |                         |

### Get your channel listed

1. Keep the credit line on (`"credit": true`, the default when you said yes at setup) and publish at least one long video with it in the description.
2. Ask us, either way:
   - **By email** to [hello@zentesimal.com](mailto:hello@zentesimal.com) with your channel's link, its language, one line on what it's about, and the link to a video that carries the credit.
   - **By pull request**: add your row to the table above (alphabetical by channel name), with the same four things. Only the row; the PR checklist doesn't apply.
3. We watch the video, check the link is in its description, and add or merge your row, usually within a week.

The small print: the channel must be public, and its videos must be its own work. We don't list spam, re-uploads, or videos that mislead or harm people, and we may say no. If the credit line is later removed from your videos, we take the row out; ask again whenever it's back.

## Built by Zentesimal

[Zentesimal](https://zentesimal.com/?utm_source=github&utm_medium=oss&utm_campaign=faceless-youtube-video-creator-skill) builds AI agents that answer and resolve customer support tickets. We made this skill to run our own YouTube channel, and we open-sourced it because making a good explainer video shouldn't need a studio.

What in this repo points back to us, and how to turn it off:

- **The credit line** at the end of each long video's description, a single link to this repo. The first-run setup asks you once whether to add it (it's a favour: the skill is free, and that line is how other creators find it); it never asks again. Change your answer any time with `"credit": true` or `false` in the config. Keep it, and you can ask to have your channel listed in [Channels made with it](#channels-made-with-it).
- **The ghost** is our mascot: the default character in scenes (set `look.mascot` to `person` or `robot`) and on thumbnails (set `"mascot": "none"` in a thumbnail spec, or use your own `photo`). A generated thumbnail with `"character": "mascot"` draws your mascot from `channel/mascot.png` when you add one, so your own character can stand in for your face.
- **Topics from your customers**: if you use Zentesimal, set `"integrations": { "zentesimal": true }` and connect the Zentesimal MCP connector. The skill then pulls the questions your customers actually ask (Voice of Customer, Internal Q&A) as video topics, and drafts your channel setup from your company knowledge. Off by default; everything else works without it.
- [`examples/zentesimal.config.json`](examples/zentesimal.config.json) is the config we use for our channel.

**When this isn't enough:** if the questions your videos answer keep arriving as support tickets, that's what a Zentesimal Play handles: an AI agent that answers them in your helpdesk, with your knowledge.

## License

MIT for the code and docs ([`LICENSE`](LICENSE)). Bundled fonts and the YouTube icon keep their own licences ([`THIRD_PARTY.md`](THIRD_PARTY.md)). The Zentesimal name and logo are trademarks of Zentesimal and aren't covered by the MIT licence.
