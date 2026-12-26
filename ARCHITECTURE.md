# Architecture

How the code fits together, for anyone changing it. For the steps a user goes through, see [The whole flow](README.md#the-whole-flow); for the rules the AI follows when it writes, see [`SKILL.md`](skills/faceless-youtube-video-creator/SKILL.md) and its playbooks.

## The idea

- **The AI writes text files; the scripts do the rest.** Claude Code follows `SKILL.md` to write the brief, the script and the metadata. The scripts check those files and turn them into a video. They never write the words.
- **A folder is the whole state.** Each video is one folder, `videos/<date>-<slug>/`. There is no database, so any step can be run again and any file edited by hand.
- **Each script is a command of its own.** They share small modules, and pass results to each other through the files in the folder.
- **It runs on the user's computer.** Playwright draws the slides, Kokoro speaks and ffmpeg encodes. Paid services are only called when the user picks them.

## From files to video

Blue is written by the AI (or by hand) and green is what the user gets. The rest are scripts and the files they write.

```mermaid
flowchart TD
  Setup["setup.mjs"] --> Style["style.json<br/>look, voice, pace, length"]
  Source["source.mjs<br/>a post, PDF or transcript"] --> SourceMd["source/source.md"]
  SourceMd --> Brief["brief.md<br/>angle, outline, hook check"]
  Brief --> Script["script.md<br/>spoken lines and slide cues"]
  Style --> Script
  Style --> Render
  Script --> Stats["script-stats.mjs<br/>structure, length, hook, tones"]
  Stats -->|"exit 2: fix and check again"| Script
  Script --> Images["gen-images.mjs<br/>optional, OpenAI"]
  Images --> Gen["assets/gen/*.png"]
  Shots["screens/shots.json"] --> Capture["capture-screens.mjs<br/>optional"]
  Capture --> Screens["assets/screens/"]
  Script --> Render["render-video.mjs"]
  Gen --> Render
  Screens --> Render
  Render --> Video(["out/: video.mp4, video.srt,<br/>chapters.txt, timeline.json"])
  Video --> Meta["youtube.json<br/>title, description, tags"]
  Spec["thumbs/spec.json"] --> Thumbs["render-thumbnails.mjs"]
  Thumbs --> ThumbPng(["thumbs/thumb-A.png, thumb-B.png"])
  Meta --> MetaCheck["youtube-meta.mjs<br/>YouTube's limits"]
  ThumbPng --> MetaCheck
  MetaCheck --> Zernio["zernio.mjs<br/>optional: schedules it after a yes"]
  classDef ai fill:#dbe9ff,stroke:#2457d6,color:#14171f
  classDef out fill:#d8f5d0,stroke:#2e7d32,color:#1b3d1b
  class Brief,Script,Shots,Meta,Spec ai
  class Video,ThumbPng out
```

A Short is the same kind of folder inside the video's, `shorts/<n>-<slug>/`, with `"format": "short"` in its `style.json`. The same scripts read it and switch to vertical sizes and a Short's rules.

Three groups of scripts work outside a single video's folder: the topic sheet (`topics.mjs`, `csv-profile.mjs`), the research on a niche (`trends.mjs`, `competition.mjs`, `title-model.mjs`) and the channel review (`champions.mjs`).

## Inside a render

`render-video.mjs` runs these stages in order. Yellow is kept on disk and reused by the next run.

```mermaid
flowchart TD
  Read["Read script.md<br/>script-reader.mjs"] --> Check{"Cues readable<br/>and valid?"}
  Check -->|no| Stop(["PROBLEM with its line, exit 2"])
  Check -->|yes| Voice["Voice: tts.py<br/>Kokoro, OpenAI or ElevenLabs"]
  Voice --> Takes[("video/voice/raw/<br/>one file per take")]
  Takes --> Time["Timeline<br/>from the real length of each take"]
  Time --> Slides["Draw every slide<br/>slide.html in Chromium"]
  Slides --> Film["Film the slides that move,<br/>frame by frame"]
  Film --> Clips[("video/clips/<br/>one file per slide")]
  Slides --> Overflow{"Text fits and<br/>slides short enough?"}
  Overflow -->|no| Stop
  Overflow -->|yes| Captions["Captions, when burned in"]
  Captions --> Sound["Sound: voice, pauses,<br/>effects and music"]
  Clips --> Join["Join the clips<br/>with cuts and crossfades"]
  Sound --> Still["Make clips of the still slides"]
  Still --> Clips
  Join --> Mux["Add the sound<br/>and even out the volume"]
  Mux --> Out(["MP4, subtitles, chapters, timeline"])
  classDef cache fill:#fff3c4,stroke:#b7791f,color:#3d2c00
  class Takes,Clips cache
```

- **The voice sets the timing.** A slide stays on screen as long as its lines take to say, so chapters and subtitles have real times.
- **`--slides`** stops after the drawings and estimates the timing from the voice's usual speed. It needs no voice and no ffmpeg.
- **`--first 30`** makes the opening only, with the same takes and clips the full render uses later.

### What is reused

Each file is named after a hash of what it was made from, so an edit only makes again what changed.

| What              | Where                                    | Made again when these change                                                         |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------ |
| Voice take        | `video/voice/raw/`                       | the words, the voice, the language, and the tone (paid voices) or the speed (Kokoro) |
| Slide clip        | `video/clips/`                           | the slide, its length, the look, the slide page's code                               |
| Generated picture | `assets/gen/`                            | the prompt or the image style                                                        |
| Thumbnail picture | `thumbs/gen/`                            | the prompt or its reference photos                                                   |
| Voice model       | `.tts/` in the workspace, for all videos | never: it is downloaded once                                                         |

Slide drawings, captions, the joining and the sound are made again on every render.

## The slide page

`assets/slide.html` draws every layout. `render-video.mjs` puts the fonts, `doodles.js`, `scenes.js` and `screens.js` into it, opens it in Chromium and calls four functions:

| Function         | What it does                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `window.show()`  | draws one slide from its JSON                                                                       |
| `window.check()` | returns what is wrong with it, such as text that doesn't fit                                        |
| `window.anim()`  | builds its animations and says how long they run                                                    |
| `window.seek()`  | moves them to one moment, so each frame is a screenshot and nothing depends on the computer's speed |

`assets/thumbnail.html` does the same job for thumbnails and covers.

## Shared modules

| Module                                     | What it owns                                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `script-reader.mjs`                        | reading `script.md`; the only parser, and it also runs in a browser                                                       |
| `style.mjs`                                | the project config, the look, fonts, the channel and starting the browser                                                 |
| `env.mjs`                                  | API keys: the environment first, then the project's `.env`                                                                |
| `jsonl.mjs`                                | `--jsonl`: progress and problems for a program ([format](skills/faceless-youtube-video-creator/references/json-lines.md)) |
| `overlays.mjs`, `entrance.mjs`             | cards, pins, captions, word timing and how text comes in                                                                  |
| `tones.mjs`, `voices.mjs`, `tts-setup.mjs` | how a line is said, each voice's speed, and installing and calling the voice                                              |
| `storyteller.mjs`                          | the mode with one picture per sentence                                                                                    |

Settings are merged in this order, the last one winning: defaults, the look in `styles/`, the config's `"video"`, the video's `style.json`, then the command's flags.

## Rules that hold it together

- **Exit codes:** 0 is done, 1 is a wrong call or a failed step, 2 is a problem to fix in the video's files. The AI fixes the file and runs the script again.
- **A problem names its place:** the line in `script.md`, and the slide when there is one.
- **Keys are never printed.**
- **Nothing is posted without a yes.** Only `zernio.mjs` posts, and only with `--confirm`. Its `check` can later add the long video's link to the description of a Short already posted.
- **The skill folder stands on its own.** Installers copy only `skills/faceless-youtube-video-creator/`, so nothing in it may read files outside it, except the user's project.

## Where this is going

Planned, not built: the MCP server and the web UI of the [roadmap](README.md#roadmap). Both would run the same scripts, on the same folders.

```mermaid
flowchart TD
  Claude["Claude Code<br/>with this skill"] --> Scripts
  App["Any AI app"] -.-> Mcp["MCP server"]
  Browser["Web UI<br/>in the browser"] -.-> Server["Local server"]
  Mcp -.-> Engine["Engine<br/>starts, follows and cancels scripts"]
  Server -.-> Engine
  Engine -. "runs with --jsonl" .-> Scripts["The scripts"]
  Scripts --> Folder[("The video's folder")]
  classDef planned fill:#f3f4f6,stroke:#6b7280,stroke-dasharray:5 4,color:#374151
  class App,Mcp,Browser,Server,Engine planned
```

- **Scripts stay separate processes**, so a long render can be cancelled, or crash, without taking the app down.
- **One folder format** means a video started in Claude Code can be finished in the web UI, and the other way round.

## Keeping this up to date

Update this file in the same pull request when you add a script, a stage, a cached file or a file in the video's folder.
