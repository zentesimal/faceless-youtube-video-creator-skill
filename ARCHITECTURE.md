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
  Research["research.md<br/>questions, numbered sources, angle"] --> Brief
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
  class Research,Brief,Script,Shots,Meta,Spec ai
  class Video,ThumbPng out
```

A Short is the same kind of folder inside the video's, `shorts/<n>-<slug>/`, with `"format": "short"` in its `style.json`. The same scripts read it and switch to vertical sizes and a Short's rules.

Three groups of scripts work outside a single video's folder: the topic sheet (`topics.mjs`, `csv-profile.mjs`), the research on a niche (`trends.mjs`, `competition.mjs`, `title-model.mjs`) and the channel review (`champions.mjs`).

`setup-check.mjs` looks at the computer before the first video: Node, Python, ffmpeg, the browser and the free voice, each with the install command for the system. With `--install browser` or `--install voice` it installs those two itself.

## Inside a render

`render-video.mjs` runs these stages in order. Yellow is kept on disk and reused by the next run.

```mermaid
flowchart TD
  Read["Read script.md<br/>script-reader.mjs"] --> Check{"Cues readable<br/>and valid?"}
  Check -->|no| Stop(["PROBLEM with its line, exit 2"])
  Check -->|yes| Voice["Voice: tts.py<br/>Kokoro, OpenAI or ElevenLabs"]
  Voice --> Takes[("video/voice/raw/<br/>one file per take")]
  Takes --> Time["Timeline in whole frames<br/>from the real length of each take"]
  Time --> Slides["Draw every slide<br/>slide.html in Chromium"]
  Slides --> Film["Film the slides that move,<br/>frame by frame"]
  Film --> Clips[("video/clips/<br/>one file per slide")]
  Slides --> Overflow{"Text fits and<br/>slides short enough?"}
  Overflow -->|no| Stop
  Overflow -->|yes| Captions["Captions, when burned in"]
  Captions --> CapPng[("video/captions/<br/>one picture per caption")]
  Captions --> Sound["Sound: voice, pauses,<br/>effects and music"]
  Sound --> Still["Make clips of the still slides<br/>that a changed part needs"]
  Still --> Clips
  Clips --> Parts["Encode the parts that changed (H.264, crf 20),<br/>with cuts, crossfades and captions"]
  CapPng --> Parts
  Parts --> PartFiles[("video/parts/<br/>one file per part")]
  PartFiles --> Mux["Join the parts as they are, no second encode,<br/>add the sound and even out the volume"]
  Mux --> Out(["MP4, subtitles, chapters, timeline"])
  classDef cache fill:#fff3c4,stroke:#b7791f,color:#3d2c00
  class Takes,Clips,CapPng,PartFiles cache
```

- **The voice sets the timing.** A slide stays on screen as long as its lines take to say, so chapters and subtitles have real times.
- **The timeline counts whole frames.** An edit moves the slides after it by whole frames and leaves their lengths as they were, so their clips and parts are reused.
- **The video is encoded in parts.** A part starts at each section and again every 8 slides inside a section. A crossfade belongs to the part after it. Each part is encoded once, at the final quality, and the parts are joined as they are.
- **The progress bar counts chapters, then slides.** Each chapter gets the same share of the bar and the bar moves slide by slide inside it, so a voice edit never changes a drawing. Adding or removing a slide redraws the slides of its chapter.
- **`--slides`** stops after the drawings and estimates the timing from the voice's usual speed. It needs no voice and no ffmpeg.
- **`--first 30`** makes the opening only, with the same takes and clips the full render uses later.

### What is reused

Each file is named after a hash of what it was made from, so an edit only makes again what changed.

| What              | Where                                    | Made again when these change                                                         |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------ |
| Voice take        | `video/voice/raw/`                       | the words, the voice, the language, and the tone (paid voices) or the speed (Kokoro) |
| Slide clip        | `video/clips/`                           | the slide, its length, its progress bar, the look, the slide page's code             |
| Caption picture   | `video/captions/`                        | the caption's words, or the look of the captions                                     |
| Part of the video | `video/parts/`                           | its clips and their lengths, the crossfade into it, its captions, ffmpeg's version   |
| Generated picture | `assets/gen/`                            | the prompt or the image style                                                        |
| Thumbnail picture | `thumbs/gen/`                            | the prompt or its reference photos                                                   |
| Voice model       | `.tts/` in the workspace, for all videos | never: it is downloaded once                                                         |

Slide drawings and the sound are made again on every render, and the parts are joined again. After a full render, the parts and caption pictures it didn't use are deleted.

Every file a later run trusts (these, the voice cache and the finished video) is written to a temporary name, such as `.<name>.part-<pid>.mp4`, and renamed once it is complete. A run that is stopped or crashes leaves no half-written file behind to be reused.

## The slide page

`assets/slide.html` draws every layout. `slide-spec.mjs` puts the fonts, `doodles.js`, `scenes.js` and `screens.js` into it and builds each slide's JSON, with its pictures and screens as data URLs. `render-video.mjs` opens the page in Chromium and calls four functions:

| Function         | What it does                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `window.show()`  | draws one slide from its JSON                                                                       |
| `window.check()` | returns what is wrong with it, such as text that doesn't fit                                        |
| `window.anim()`  | builds its animations and says how long they run                                                    |
| `window.seek()`  | moves them to one moment, so each frame is a screenshot and nothing depends on the computer's speed |

`slide-spec.mjs <video> --json` (which runs `render-video.mjs --specs`) prints the same page settings and slide JSON without a browser, so a web page can play the slides with the same `slide.html` and show what the render will film. It writes nothing in the video folder and doesn't take the render lock.

`assets/thumbnail.html` does the same job for thumbnails and covers.

## Shared modules

| Module                                     | What it owns                                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `script-reader.mjs`                        | reading `script.md`; the only parser, and it also runs in a browser                                                       |
| `style.mjs`                                | the project config, the look, fonts, the channel and starting the browser                                                 |
| `env.mjs`                                  | API keys: the environment first, then the project's `.env`; `setKey` and `removeKey` write that file for a program        |
| `guard.mjs`                                | writing a file under a temporary name and renaming it once complete; the render lock                                      |
| `jsonl.mjs`                                | `--jsonl`: progress and problems for a program ([format](skills/faceless-youtube-video-creator/references/json-lines.md)) |
| `overlays.mjs`, `entrance.mjs`             | cards, pins, captions, word timing and how text comes in                                                                  |
| `tones.mjs`, `voices.mjs`, `tts-setup.mjs` | how a line is said, each voice's speed, and installing and calling the voice, with a Python it supports                   |
| `storyteller.mjs`                          | the mode with one picture per sentence                                                                                    |
| `parts.mjs`                                | the timeline in frames, the progress bar, and the parts a video is encoded in                                             |

Settings are merged in this order, the last one winning: defaults, the look in `styles/`, the config's `"video"`, the video's `style.json`, then the command's flags. `setup.mjs init` writes a new project's config and channel kit from the first-run answers, and `setup.mjs defaults` writes the config's `"video"`.

## Rules that hold it together

- **Exit codes:** 0 is done, 1 is a wrong call or a failed step, 2 is a problem to fix in the video's files. The AI fixes the file and runs the script again.
- **A problem names its place:** the line in `script.md`, and the slide when there is one.
- **Keys are never printed.**
- **How a script stops:** with `--jsonl`, a SIGTERM or SIGHUP to the script's process group ends it with exit 1 and the problem `cancelled: …`. On the way out it closes Chromium and deletes the files it hadn't finished, so running it again picks up from what was done.
- **One render per video:** `render-video.mjs` holds `video/.render.lock` (its pid and start time) while it runs, and a second render of the same video exits 1. A lock whose process is gone is taken over.
- **Nothing is posted without a yes.** Only `zernio.mjs` posts, and only with `--confirm`. Its `check` can later add the long video's link to the description of a Short already posted.
- **The skill folder stands on its own.** Installers copy only `skills/faceless-youtube-video-creator/`, so nothing in it may read files outside it, except the user's project. `tests/standalone.test.mjs` checks the imports and paths, and CI also runs the tests on a copy of the folder alone.

## Where this is going

The engine is built: [`mcp/lib/engine.mjs`](mcp/lib/engine.mjs) runs the long scripts as jobs that a program can start, follow and cancel, and the short ones (`engine.run`) for their JSON. On top of it, [`mcp/lib/ops/`](mcp/lib/ops/index.mjs) has one function per thing a video needs (setup check, settings, outline, script check, render, thumbnails, packaging, publishing), with no transport. The MCP server and the web UI of the [roadmap](README.md#roadmap) are planned on top of these functions, running the same scripts on the same folders.

```mermaid
flowchart TD
  Claude["Claude Code<br/>with this skill"] --> Scripts
  App["Any AI app"] -.-> Mcp["MCP server"]
  Browser["Web UI<br/>in the browser"] -.-> Server["Local server"]
  Mcp -.-> Ops["Operations<br/>one function per step"]
  Server -.-> Ops
  Ops --> Engine["Engine<br/>starts, follows and cancels scripts"]
  Engine -- "runs with --jsonl" --> Scripts["The scripts"]
  Scripts --> Folder[("The video's folder")]
  classDef planned fill:#f3f4f6,stroke:#6b7280,stroke-dasharray:5 4,color:#374151
  class App,Mcp,Browser,Server planned
```

- **Scripts stay separate processes**, so a long render can be cancelled, or crash, without taking the app down.
- **Cancelling stops everything a job started.** The engine sends SIGTERM to the script's process group, waits (5 s by default), then kills whatever it started that is still running, Chromium included.
- **One render per video:** the engine refuses a second render of a video it is already rendering, and the lock file catches a render started from the command line.
- **One folder format** means a video started in Claude Code can be finished in the web UI, and the other way round.
- **Paths and keys stay in the project:** every operation takes paths relative to the project and refuses one that leaves it (`..`, an absolute path, a symlink out). Results never carry a key: the engine replaces any key it can see, from the environment or the project's `.env`, with `***`.
- **Publishing needs the plan's code:** `publishPlan` returns a code made from `publish.json`, and `publish` refuses any other code, a code for a plan that has changed since, or the same code twice.
- **The writing rules are read, not copied:** [`mcp/lib/playbooks.mjs`](mcp/lib/playbooks.mjs) reads the playbooks from the skill folder by section and leaves out the lines that only make sense in Claude Code.
- **`usage.jsonl`** in the video's folder is written by the web UI: one line per paid AI call, with the step, the model, the tokens and the cost in dollars (web searches included). The scripts don't read it.
- **`research/sources.json`** and **`research/sources/<n>/`** are written by the web UI's research step: the questions, every page the search found with whether it opened (and why not), whether it was left out, and its number in `research.md`; each folder is that page read with `source.mjs fetch --to research/sources/<n>`. `research.md` cites only pages that opened. The scripts don't read them.
- **`competition.json`** is written by `competition.mjs check … --save $W`: the verdict for each phrase checked, with its top results; a later check replaces the same phrases and keeps the others. `competition.mjs brief $W` writes it into `brief.md` under `## Competition`.
- **`analysis/review.json`** is written by the web UI's title model step: the labels Claude found wrong in the sample of tagged titles (and openings) it read before `analyze`. The scripts don't read it.
- **`source/upload.<ext>`** is a file the web UI was given to make a video from; `source.mjs` reads it into `source/source.md` like any other file.

## Keeping this up to date

Update this file in the same pull request when you add a script, a stage, a cached file or a file in the video's folder.
