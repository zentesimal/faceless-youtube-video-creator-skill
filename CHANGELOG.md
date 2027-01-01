# Changelog

## 0.25.0 (2027-01-01)

Install the skill from npm with one command. For the web studio, the skill now sets up a project in one call, saves the video defaults, profiles and keys without a terminal, rewrites the outline from fields, keeps a copy of each page the research reads, and keeps the competition check and the title model's plan in the video folder.

- **Install from npm:** `npx @zentesimal/faceless-youtube-video-creator` copies the skill into your project's `.claude/` (`--global` for `~/.claude`, `--dir` for another project). It never overwrites a file you changed, `uninstall` removes only what it added, and `--dry-run` shows what would change.
- **`setup.mjs init`** writes a new project in one call from the first-run answers: `faceless-youtube.config.json` with what was given (and `credit`, so the answer is on record), the channel kit's `channel/channel.md` and `channel/youtube-settings.md` filled from the templates, and the workspace and `.env` in `.gitignore`. It never overwrites a kit file, refuses a folder that has a config unless `--force`, and stops (exit 2) on a value it can't take, naming it. Setup (§0) runs it, then rewrites the brief's prose for the channel.
- **`setup.mjs defaults --set key=value`** saves the config's video defaults (`preset` goes to `look.preset`), checked like `propose`.
- **Profiles without a video:** `setup.mjs save <name> --set key=value …` saves settings as a profile, and `setup.mjs remove <name>` removes one.
- **`env.mjs` `setKey` and `removeKey`:** a program writes or removes a key in the project's `.env` (private to you, and in `.gitignore`); only the names the skill reads, never a value a `.env` can't hold, and never printed. There is no command for it, so a key never shows in a process list.
- **Engine operations:** `initProject`, `saveDefaults`, `saveProfile` with `set`, `removeProfile`, `setKey`, `removeKey`, `checkKeys`, `looks`, `lookPreview` and `voiceSamples`. A value the script refuses is a `bad-value` error.
- **`outline.mjs set $W --fields '<json>'`** rewrites the brief's `## Outline` from the fields given (promise, hook, ideas, mid hook, summary; each as a line or in parts, like `{title, claim, proof, catch}` for an idea), keeps the rest of `brief.md`, and puts the approval back to pending. It makes `brief.md` when there is none, and stops (exit 2) on a field it doesn't know. §3b uses it for a changed outline.
- **`source.mjs fetch … --to <folder>`** saves the page in a folder of the video other than `source/` (`research/sources/3`), so research can keep a copy of each page it read. A path that leaves the video is refused.
- **`topicId`** (the topic sheet's row) is saved in a video's `style.json`, but never in a profile or `--last`, like the topic.
- **Engine operations:** `topics({ status, top })`, `topicRow(id)`, `readSource({ video, ref, kind, browser, to })` (exit 2 is `unreadable`, exit 3 `needs-tool`) and `setOutline({ video, fields })`.
- Tests: `tests/setup-init.test.mjs`, `tests/env.test.mjs` › setKey and removeKey, `tests/outline.test.mjs`, `tests/source.test.mjs`, `mcp/tests/setup-ops.test.mjs`, `mcp/tests/plan-ops.test.mjs`.
- **`competition.mjs check … --save $W`** (and `import … --save $W`) keeps the verdicts in `$W/competition.json`, replacing the phrases checked again and keeping the others, and writes them into `brief.md` under `## Competition` when there is one. **`competition.mjs brief $W`** writes that section again, after the brief is rewritten.
- **`YOUTUBE_API_BASE`** sends `trends.mjs` and `competition.mjs`'s YouTube API calls to another address, for a local stand-in in tests and demos.
- **`title-model.mjs plan $W --fields '<json>'`** sets the plan's fields (the viewer, the keyword, the queries, the niche and the rest), checks them and stops (exit 2) on a field or value it can't take. `status`, `plan`, `reuse`, `tag --dry-run` and `sample` take `--json`, so a program can read the steps done, the plan's problems and cost, the sibling models, the calls to make and the sample with its labels.
- **Engine operations:** `competition`, `competitionBrief`, `titleModel`, `setTitlePlan`, `reuseTitleModel`, `titleModelStep` (`no-key`, `needs-first`), `titleSummary`, `titleTagCount` and `titleSample`.
- Tests: `tests/competition.test.mjs` › `--save` and `brief`, the stand-in address and the brief section; `tests/title-model.test.mjs` › `plan --fields`, the `--json` outputs; `mcp/tests/plan-ops.test.mjs` › competition and title model.

## 0.24.0 (2026-12-27)

A setup check names what is missing on your computer and installs the browser and the free voice. For the web studio and the MCP server, the engine now runs the short commands, has one function per step a video needs and reads the playbooks, and the slide JSON the render films can be read without rendering. The skill folder is now tested on its own, as an installer copies it.

- **Setup check** (`scripts/setup-check.mjs`): checks Node 20+, Python, ffmpeg (with ffprobe and the libx264 encoder), the browser that draws the slides and the free Kokoro voice, and prints the install command for this computer under each one that is missing: Homebrew on macOS, apt on Debian and Ubuntu, dnf on Fedora. Exit 2 when something is missing. When the project's voice is a paid one (OpenAI or ElevenLabs), the free voice is optional and doesn't fail the check. `--json` gives the same as data, `--jsonl` as progress lines. `--install browser` installs Playwright and its Chromium, and `--install voice` installs the voice; a stopped install picks up when run again. Windows isn't supported: it says to use WSL. Setup (§0) runs it instead of checking each tool by hand.
- **The voice picks a Python it supports.** Kokoro's packages don't install on Python 3.15 yet, so the voice uses `python3` when it is 3.10 to 3.14, else the newest `python3.14` to `python3.10` on the PATH. A voice folder set up with a Python it can't use is set up again.
- **Engine:** runs `setup-check` too (`args: ['.', '--install', 'voice']`).
- **Engine:** `engine.run` runs a short command (`setup`, `outline`, `hook`, `presets`, `voice-samples`, `source`, `title-model`, `competition`, `topics`, `zernio`, `setup-check`, `providers`) in the project folder and returns the JSON it prints, its exit code and the end of its standard error. A command that runs past its time limit is stopped. Any key the engine can see, from the environment or the project's `.env`, comes back as `***`. `engine.mask(project, text)` does the same for any text.
- **Operations** (`openvideocreator-mcp/ops`): one function per step a video needs, for the MCP server and the web UI to share: setup check and install, settings (propose, save, profiles), outline (show, approve), script check, hook, slide preview, render (first 30 seconds or the whole video), job status and cancel, thumbnails, packaging check, publish plan and publish. Paths are relative to the project, and one that leaves it is refused. `publish` needs the code `publishPlan` returned for that exact plan, and refuses a code for a plan that changed or one already used.
- **Playbook reader** (`openvideocreator-mcp/playbooks`): reads the script and video playbooks by section and leaves out what only works in Claude Code. It moved here from the studio, so the MCP server can serve the same text.
- `topics.mjs --json` and `voice-samples.mjs --json`, for a program.
- `ANTHROPIC_API_KEY` is a known key (masked, listed in `references/env.example`): only the OpenVideoCreator studio uses it.
- **Slide specs** (`scripts/slide-spec.mjs`): the code that builds each slide's JSON and fills the slide page moved out of `render-video.mjs` into its own module, which the render now calls. `slide-spec.mjs <video> --json` prints the page settings and every slide's JSON, pictures and screens included, without a browser, so a web page can play the slides as the render films them (`--slide <id>` for one). It runs `render-video.mjs --specs`, writes nothing in the video folder and doesn't take the render lock. The slides render the same as before: every `--slides` PNG of the new all-layouts fixture and the long test script is byte for byte the same.
- **Engine:** `engine.run` runs `slide-spec` too, and the operations have `slideSpecs({ video, slide })`, which returns the same JSON, problems included.
- **The skill folder is tested on its own.** `tests/standalone.test.mjs` fails when a script imports or reads a file outside the skill folder, names the engine, the MCP server or the studio, or depends on a package that isn't on npm. CI also copies only the skill folder to an empty folder, as an installer does, and runs the tests there.
- Tests: `tests/setup-check.test.mjs`, `tests/topics.test.mjs`, `tests/standalone.test.mjs`, `tests/slide-spec.test.mjs` (with `tests/fixtures/all-layouts.mjs`, a script with all 23 layouts), `mcp/tests/engine.test.mjs` › the setup check runs on the project folder and the short commands, `mcp/tests/ops.test.mjs`, `mcp/tests/playbooks.test.mjs`.

## 0.23.0 (2026-12-26)

Another program can now run the scripts as jobs and stop them, and a re-render after a small edit encodes only the parts of the video the edit touched. The progress bar now moves chapter by chapter, and the first render after upgrading rebuilds every clip and part.

- **The video is encoded in parts** (`scripts/parts.mjs`): a new part at each section and every 8 slides inside one, cached in `video/parts/`. Each part is compressed once, with its burned-in captions, at the quality the old final pass used (H.264, crf 20); one last call then copies the parts into one file without compressing them again and adds the sound. A first render skips the two or three full-length encodes it used to make, and an edit to one slide's text or voice re-encodes one or two parts.
- **The timeline counts whole frames.** An edit moves the slides after it by whole frames and leaves their lengths as they were, so their clips are reused, the video has exactly one frame per 1/30 s of its length, and the slides no longer drift by a fraction of a second over a long video. At pace 6, a sentence spread over several slides no longer gets stray silences.
- **The progress bar counts chapters, then slides.** Each chapter (the intro, each idea, the summary and outro) gets the same share of the bar, and the bar moves slide by slide inside it. A voice edit never changes it; adding or removing a slide changes it only in that slide's chapter. It used to follow the time, so any edit re-filmed every slide after it.
- **Filmed clips are named after what they draw**, not where they sit in the video. Clips filmed for `--first` are reused by the full render with the right progress bar; they used to keep a bar drawn against the preview's 30 seconds.
- **Captions are kept** in `video/captions/`, one picture per caption named after its words and look, so a re-render draws only new ones.
- **Engine** (`mcp/`, the `openvideocreator-mcp` package, MIT, no dependencies): `createEngine()` runs `render-video.mjs`, `script-stats.mjs`, `render-thumbnails.mjs`, `youtube-meta.mjs` and `gen-images.mjs` with `--jsonl` in a project folder, follows their lines and gives each job's result: status, problems, warnings and files. `job.cancel()` stops the script and everything it started, Chromium included. It runs one render per video at a time, and `keyStatus()` says which keys are set and where, never their values. macOS and Linux. Its version is the skill's. API in `mcp/README.md`.
- **Stopping a script:** with `--jsonl`, a SIGTERM or SIGHUP to the script's process group ends it with exit 1 and the problem `cancelled: stopped before the end; run it again to go on, what was finished is kept` (`references/json-lines.md` › Stopping a script).
- **No half-written files:** slide clips, video parts, caption pictures, voice takes, the voice cache, generated pictures, the Kokoro model and the final video are written to a temporary name and renamed once complete. A stopped or crashed run used to leave a cut-off file that the next run reused. A voice setup that stopped halfway is redone.
- **One render per video:** `render-video.mjs` holds `video/.render.lock` while it runs. A second render of the same video exits 1 and names the process that holds it; a lock left by a process that is gone is taken over.
- **Project folder:** `env.mjs` and `style.mjs` take the project folder from their caller instead of always reading the working folder, and `tts-setup.mjs` looks up the voice folder when it is called, not when it is loaded.
- **`--jsonl`:** each `progress` line of the `join` stage is a part of the video, with `reused: true` or `false` (`references/json-lines.md`).
- Tests: `tests/parts.test.mjs`, `tests/render-parts.test.mjs` (a one-slide edit rebuilds only its parts and matches a render from scratch). `tests/bench/render-bench.mjs` times a 10-minute video's first render and three edits with a stand-in voice; `.github/workflows/bench.yml` runs it on GitHub against a base branch or tag (`main` by default); `tests/guard.test.mjs`; `tests/jsonl.test.mjs` › stopping a script; `tests/env.test.mjs` › the folder that stands in for the cwd, `keyStatus`; `mcp/tests/` (a fake skill, then a real render with a stand-in voice, cancelled during the slides and run again). GitHub Actions installs ffmpeg, runs the engine's tests and also runs on pushes to `next`.

## 0.22.0 (2026-12-26)

The renderer stops on a slide cue it can't read instead of leaving the slide out, and another program can follow the scripts with `--jsonl`.

- **One reader for `script.md`** (`scripts/script-reader.mjs`): the checker, the renderer, `hook.mjs`, `gen-images.mjs` and `title-model.mjs` now read a script the same way. Three things change, all in scripts with a mistake in them:
  - `render-video.mjs` stops on a `> SLIDE` cue it can't read, with its line number. It used to leave the slide out of the video without saying so when the cue had no closing brace or had text after it.
  - `> SLIDE{"layout": …}`, without the space, is a slide everywhere. The checker accepted it and the renderer left it out.
  - `gen-images.mjs` no longer makes pictures for a cue above the first `## [SECTION]`, which no video shows.
- **`--jsonl`** on `render-video.mjs`, `script-stats.mjs`, `render-thumbnails.mjs`, `youtube-meta.mjs` and `gen-images.mjs`: stages, progress, problems (with their slide and script line) and output files as one JSON object per line, for a program that runs them. The format is in `references/json-lines.md`. Without the option they print what they did before.
- Tests: `tests/script-reader.test.mjs`, `tests/jsonl.test.mjs`.

## 0.21.1 (2026-12-15)

Titles start from the viewer and the click-bait level, and the title model can no longer stand in for them.

- **Title brief (§6, script playbook › Titles):** before any candidate, three lines in `youtube.md`: the viewer in their words, the job they click for (the outcome or the pain gone, not the tool) and the click-bait level with its shapes. Every title passes the **viewer test**: that viewer, scrolling, sees their own outcome in it. A list of what the tool does fails it, whatever the model's signal.
- **`title-model.mjs rank`:** `titles.md` opens with **To offer**, the three candidates that fit the video's click-bait level (`style.json` `clickbait`), best signal first. At level 3 the three include one with a number and one with a curiosity gap when a candidate has them; from level 2 topic labels are left out; at 4–5 each one carries a number or a gap. Every candidate shows its shape (number, gap, label). `rank.json` adds `clickbait`, `offer`, `levelWarnings` (the same checks as `youtube-meta.mjs`) and `viewerWarning`, set when the model was built for another viewer level, viewer or keyword.
- **`title-model.mjs reuse`:** plan first, then reuse. With no `plan.json` it offers nothing (it used to call every sibling "the same keyword and viewer"), and a fit now needs the same viewer level too. `plan --init` records the video's `level`. `reuse --from` keeps this video's plan and says how the copied model differs.
- **A new viewer at the outline (§3b):** "aim it at …" updates `style.json` (`level`, `audience`) and the brief's viewer, re-proposes the click-bait level for that viewer, and with `titles: model` the plan follows the new viewer; a model reused for the old viewer is dropped.
- **Curiosity gaps** (`youtube-meta.mjs`, `rank`, the channel review): "el truco para…" and "the trick to…" count, like "el truco que…" already did.
- Tests: `tests/title-model.test.mjs` › reuse without a plan and across viewer levels, `pickOffer` at levels 1, 3 and 4, `planDiffers`.
  `tests/packaging.test.mjs` › the two new gap shapes.

## 0.21.0 (2026-12-13)

Playlists for a series: list them once in the config, link each to the profiles that make its videos, and every video made with that profile lands in its playlist without anyone passing an ID by hand.

- **The config's `"playlists"`:** `"<key>": {"id": "PL…", "title": "…", "profiles": ["<profile>"], "note": "what goes in"}` (`profiles` and `note` optional). `setup.mjs playlists [--json]` lists them with their linked profiles, and flags an ID that isn't a playlist's or a profile that doesn't exist.
- **The setting** `playlist` in `style.json`: a playlist key, a playlist ID or `none`. A playlist whose `profiles` lists the profile in use (`--profile`, or the `default` one) proposes itself, shown as `profile <name> via playlist <key>`; `--set playlist=<key|id|none>` overrides it ("for the weekly series"). An unknown key or a malformed ID exits 2. A Short never carries one, and `save` and `--last` leave it out (the link lives on the playlist's side). The settings summary shows a `playlist` row when one is set or there are playlists to pick from.
- **Packaging (§6):** `youtube.json` carries `"playlist": {"id", "title", "url"}`, the description gets a "more episodes" line with the playlist URL before the footer, and the end screen points to the playlist. `youtube-meta.mjs` checks the ID and that the URL is its own, warns when `style.json` has a playlist `youtube.json` lacks (or another one) or the description doesn't link it, and prints a `playlist` line. Publishing by hand (§8) gets "add it to the playlist in Studio".
- **Zernio:** `zernio.mjs plan` puts the long video in its playlist without `--playlist` (`style.json`'s, else `youtube.json`'s) and prints where it came from; `--playlist none` keeps it out, and a malformed `--playlist` exits 2. The publish summary's manual checks name the playlist, and say to add it in Studio when the long video went up by hand or the playlist couldn't be set. `references/zernio.md`: never set a default playlist in Zernio or Studio.
- Tests: `tests/setup.test.mjs` › playlists (the profile link, `default`, `--set` with a key, an ID and `none`, the exit-2 cases, Shorts, `save` and `--last`, `playlists`), `tests/youtube-meta.test.mjs` › the playlist, `tests/zernio.test.mjs` › the playlist (`plan` without `--playlist`, the post's `playlistId`, `--playlist none`, the manual checks).

## 0.20.1 (2026-12-13)

Topics are now scored on their angle, and the growth lessons behind the playbooks ship with the skill.

- **Topic scoring (§2):** a new criterion, **Angle**: a take the viewer hasn't heard (a first-hand test, a number, a result against what most people believe), not the summary the top results already give. A topic that scores 1 needs a sharper take before it's offered. Trend scans and channel reviews score their ideas with it too.
- **Channel review playbook:** a laggard with real demand gets its idea checked (a generic angle, proof that didn't back the claim) before its packaging and hook.
- **`references/youtube-learnings.md`:** the lessons on reach, topics, titles, retention, value, Shorts, comments, judging a video and expectations, each with its source (Adam Ivy; three Kallaway videos from 2025-03-26, 2026-09-03 and 2026-10-29) or marked as ours.

## 0.20.0 (2026-12-12)

Two settings and a round of reach lessons from Adam Ivy's "9 Reasons YouTube Stopped Showing Your Videos" (2026-11-27): who owns a topic before you pick it, a comment ask that gets answers, and the retention and traffic numbers a channel review reads.

- **`"competition": "on"`** (off by default; config `video.competition`, a profile, or "check the competition"): before the topic question (§2), `scripts/competition.mjs` reads the top 5 results for each finalist's main phrase and the channels behind them, and gives a verdict: `owned` (4+ from channels with 100k+ subscribers, or a year old with 100k+ views), `contested`, `open` or `unknown`. An owned topic gets a narrower question next to it, and the topic scores gain a fifth criterion, Winnable. `check` uses `YOUTUBE_API_KEY` (≈ 102 free quota units a phrase, `--dry-run` first); `import` reads a YouTube tool's saved search. `--big` moves the line.
- **`"commentAsk": "on"`** (off by default): one spoken question at the end of the idea it is about, marked `> COMMENT`, shown on screen with an `over` card and repeated by the pinned comment; in a Short, the last line of the `[PAYOFF]`. `script-stats.mjs` warns when it's missing, repeated, not a question, generic, in the hook, intro or outro, next to the subscribe ask, or not on screen.
- **`setup.mjs`** carries both into `style.json` (`true`/`false` work too, anything else exits 2), shows them in the summary, notes a missing `YOUTUBE_API_KEY`, and adds the competition check to the estimate.
- **Script playbook:** something usable before 0:30, no coasting middle (the 0:30 and 50 % marks to watch), the stranger test for titles (and click-bait level 1–2 for a channel without momentum), a description whose first lines say who the video is for, and the Comment ask section.
- **Channel review playbook:** a young video isn't a laggard, CTR falls as reach grows, comments as an early signal, retention at 0:30 and at 50 % and the Suggested share as rules of thumb with their source, "Channels your audience watches" for drift, and a new comparison: Suggested against Browse, and the Shorts balance.
- **SKILL.md:** the topic's Fit also reads the channel's last 10 uploads; the 30-second preview says what the viewer can already use; the delivery message says to judge a video at 30 days, not 48 hours. Shorts playbook: why Shorts stay a door into the long video.
- Tests: `tests/competition.test.mjs` (the verdict, `check` against a stubbed API, `--dry-run`, `import`), `tests/setup.test.mjs` › competition check and comment ask, `tests/script-stats.test.mjs` › the comment ask (long video and Short).

## 0.19.2 (2026-12-11)

- **Title model, original titles:** `title-model.mjs build` now checks every row that didn't come from the YouTube API against oEmbed, whatever its importer calls itself. Before, it only checked rows labelled `import`, so data imported under another label (the internal copy's `manifold`) kept a tool's auto-translated titles and could be dropped as another language or tagged wrongly. Found on a 457-title run where 121 titles were auto-translated.

## 0.19.1 (2026-12-11)

A standing choice of thumbnail styles: the layouts and angles a channel's viewers click are picked first, and the ones they ignore are left out.

- **The setting** `"thumbs": {"prefer": [...], "avoid": [...]}` (config `video.thumbs`, a profile, or `--set thumbs.prefer=versus,generated --set thumbs.avoid=number` for one video). Each list holds layouts (`versus`, `tier`, `generated`…) or angles (`desire`, `fear`…). Optional: without it, nothing changes.
- **`setup.mjs`** carries it into `style.json`, checks every name (exit 2 on an unknown one, or one in both lists), shows it in the settings summary, and notes when `generated` is preferred with no generated C, or avoided with one. A request's `thumbs.prefer` keeps a profile's `thumbs.avoid`. `thumbs=null` clears it for one video.
- **Thumbnails (§7, thumbnail playbook › Preferred styles):** the gallery leads with the preferred layouts that fit and leaves out the avoided ones; A and B are the first two preferred styles the video can fill honestly, then the click-bait level's pair; `generated` in `avoid` drops the generated C; in autopilot the picks come from the list. Shorts covers don't read it.
- Tests: `tests/setup.test.mjs` › thumbnail styles (absent by default, the config into `style.json` and the summary, the comma list and the merge with a profile, angles, clearing, `save` and `--last`, the exit-2 cases, the notes).

## 0.19.0 (2026-12-11)

A title mode: propose titles the default way, or first build a decision model of the niche for the video's viewer and topic, which measures the title and opening features that go with videos beating their own channel. It is the method behind a December 2026 study of 549 Spanish AI-video titles, made repeatable for any niche.

- **The setting** `"titles": "default" | "model"` (config `video.titles`, default `default`). First-run setup asks once, in its own question (§0): `Decision model (recommended, a few minutes longer)` or `Default`. Each video can change it in the settings summary ("analyse the titles" → `titles=model`). A look never sets it. Without a `TYPESAFE_API_KEY`, `setup.mjs` switches `model` to `default` and says so; with the key and the default mode, it suggests the model.
- **`scripts/title-model.mjs`**, run in the brief (§3) and saved in the video's own `analysis/` folder:
  - `plan`: the viewer, the keyword, 8–16 queries, a niche regex; the cost before anything is spent.
  - `reuse`: another video's model under 30 days old with the same keyword and viewer, copied for free.
  - `fetch`: `trends.mjs` searches with `YOUTUBE_API_KEY`, then the uploads of the channels behind the results. With a YouTube connector instead, its JSON goes through `trends.mjs import`.
  - `build`: outliers against each video's own channel, original titles from YouTube oEmbed when a tool translated them, and titles in another language, off the niche or alone in their channel dropped. It also picks each channel's best and worst video for the hooks.
  - `tag`: JEV (TypeSafe.ai), one yes/no question per label, resumable, on the niche's titles and openings and on your own.
  - `sample`: 10 tagged items to read before trusting a label.
  - `analyze`: the effect of each feature inside each channel (×, and in how many channels it was ahead), verdicts (wins, loses, neutral, thin), the best pairs, the hooks paired best against worst with a sign test, and your channel against the niche's top quarter. Writes `model.json`, `tags.csv` and `report.md`.
  - `show`: the short version for the brief, with the top 5 outliers.
  - **Top outliers**, in `report.md`: the 15 biggest hits, at most 2 per channel, with the winning, losing and other features each carries, to learn the move from (never the words). `fetch --min-views N` lowers the bar for a channel to be listed, to learn from channels your size.
  - `rank`: candidate titles scored against the model, with the features each carries, a signal, and honesty checks (free, new, a number, money; over 60 characters). Writes `titles.md` and `rank.json`.
- **`scripts/title-labels.mjs`**: 16 title labels and 20 opening labels as yes/no definitions with English and Spanish examples, plus a title's shape (capitals, length, emoji, brackets, `!`, `?`, "how").
- **The workflow:**
  - The brief gets a `## Title model` section, which the outline's hook follows.
  - The hook check reads the losing openings.
  - §6 writes 8–10 candidates, ranks them, and keeps the top 3 that pass the honesty checks.
  - A Short's candidates are ranked against the long video's model.
  - `youtube-meta.mjs` warns when the mode is `model` and no ranked battery exists.
- **`references/title-model-playbook.md`**: the steps, the costs, how to read the numbers (inside the channel; tendencies, not causes), how titles use them, and the files.
- `trends.mjs fetch` takes `--formats` and `--region`, so a plan can override the watchlist's. The channel review joins `titles` with the other settings.
- Tests: `tests/title-model.test.mjs`:
  - the statistics on synthetic channels (lift inside the channel, verdicts, a big effect in one channel staying neutral, the sign test, pairs, hooks)
  - `scoreTitle`, the labels and the title shape
  - the CLI from saved listings: `plan`, `fetch --dry-run`, `build`, `tag` through a stubbed TypeSafe (one call per title, the key never printed, resumable), `sample`, `analyze`, `show`, `rank`, `reuse`
  - the setting in `setup.mjs` and the `youtube-meta.mjs` warning

Checked against the 2026-12-09 study's own data: `analyze` gives its numbers (GRATIS 3.1×, ahead in 20 of 24 channels; no word in capitals 0.56×, 8 of 32; GRATIS + a concrete result 3.87×, 17 of 19; free use promised in the opening, 8 pairs to 2, p 0.109).

## 0.18.0 (2026-12-11)

Headlines that move like kinetic type, and filmed slides that follow a look's CSS.

- **Text entrances** (`"entrance"` in `style.json`, `--entrance` for one run; `scripts/entrance.mjs`, `references/video-playbook.md` › Animation): how the headline of a `statement`, `word`, `point`, `chapter` or `quote` slide comes in with animations on. `rise` is the default and unchanged; `words` brings it in word by word, `zoom-in` grows it from small, `zoom-out` lands it from big, `focus` sharpens it out of a blur. `auto` picks by layout (a `word` lands from big, a `chapter` grows in, a `quote` sharpens) and gives statements and points the next of words, zoom-in, words, focus, which suits pace 5–6. The highlight sweeps once the headline has landed, the line under it follows, and every word ends exactly where the still has it. A cue's own `"entrance"` sets one slide; a look can set its own. Asked with the animations (SKILL.md §1b), carried by `setup.mjs`.
- **A filmed slide follows the look**: its cache key now includes the look the page draws it with (theme, a look's or the video's own `theme.css`, fonts, channel, language) and the slide's label. Before, changing `theme.css` kept the old clips until `$W/video/clips/` was deleted by hand.
- Tests: `tests/entrance.test.mjs` (the setting, `auto`, a cue's check, `setup.mjs`) and `tests/entrance-page.test.mjs` (each entrance in the real slide page, the words staying where the still puts them, and the renderer filming a slide again when only the CSS changed).

## 0.16.2 (2026-12-09)

A hook check: the first sentences of every hook judged on the four mistakes that make viewers leave (from Callaway's breakdown of short-form hooks), in the playbook, the outline, the self-review after the script and the checker.

- **The hook check** (`references/script-playbook.md` › The hook check): a hook needs topic clarity and on-target curiosity, and four mistakes break it: **delay** (the topic arrives after warm-up lines), **confusion** (it reads two ways, or uses words the viewer doesn't know), **irrelevance** (the viewer doesn't see themselves in it: "I" instead of "you", a nice-to-know instead of a pain) and **disinterest** (no gap between what the viewer believes and what the video shows, stated or implied). Sentence 1 names the topic, sentences 2–3 set up the contrast. A faceless video has no face to carry a vague line, so the first slide shows the topic too. Weak and better examples, in English and Spanish.
- **`scripts/hook.mjs show <$W | a Short>`**: the hook read alone (its first three sentences and the first slide's words), the promise it keeps, the signals, the four questions, and the brief's `## Hook check`.
- **Self-review after the script** (SKILL.md §4): before the emotion pass, the four verdicts (`pass`, `fail` or `traded`, with the reason) go in `brief.md` › `## Hook check`; a failed check gets three first sentences from different openings and the best one. The verdicts are shown with the 30-second preview (§5b), and each Short's hook line gets the same check (§9).
- **The outline** shows the hook's first sentence word for word and its contrast (`- **Hook:** failure: "…" · contrast: … → …`); `outline.mjs` reports a hook line without them.
- **`script-stats.mjs` warns** (`hook check (delay|confusion|irrelevance): …`) on a warm-up opening ("Picture this", "Here's the strange part", "Imagina esto"…), a first sentence over 15 words, a first picture with no words, "I" or "we" and no "you" in the first two sentences, and a passive with its agent; in a Short too. With a brief: when the `## Hook check` is missing, a verdict failed, or the first sentence changed after the check or since the approved outline.
- Rules that pushed hooks toward delay now say the opposite: the story look's cold open names the problem in its first sentence, the emotion arc withholds the answer and never the topic, the hook says "you" before "I" and "we", and "contrast" now means the gap between beliefs (the long-line, short-line rhythm is "cadence"). The example ideas (`video-ideas.example.csv`) open with the viewer.
- **Trend scans and channel reviews** judge each hook they read on the same four checks, with the seconds until the topic is clear, so "the champions name the topic in 3 s, the laggards in 12" can become a finding.
- Tests: `tests/hook.test.mjs`: sentences, each signal in English and Spanish, the brief's verdicts, the outline's hook line, `script-stats.mjs` on a long video and a Short, and the `show` CLI.

## 0.16.1 (2026-12-09)

- **A look can bring its own CSS** (`theme.css`, a string or a list of lines; `references/video-playbook.md` › Look): rules applied after the built-in styles on every slide, for what the colour and font roles can't say, such as uppercase headlines, the highlighted words in a solid box, wider margins so screenshots are bigger, or outlined windows with a hard shadow. A slide whose look has none drops the previous look's rules.
- Tests: `tests/theme-css.test.mjs`, in the real slide page: a string and a list both apply, and a look without `css` removes them.

## 0.16.0 (2026-12-08)

Motion borrowed from listicle Reels, where a wall of options narrows to the few that matter, a stepper shows how much is left and a character reacts to every line. Each piece is its own choice: two new layouts the script uses where the content fits, and three settings that stay off unless you pick them.

- **`grid` layout** (`references/video-playbook.md` › Layouts): a wall of 4–24 cards fills one by one while a counter counts ("12 repos"). At `focusAt` (a word of the voiceover, or seconds) the `focus` cards step forward with a ring pulse, the rest blur and dim, and the counter turns to "4 of 12". Titles shrink together to fit their column.
- **`versus` layout**: two sides side by side (stacked in a Short). Each has a label, a value that counts up or a line, and an optional demo: a ball crossing its track with the side's easing (`linear`, `smooth`, `bounce`, `back`), or a bar filling. `win` lights one side and ticks it; the other dims.
- **`steps` items** (Overlays and pins): a stepper with done chips ticked, the current one glowing and the rest numbered. Pinned, it steps on with `current`: the new chip bounces and the finished one gets its tick. Too wide for the frame, only the current chip keeps its label, then only it shows, after "n/N".
- **`character` items**: the mascot, a person or a robot drawn with the scene library, in a pose. Pinned, it sits in a corner and acts each new pose. The old pose holds until the change's word.
- **`"steps": "auto"`** (off by default; a long video): one chip per idea, pinned from the first idea to the last and kept through the mid hook. It replaces the "Idea n of N" label. Needs 2–8 ideas.
- **`"sidekick"`** (off by default; `on` = the look's mascot, or `ghost` · `person` · `robot`): a character in a corner of every slide.
  - It reacts to a cue's `react` (a pose, or `{pose, at}`), else to the slide's first toned line (surprise → shock, excited → cheer, suspense → think…). A big reaction lasts one slide, then it settles.
  - It finds a free corner (in a long video, then a smaller seat in the right margin) and sits out slides with no room or with characters of their own.
- **`"captions": "pill"`**: word by word, each word popping in as it's spoken, the spoken one in an accent pill.
- **Sound** (with `sfx` on): a whoosh at a grid's focus pull and a ding when a versus winner lights up, both only with a `focusAt`. The stepper ticks when it steps on; the sidekick pops in and changes pose silently.
- **`script-stats.mjs` checks a Short's cues** the way the renderer does: overlays, pins, `focusAt` and `react` words, grid and versus fields. Before, a Short's mistakes only showed at render time.
- `setup.mjs`: `steps` and `sidekick` are in the settings summary. The request phrases map to them ("with a progress bar" → `steps=auto`, "a robot sidekick" → `sidekick=robot`, "word pop captions" → `captions=pill`). A look can't turn either on.
- `scenes.js`: `window.figure(who, pose)` draws one character on its own.
- **Fix: headings sized with the wrong font.** Web fonts load on first use, so a slide whose font wasn't loaded yet had its heading fitted with the system fallback. On Linux the fallback is narrower, so the heading kept a large size and overflowed once the real font arrived ("text does not fit even at 64px"). `render-video.mjs` now loads every font before the first slide and before the captions.
- Tests:
  - `tests/motion.test.mjs`: the checks, `addSteps` and `addSidekick`, word states for karaoke and pill, and the settings through `setup.mjs` and `script-stats.mjs`.
  - `tests/motion-page.test.mjs`, in the real slide page: the stepper's chips, compact and mini; the sidekick's seat, corners, sitting out and pose crossfade; grid and versus stills and their timing; scene characters still acting (their act is now shared with the sidekick); the pill caption page; and `render-video.mjs --slides` with every new setting on, in 16:9 and a Short.

## 0.15.1 (2026-12-08)

Shorts titles and length, from the first 46 Shorts of a Spanish AI-tips channel, and Zernio's API v2 for scheduling and the channel review.

- **Short titles** (`references/shorts-playbook.md` › Packaging): a first-person test or confession first ("I asked an AI agent to count a file that didn't exist"), then a surprising concrete claim, then an order to stop ("Stop asking AI for five posts"). No questions, feature announcements or how-to labels, which were at the bottom; first-person titles had a median of 315 views against 91.
- **Picking moments**: a test or a surprise over a product tour or a how-to step.
- **Length**: 30–45 s, about 40 at best (was 30–55). 38–42 s Shorts had a median of 199 views, 43 s and longer 78. `script-stats.mjs` and `render-video.mjs` now warn past 50 s (was 58).
- **Zernio API v2** (`scripts/zernio.mjs`, references/zernio.md › API versions): profiles, accounts, the queue's next slot (the profile's default queue), the profile's other posts for spacing, uploads (started, sent, then confirmed), and creating, reading, editing and deleting posts all go to `api.zernio.com/v2`, ahead of v1's end of support on 2027-03-07.
  - TikTok's settings are sent in camelCase, and every cover (YouTube thumbnail, TikTok and Reels cover) as `thumbnailUrl`.
  - Every write carries an `Idempotency-Key` made from the call, so sending the same post again can't post twice. A duplicate Zernio refuses (the same video to the same account within 24 hours) stops with where to look.
  - A post with a subtitle track (`uploadSubtitles`) still goes through v1, because v2 can't attach one. `publish.json` records each post's version (`api`), and `check`, the description edit and `cancel` use it. Posts planned earlier count as v1.
- **Channel review on v2 only** (`scripts/champions.mjs`): each YouTube video's first 30 days now come from `/metrics/insights` by day (`views`, `averageViewPercentage`, `subscribersGained`). If Zernio refuses a metric name, it asks again for its default metrics and leaves the rest empty.
- Tests: `tests/zernio.test.mjs`, now on API v2:
  - the v2 bodies (platform options, covers, nothing from v1)
  - a subtitled post kept on v1
  - `long --confirm` through the upload's start, send and confirm, and the Idempotency-Key
  - `check` reading v1 and v2 posts
  - a v2 duplicate
  - `status` with v2 profiles, accounts and the default queue

  `tests/champions.test.mjs`: the first 30 days from v2 insights, and the fallback when a metric name is refused.

## 0.15.0 (2026-12-08)

A channel review: which of your own videos and Shorts beat your channel's median, what they were made with, how they compare with your niche, published ranges, your ICPs and keywords, and what to change. It runs when you ask ("what's working on my channel?"), works with whatever is connected, and changes nothing without your yes.

- **Channel review** (SKILL.md §11, `references/champions-playbook.md`): sources → your numbers → join to the settings → champions and laggards → compare → `report.md` → one question for the changes and ideas you want. Each review is a dated folder, `videos/.champions/<date>/`.
- **Your numbers from Zernio** (`scripts/champions.mjs fetch`, same `ZERNIO_API_KEY` as scheduling):
  - Every post of the profile on YouTube, TikTok and Instagram, including the ones not posted through Zernio (API v2 post metrics).
  - Each YouTube video's first 30 days: views, average view %, subscribers gained (v1 daily views, until v2 has an equivalent).
  - It needs Zernio's analytics: included in usage-based plans, an add-on on older ones. A 402 says so, and a daily-views error keeps the post metrics.
- **Other sources, same rows after** (`champions.mjs import`):
  - the Zernio MCP's saved answer (`--kind zernio`)
  - a YouTube connector's listing of your channel, such as Manifold (`--kind manifold`)
  - your uploads through the free YouTube API (`trends.mjs fetch --channels @you --no-keywords`, then `--kind trends`)
  - a YouTube Studio export (`--kind studio`), the only source of impressions and click-through rate
- **Champions and laggards** (`champions.mjs score` → `sheet.md`):
  - Each platform and format is ranked against your own median, on 30-day views when every video has them, otherwise on views a day.
  - Champion: ≥ 1.5× the median and in the top quarter. Laggard: ≤ 0.67×.
  - Fewer than 6 videos in a group is an "early read": notes per video, no conclusions about settings.
- **Joined to how each video was made** (`champions.mjs join`): links each video to its folder through `publish.json` or the topic sheet, then reads:
  - the settings (`style.json`)
  - the title's shape (`youtube.json`: number, curiosity gap, only the topic)
  - the thumbnail angles and the Test & compare winner
  - the real length and slides a minute

  The sheet lists what 2+ champions share, against the laggards, as a correlation to test.

- **Compared with the niche, ranges, ICPs and keywords**:
  - The niche: a trend scan at most 7 days old is reused for free; otherwise a connector's listing of the watched channels.
  - Published ranges: each cited with its source and date, never from memory.
  - ICP fit: champions that fit no ICP or pillar get an "audience drift" warning.
  - Keyword demand and gaps: with a keyword tool such as Manifold, after a cost estimate and under the config's `review.maxCredits`.
- **Proposals where they belong**: settings into a `champion` profile or the config's `video` defaults; the look into `look`; hooks into `script`; titles, thumbnails and Shorts into the playbooks. Ideas go into the topic sheet through `trends.mjs ideas --dir <review>`, with each champion's × in `notes`. One change at a time, each naming the video that will test it.
- **The topic sheet's 30-day columns** (`champions.mjs fill`, `--dry-run` first): `views_30d`, `avg_view_pct_30d` and `subs_gained_30d` from Zernio, and `ctr_30d` from a Studio export. Only values a source gave, never over a filled cell (`--overwrite` when asked); CRLF sheets keep CRLF.
- Config: an optional `review` block (`minAgeDays` 7, `windowDays` 365, `maxDaily` 50, `maxCredits` 25). `trends.mjs fetch --no-keywords` lists only channels.
- Follow-up: `zernio.mjs` scheduling still uses Zernio's API v1, supported until 2027-03-07.
- Tests:
  - `tests/champions.test.mjs`: import, join, score (champions, laggards, the early read, young videos, Shorts apart), merging sources, the Studio export, `fill` (dry run, never over a filled cell, `--overwrite`, CRLF), and `fetch` through a stubbed Zernio (first 30 days, a 402 on post metrics and on daily views, no key, the dry run)
  - the channel review's ideas in `trends.mjs ideas`
  - `--no-keywords` in `tests/trends.test.mjs`
- README: the channel review in What you get, What it does, the flow diagram (the 30-day results edge is now real), Requirements and the Roadmap.

## 0.14.0 (2026-12-08)

Titles that sell the payoff, TikTok captions written like the niche's best posts, posts kept apart on each network, and four new looks you can try in seconds. Built on a study of what works on TikTok and YouTube right now (December 2026, top posts and fast-growing faceless channels; no channel copied).

- **Click-bait level** (`"clickbait"`, 0–5, default 3): a new setting in the settings summary (with its own question, `--set clickbait=<n>`, and the config's `video.clickbait`) for how hard titles and thumbnails sell: 0 informational ("What is prompt caching?"), 1 descriptive, 2 benefit-led, 3 curious, 4 bold, 5 clickbait ("The tip that will make you save money with your prompts!"). It drives the titles, the thumbnail A/B pair, a Short's title and cover, and a TikTok caption's first line; the video pays off the promise at every level. Profiles and "same as last time" carry it; a look can't set it.
- **Titles with a number or a curiosity gap** at level 3, the default (script playbook › Titles): of the three title options, at least one carries a number the video proves and one a curiosity gap; none only names the topic ("Prompt caching: what it is" → "The one setting that halves your prompt bill"). The playbook has the rules, a before/after table and the formulas behind today's most-viewed faceless videos (number + gap, belief reversal, benchmark, compression, paradox, small list), with a saturation check. Shorts' titles follow the same rules.
- **Thumbnails**: the default A/B pair follows the click-bait level (thumbnail playbook › How to use it): `explain` vs `proof` at 0–1, a number vs a curiosity gap at 3, `curiosity` vs `fear` or `contrarian` at 4–5. `render-thumbnails.mjs` doesn't warn on a topic label or a question at 0–1, nor on hype at 4–5; every variant still needs its `claim`.
- **`youtube-meta.mjs`** checks the titles against the video's click-bait level (warnings only; `scripts/packaging.mjs`): hype or a `!` at 0–1, a title that only names the topic from 2, no option with a number or a curiosity gap at 3, a chosen title with neither at 4–5. It prints the level in its summary.
- **TikTok captions** (shorts playbook › TikTok): the caption is TikTok's title, so it now runs 250–450 characters in 3–5 lines (the top 60 posts in the sample: median 287), line 1 a claim with a number or a gap, 1–3 emojis (2–4 in Spanish, where the niche uses them far more) on line 1 and on the save (📌) and comment (👇) asks. `youtube-meta.mjs` warns on a TikTok caption under 200 or over 600 characters, a long first line, no emoji and emoji piles. Instagram captions don't change.
- **Spacing between posts on one network** (`scripts/spacing.mjs`, references/zernio.md › Spacing): with Zernio, `plan` reads the profile's other posts and keeps each network to a minimum gap and a cap per day (by default YouTube ≥ 20 h and 1 a day, long videos and Shorts together; TikTok ≥ 8 h and 2 a day; Instagram ≥ 20 h and 1 a day). A Short that clashes moves to the next day that clears it, at the same clock time, and the plan says why; a clash on the long video's chosen time is a warning. `shorts` checks again before posting and stops on a new clash, so nothing moves without the user seeing it. Change it in the config's `publish.spacing`, a video's `style.json` `spacing`, or for one run with `--spacing tiktok=6h/3`; `false` or `--no-spacing` turns it off.
- **Four new looks**: `dark-documentary` (mysteries, history, true crime: near-black, film grain, condensed bone-white type, red and yellow), `stick-figure` (psychology and habits: white stage, black ink, a blue protagonist; best with generated illustrations), `money-infographic` (money and economics: banknote green, cream Anton, gold amounts) and `kinetic-type` (top-N lists and facts: huge Anton words on black, yellow and red). Each has its palette, fonts, image style (with a day version for the dark ones), narration and slide rules, and a preview. `kinetic-type` defaults to pace 5; pace 6, captions and sound stay separate settings.
- **Dark looks**: `"mode": "dark"` in a theme draws every slide on the dark colour, and a cue's `"theme": "light"` is the punch. The contrast check then measures `main` and `accent` against that dark colour.
- **Try a look**: `scripts/preview-style.mjs <look>` renders six sample slides in any look in a few seconds, free (`--lang es`, `--theme` to try a colour, your own `my-*` looks too); `--all --sheet` remakes every preview and `docs/styles.png`, which now shows all nine. The look question in the settings suggests the new looks by topic.
- Anton and Oswald, already bundled for thumbnails, can now be used on slides by name.
- Tests: `tests/packaging.test.mjs` (titles at every click-bait level, TikTok captions, `youtube-meta.mjs`), the click-bait level in `tests/setup.test.mjs` and `tests/claims.test.mjs`, `tests/spacing.test.mjs` (the rule, placing, Zernio's posts, `shorts` stopping on a clash with a stubbed fetch), the dark-look contrast check and every shipped preset in `tests/style.test.mjs`, and a `preview-style.mjs` smoke test.

## 0.13.1 (2026-12-06)

A one-time, plain request at setup to credit the skill in your videos' descriptions. Nothing changes in how videos are made.

- **First-run setup asks once** (SKILL.md §0): after the four setup questions, one separate question asks whether each long video's description may end with a one-line credit to this skill. It says why (the skill is free and open source, and that line is how other creators find it), shows the exact line, and says everything works the same either way. `Yes, add the credit line` or `No thanks`, saved as `"credit"` in the config. It's never asked again or mentioned in later videos; only "reset setup" brings it back.
- **The credit line** goes last in long videos' descriptions only, never in Shorts, in the video's language (a Spanish version for Spanish videos), with the plain repo link and no tracking.
- **`youtube-meta.mjs`** warns (it doesn't fail) when the credit is on but the description lacks the link, so a "yes" isn't lost along the way.
- Projects set up before this version keep their current setting: the credit stays on unless the config says `"credit": false`.
- README: what the credit is and how to change it. Tests: `tests/youtube-meta.test.mjs`.

## 0.13.0 (2026-12-06)

Your channel's languages, and each video's language set on YouTube when it's uploaded.

- **Channel languages**: `identity.languages` in `faceless-youtube.config.json`, the languages the channel publishes in as YouTube language tags (`["en"]`, or `["en-US", "es-ES"]` for a bilingual channel with regional tags). Without it, a `YouTube languages` row in `channel.md`, else `identity.language`. The first-run setup asks for them with the channel's name and handle.
- **The video's language on YouTube** (`scripts/zernio.mjs`): the long video and each Short on YouTube now go out with `defaultLanguage` (the title and description language) and `defaultAudioLanguage` (the video language), the channel's tag for the video's language (`es` → `es-ES` when the channel lists `es-ES`). `youtube.json` can set either one itself when it differs, such as an English title on a Spanish video. TikTok and Instagram have no language setting, so nothing changes there.
- `plan` shows the language, stops on a tag YouTube doesn't take, and warns when the video's language isn't one of the channel's (the wrong channel, or a language to add). The publish summary asks to check it in Studio.
- **Uploading by hand**: `youtube-meta.mjs` prints the language to set in Studio (Details › Language and captions), and SKILL.md §8 lists that step.
- Tests: the language in the `long` and `shorts` bodies (`--dry-run`), `youtube.json`'s own fields, the summary line, and `channelLanguages` / `youtubeLanguage` in `style.mjs`.
- README: `identity.languages` in the config table. Roadmap: channel languages shipped, and **scheduling with the YouTube API directly** (no third party, more of YouTube's fields) as next.

## 0.12.0 (2026-12-06)

A publish summary after every Zernio upload: what went where, its link, and what's left to check by hand. Nothing changes in how videos are made or scheduled.

- **The table** (`scripts/zernio.mjs`): `long`, `shorts` and `check` now end with one row per resource and platform: the long video on YouTube, then each Short on YouTube Shorts, TikTok and Instagram Reels. Each row says when it goes out (in the profile's timezone), its status (`scheduled`, `published`, `failed: <Zernio's reason>`, `skipped: <why>`, `not scheduled yet`) and its link once the platform has one. Platforms not connected in Zernio are named once below the table. The columns are padded, so the Markdown table reads well in a terminal and renders as a table in chat.
- **Manual checks**: a checklist under the table, problems first (a platform that failed, a video or Short not scheduled yet), then the long video in Studio (title, thumbnail and go-live time, the AI disclosure, pinning the first comment, subtitles when `uploadSubtitles` is off, the end screen, Test & compare), then each Short (Related video, the long video's link in its description, the comment to post and pin, the cover and AI label on each platform), then when to run `check` and the topic sheet values.
- **`zernio.mjs summary <$W>`** prints it again at any time from `publish.json`, offline and without a key; `--json` gives `rows`, `notes`, `todo` and the topic values. Each run also saves it as `$W/publish-summary.md`. `check --json` includes it as `summary`.
- SKILL.md §8b and §9b: the agent shows the table and the checklist as they are after scheduling the video and the Shorts, and again after `check`. `references/zernio.md` has a Publish summary section.
- Tests: `tests/zernio.test.mjs` covers the table, the checklist, the saved file, `--json`, a run with no key and no network, and `check` refreshing the links (stubbed fetch).
- README: the summary in What it does; the roadmap row.

## 0.11.2 (2026-12-05)

A test suite, so fixed bugs stay fixed. Nothing changes in how videos are made.

- **`npm test`** in `skills/faceless-youtube-video-creator` runs Node's built-in test runner (`node --test`, no new dependency), offline. The tests in `tests/` cover:
  - the shared modules (`csv.mjs`, `tones.mjs`, `claims.mjs`, `env.mjs`, `style.mjs`, the scene backgrounds in `assets/scenes.js`);
  - the command-line scripts, run the way you run them, in a temp project: `setup.mjs` (propose, write, save, `--profile`, `--last`, a video from a source), `trends.mjs` (score, diff, ideas, `fetch --dry-run`), `script-stats.mjs` (structure, hook openings, summary form) and `providers.mjs --check`, against a stubbed `fetch` so no key or network is needed;
  - a slides smoke test: `render-video.mjs --slides` on a two-slide script in headless Chromium, skipped when Chromium can't start.
- **Regression tests for past fixes**: profiles and "same as last time" never carry the topic or the source (0.8.2), the trend scan keeps a CRLF topic sheet CRLF (0.8.2), and scene clouds keep their position off the element the drift animates (0.6.6). Each one fails if its bug comes back.
- **CI**: GitHub Actions runs `npm test` on every pull request and push to `main`, on Node 20 and 22, with Chromium installed.
- **Contributing**: CONTRIBUTING.md has a Tests section, and every bug fix now comes with a regression test. The bug report asks for the smallest input that reproduces it, and a new pull request template asks how the change was tested.
- **Node 20 or newer is required**, not 18 as the README, SKILL.md and `package.json` said: the Playwright the skill installs (1.63), which renders every slide and thumbnail, stops on Node 18. The smoke test caught it. The docs and `engines` now say 20+.
- README: how to run the tests; the roadmap row.

## 0.11.1 (2026-12-05)

A denser, louder edit when you want one: an overload pace, things that pop in on the word that says them, a meter pinned across the cuts, karaoke captions, sound effects and a music bed. Each is its own setting, off by default, in long videos and Shorts alike; a video that uses none of them renders exactly as before, and no look turns them on.

- **Pace 6, overload** (video playbook › Pace): a new visual every 1.5–2.5 s, hard cuts and a punch-in on every slide. A slide whose line stops mid-sentence is voiced together with the next one, as one take, so the sentence keeps its flow while the picture cuts under it; each slide gets its share by word timing. `script-stats.mjs` checks the 2.5 s limit and warns about slides too quick to read.
- **Overlays** (`over` on any cue; video playbook › Overlays and pins): a `sticker` (tilted callout), a `chip` (pill tag), a `card` (dark aside) or a `meter` (a bar that fills while its number counts, its colour following the value), placed by name (`center`, `top-right`, …) or `[x, y]`, popping in at `at`: a word of the slide's voiceover or seconds into the slide. They keep their word timing however short the slide.
- **Pins** (`pin` / `unpin`): an overlay with an `id` that stays on screen across slides until unpinned; a later `pin` with the same id changes it, and a meter fills from its last value. Pins stack at the top or bottom, skip chapter cards, keep the slide still (no push-in) so they don't jump, and never cover the heading, label or wordmark (the render stops and says so).
- **`meter` layout**: up to four bars on a slide.
- **Captions** (`"captions"`): `auto` (chunks in a Short, none in a long video, as before) · `chunk` · `karaoke` (word by word, the spoken word in the accent colour, `**emphasis**` from the script boxed) · `off`. A long video now can have them too, in a band at the bottom its slides keep clear of. The voice reads karaoke lines without the `**` marks, and the `.srt` never shows them.
- **Sound** (`"sfx"`, `"music"`): sound effects `off` · `light` (pops, ticks, a ding when a meter lands, a punch on `word` slides) · `on` (also a whoosh on every cut), synthesised with ffmpeg, so nothing to license; a cue or overlay can silence or pick its own. A music bed from a file you supply, looped, faded and ducked under the voice. `sfxVolume` and `musicVolume` adjust them.
- Settings: `captions`, `sfx` and `music` in the settings summary (§1a), with their own §1b question and a "captions or sound" change at the 30-second preview; pace 1–6. A style preset can't set them. **`scripts/overlays.mjs`** holds the checks, pins, word timing and sounds, shared by the renderer and the checker.
- README: the overload edit in What it does; the roadmap marks it shipped.

## 0.11.0 (2026-12-05)

Optional scheduling with Zernio: the finished video goes to YouTube, then its Shorts go to YouTube, TikTok and Instagram, after you say yes.

- **Schedule the long video** (SKILL.md §8b): with `"publish": "zernio"` in `style.json` (`--set publish=zernio`, or a profile) and a `ZERNIO_API_KEY`, the skill shows the plan and asks before anything goes out, in every autonomy mode, autopilot included. The plan covers when it goes public (`--at`, the next Zernio queue slot with `--queue`, or `--now`), the channel, the title, the thumbnail and the first comment. **`scripts/zernio.mjs`**:
  - `status`: the key (never printed), the Zernio profile, the connected YouTube, TikTok and Instagram accounts, and the next queue slot.
  - `plan <$W>`: writes `$W/publish.json`. It checks the files, `youtube.json` (`youtube-meta.mjs`) and Zernio's limits (15 min on an unverified channel, 3 min for a Short, a platform without a caption, Instagram's 300 MB). It says which platforms each Short skips and why. Posts nothing.
  - `long <$W> --confirm`: uploads the MP4 and the thumbnail, then creates the scheduled YouTube post. `description`, `title`, `tags`, `categoryId`, `madeForKids` and `containsSyntheticMedia` come from `youtube.json`, and `pinnedComment` becomes the first comment (pinning stays in Studio).
- **Schedule the Shorts** (§9b): `plan` again once the Shorts exist (the scheduled long video is kept), then `shorts <$W> --confirm`. Each Short goes out at the long video's time plus `shortsSchedule` (`"+2d,+4d,+6d"`, or `"+2d@19:00"`), on the connected platforms that have its caption. It uses `tiktok.caption` with TikTok's AI label from `tiktok.aiLabel`, `instagram.caption` with `isAiGenerated` from `instagram.aiLabel`, and the cover. A long video you uploaded by hand: `plan <$W> --after <its URL>`.
- **The long video's link in the Shorts**: a Short keeps a placeholder for the long video's URL (`youtube-meta.mjs` reports it, `zernio.mjs` accepts it). The URL is written in as soon as Zernio has it, or `check` adds it to the Shorts' YouTube descriptions later.
- `check <$W>` refreshes each post's status and URLs, and prints the topic sheet values (`status`, `youtube_url`, `related_links`). `cancel <$W> --confirm` deletes posts that haven't gone out yet. Every post id is kept in `publish.json`, so nothing is posted twice.
- **YouTube's AI disclosure is required on AI-made videos**: `containsSyntheticMedia` (YouTube's "altered or synthetic content") is now `true` whenever the video uses AI: an AI voiceover (every video but a presenter's) or generated illustrations. `youtube-meta.mjs` fails `false` on such a video (and defaults a missing field to `true`), so Zernio sends the disclosure with every post and `plan` shows it. Only a presenter's own recording with no generated pictures can leave it `false`. The shorts playbook now matches: YouTube, Instagram and TikTok all disclose an AI voiceover.
- **Subtitles through Zernio** (optional, `uploadSubtitles`, off by default): each video's subtitle file (`out/video.srt`, a Short's `out/short.srt`) goes to YouTube as a caption track in `youtube.json`'s language (`mediaItems[].subtitles`). `plan` checks the file first (≤ 1 MB, timed cues, a language code like `en` or `pt-BR`); `--subtitles` / `--no-subtitles` override the setting for one run.
- Settings: `publish` (`manual` by default, or `zernio`), `shortsSchedule` and `uploadSubtitles` in the settings summary, carried by profiles and "same as last time". With a Zernio key and `publish` still `manual`, the summary mentions the option once.
- Keys: `ZERNIO_API_KEY`, plus `ZERNIO_PROFILE_ID` or the config's `integrations.zernio.profileId` when the account has several profiles. Both are in `references/env.example` and `env.mjs`. `providers.mjs --check` tests the Zernio key for free. Setup, field mapping, limits and what stays manual: `references/zernio.md`.
- README: Zernio in What it does, the flow diagram, Requirements › Optional and the "never uploads" line; the roadmap marks it shipped.

## 0.10.0 (2026-12-05)

Make a video from something you already have.

- **A video from a post, page, doc, PDF or transcript** (SKILL.md §2c): "turn this post into a video", with a URL or a file. **`scripts/source.mjs`**:
  - `fetch <url | file> <$W>` reads it into `$W/source/`: `source.md` (clean markdown: headings, paragraphs, lists, tables, quotes, code, images; menus, footers, scripts and sidebars dropped), `meta.json` (title, author, date, language, canonical URL) and `map.json`. A URL is read as HTML, or as a PDF when it is one; `--browser` renders a page built by JavaScript in Chromium, and is tried by itself when the plain page has almost no text. Files: `.md`, `.txt`, `.html`, `.srt` and `.vtt` (subtitles become paragraphs that start with their `[mm:ss]`, rolling auto-captions de-duplicated), `.pdf` (with `pdftotext`) and `.docx` (with `pandoc`). Without those tools it exits 3 and Claude saves the text itself.
  - `map <$W>` rebuilds the map after you clean `source.md`: the sections (idea candidates marked, the intro, conclusion and FAQ left out), the figures ranked so percentages, money and multipliers come before dates and bylines, the images, tables, code and quotes, and a recommended length, number of ideas and research, with notes (a short source needs research, a long one holds more than one video, a transcript has no headings).
- **The settings summary uses the source**: `setup.mjs propose` takes its title as the topic and its length, which beats the config's default, a profile or the last video (only the request or the video's own settings beat it), and turns research off for a source long enough to be the fact base. It asks whose the source is, `sourceOwner`: `own` (its pictures can be reused, the description links back) or `third-party` (retold and credited, no pictures reused); `write` refuses to go on without it, except in autopilot, which assumes `third-party`. Profiles and "same as last time" never carry a source.
- The brief says what the source is and which of its sections became which idea; the description links to your own source in its first lines, or credits someone else's first in **Sources**.
- README: starting from a source in Quickstart, What you get, The whole flow and What it does; `pdftotext` and `pandoc` as optional requirements; the roadmap marks it shipped.

## 0.9.0 (2026-12-05)

Approve the outline before the script is written, more thumbnail options, and a generated third thumbnail whenever an OpenAI key is there.

- **Outline checkpoint** (SKILL.md §3b): the brief now opens with an `## Outline` block (the promise, the hook, the ideas in order with each one's proof and catch, where the mid hook goes, the summary form). In `checkpoints` and `hands-on` the skill shows it and asks before writing the script: write it, change the ideas or their order, change the proof, or change the promise. Reordering ideas or swapping a mock for a real screen costs nothing here, and a rewrite of the script, slides and voice after the 30-second preview. In `autopilot` the outline is shown in the message, not asked.
- **`scripts/outline.mjs`**: `show <$W>` prints the outline and what's missing from it (an idea with no proof or catch, a mid hook that isn't between ideas); `approve <$W> [--how asked|autopilot]` writes the date on its **Approved:** line, and refuses an outline with gaps. Keeps the brief's line endings.
- `script-stats.mjs` holds the script to the outline: it fails while the outline is still pending (not in autopilot), and warns when the script has a different number of ideas or puts the mid hook somewhere else than the approved outline. A brief with no outline (videos made before 0.9.0) only warns.
- **A gallery round before the A/B test.** `render-thumbnails.mjs <gallery.json> --gallery` draws the same claim in 6–8 layouts and writes `gallery/gallery.png` (each at a feed size and at 168 px, labelled); you pick 2–3 and they become A, B (and C). The thumbnail playbook's **Gallery round** has a table of which layouts fit which kind of claim. Works for Shorts covers too (`cover/gallery.json`).
- **Ten new layouts, drawn by the template, free**: `number` (one huge figure), `split` (before / after halves with ✕ and ✓), `proof` (the real chat with the proving phrase circled in red), `redacted` (a confidential paper with black bars and a stamp), `news` (a breaking-news bar and a ticker), `minimal` (a quiet line and one object), `cinematic` (letterbox bars and a glowing subject), `meme` (two panels: the old way struck out, the new way), `tier` (a ranked board) and `notebook` (lined paper with handwritten steps). Each has its own fields, word limits and checks, and a Shorts cover version (thumbnail playbook › More layouts). Two new doodles, `lock` and `plug`.
- **Generated variant C**: setup turns on `generatedThumbs` whenever it finds an OpenAI key, and the skill then always adds a third, `generated` thumbnail (and a third Shorts cover, drawn tall at 864×1536) for Test & compare. `--set generatedThumbs=false` turns it off for one video.
- **Reaction look** (`"look": "reaction"`): the loud reaction-channel style for a generated thumbnail, slanted caps with a red brush-stroke punchline. With no key, leave `image` out and the template draws the background itself (glow, rays, the mascot reacting, sticker objects and a red arrow).
- The direct-claim check reads a `number` layout's figure and a `meme`'s two panels.
- README: the outline in the flow diagram, the checkpoints and What it does; the roadmap marks it shipped.

## 0.8.2 (2026-12-05)

Two fixes.

- **Profiles and "same as last time" no longer carry the topic.** `setup.mjs save` stored the video's `topic` in the profile, and `--last` copied the previous video's topic into the new one, so the next video could start with the old topic filled in. The topic now stays with its video; a profile that already has one ignores it.
- **The trend scan keeps your topic sheet's line endings.** `trends.mjs ideas` appended rows with LF endings to a sheet saved with CRLF (Excel, Google Sheets), leaving the file with mixed line endings. New rows now use the sheet's own.

## 0.8.1 (2026-12-04)

How a video opens and closes is now a channel setting.

- **`script` in the config** (`faceless-youtube.config.json`, overridable per video in `style.json`): `hooks` lists the hook openings the script may use, and `summary` sets how the summary ends. The defaults keep today's behaviour (`["result", "failure", "claim"]`, `checklist`). Two openings from the first trend scans can be turned on: `expert` (what a named expert or lab does differently, with the source on screen) and `old-way` (the viewer's habit named as the old way, only when the video proves the new one). The summary can be `questions` (2–3 questions the viewer asks about their own task) or `auto` (picked per video). Script playbook › Hook openings and summary form.
- `script-stats.mjs` warns on an unknown opening or summary form, and when `summary` is `questions` but the summary asks fewer than 2.
- Trend scans: a proposal about a hook opening or summary form goes to the config's `script`, which survives skill updates, instead of an edit to your copy of the playbooks.
- README: **The whole flow**, a diagram from finding the topic (trend scan, your own sources, the topic sheet) through the long video to the Shorts and their Instagram Reels and TikTok captions, marking where it stops for you.

## 0.8.0 (2026-12-04)

Find out what is working in your niche before you pick the next video.

- **Trend scan** (SKILL.md §10, on demand): a watchlist in your channel kit (`channel/trends.json`, template `references/trends.example.json`: keywords, competitor channels, language and region, window, formats, `minViews`, `exclude`, a credit cap, and `byLanguage` for a second-language channel) drives a scan of Shorts and long videos. `scripts/trends.mjs`:
  - `fetch` uses the YouTube Data API v3 with `YOUTUBE_API_KEY` (free quota; `--dry-run` prints the requests and the quota without the key): search per keyword and duration, video stats, subscribers, and each watched channel's latest 50 uploads for its median.
  - `import` takes the JSON a connected YouTube tool returned (video rows, a channel's own uploads with `--listing`, channel records), so the scan also works without a key.
  - `score` ranks per format by **outlier ×** (views against the channel's own median for that format, else against its subscribers) and by views a day, into `sheet.md` and `candidates.json`, and lists the channels still to size.
  - `diff` compares with the previous scan: new in the top lists, accelerating (views a day since the last scan at least 1.5× the earlier average), dropped out.
  - `ideas` appends the ideas you pick (`ideas.json`) to the topic sheet as `idea` rows with the next free ids and the viral videos behind them in `notes`, skipping near-duplicates of existing rows; `latest` prints the newest scan's report.
- **`references/trends-playbook.md`**: what counts as viral, how to read a viral video (hook, title pattern, structure, thumbnail angle, presentation), the rule that a pattern needs 3+ videos from 2+ channels before it becomes a playbook proposal, "patterns, never content", where each kind of proposal goes, and the `report.md` layout. Proposed playbook changes show before and after with their evidence, and are applied only when you pick them.
- The brainstorm (§2) can start from the latest scan's idea candidates.
- `scripts/csv.mjs`: one RFC 4180 reader and writer for the topic sheet, shared by `topics.mjs` and `trends.mjs`.
- `YOUTUBE_API_KEY` joins `references/env.example` and `env.mjs`.
- README: the trend scan in Quickstart, What you get and What it does; `YOUTUBE_API_KEY` and connectors under optional requirements; `trends.json` in the channel kit and the clone setup. Requirements now say when the skill talks to YouTube (only the optional trend scan, reading public data).

## 0.7.0 (2026-12-04)

Fewer questions before a video, and a preview before the long render.

- **One settings summary instead of 12 questions.** `scripts/setup.mjs propose` fills every setting (topic, viewer level, length, language, research, free or paid, mode, look, pace, voice, animations, day or dark pictures) from your request, your config, a saved profile or your last video, recommends what's still open (the length from the level, the pace from the look, the voice from the language), and says where each value came from, with notes (a voice that doesn't speak the language is switched; a missing key) and an estimate of the voice, pictures and render time. You answer "make it", "change a few things" (only those questions are asked) or "ask me everything". `setup.mjs write` saves the answers to the video's `style.json`, recording how they were decided. The config's `video` defaults are now really used, instead of being asked again.
- **Only what shapes the script is settled before it.** The voice, the animations and day or dark pictures are proposed up front but confirmed at the 30-second preview, where you hear and see them; the voice samples read your video's own hook.
- **Profiles and "same as last time".** `setup.mjs save <name> <video folder>` stores a video's settings in the config's new `profiles`; `--profile <name>` starts a video from it, and a profile named `default` applies by itself. `--last` (or `setup.mjs last`) starts from your most recent video.
- **Autonomy.** Asked with the summary: `checkpoints` (stops at the research findings, the 30-second preview and the thumbnails), `autopilot` (stops only before extra spend and at the end) or `hands-on` (every question, as before). Saved as `autonomy`.
- **The 30-second preview.** `render-video.mjs $W --first [seconds]` voices and films only the slides that start in the opening (30 s by default, cut at a slide boundary) to `out/first-30s.mp4` (+ `.srt` and timeline), exactly as the full render will look and sound. Change the voice, look, pace, animations or words and re-render it in seconds; the full render reuses its voice takes and clips, so a paid voice is never bought twice.
- **Roadmap** in the README: the ideas we're considering next, with their status.

## 0.6.6 (2026-12-03)

- **Clouds no longer blink.** Scene clouds (`city`, `hills`, `dawn`, `sea`) kept their position in an SVG `transform` attribute on the same group the idle drift animates with a CSS `transform`, which replaces the attribute. Once the loop started they jumped off-frame, so they only showed for a moment during the slide's intro. The position now sits on an inner group.

## 0.6.5 (2026-12-03)

Thumbnails that make the claim literal, and a joke sentence over a generated picture.

- **A `joke` angle** in `references/thumbnail-playbook.md`: a known saying twisted into the video's claim, set-up + punchline ("The best place to hide a dead body (and never get cited by AI) is the second page of Google"), with the joke drawn literally and the real proof small on a screen.
- **Make the claim literal**: a new playbook section breaks down why that kind of thumbnail works (the claim as one picture, a face that reacts and points at the proof, the argument in miniature on a screen, the eye path, a warm subject on a cool background, one highlight and one underline) and how every layout can borrow it.
- **The `generated` layout**: the OpenAI Image API makes the picture (presenter, metaphor, proof, with one side left empty) and the renderer draws the headline on it in big outlined caps, so the words stay spelled right and change without a new picture. `node scripts/gen-images.mjs $W --thumbs [--dry-run]` makes it (high quality, `thumbs/gen/<hash>.png`, never paid twice for the same prompt); `image.photo` sends the presenter's photo as the likeness reference; `image.src` uses a picture you made elsewhere. `textSide` (`right`, `left`, `top`) sets where the headline goes. Up to 15 words (22 hard max), each line balanced, the punchline highlighted a size bigger on a yellow brush stroke.
- **A character instead of your face**: `"image": { "character": "mascot" }` on a `generated` variant puts your channel's mascot in the picture, reacting and pointing at the proof like the presenter would. Add your mascot's artwork as `channel/mascot.png` and it's sent as the reference picture, so it looks like yours (without it, `look.mascot`'s description is used); `"character": "hero.png"` does the same for any drawn character. With no presenter photo the whole picture is drawn as a cartoon in the character's style, so it doesn't look pasted onto a photo; with a photo too, both share the scene. The playbook adds a face-versus-mascot test for the joke.
- **`underline`** on any layout: one twist word underlined in the accent colour, besides the highlight.
- **Logos of the product a video is about**: `[google]` in a headline draws `thumbs/logos/google.svg` (or `.png`) inline at cap height. You supply the file; the skill ships no third-party logos, and the playbook allows them only when the video is about that product, small and never implying a partnership. A token with no file fails the render.
- **`claims.mjs`** judges a joke sentence by its punchline (the highlight and the last line), so a set-up like "The best place to…" isn't flagged as a topic label.

## 0.6.4 (2026-12-03)

A first pinned comment you pick, as the video's call to action.

- **Three pinned comments to choose from**: packaging drafts one comment per type (`question`: something viewers answer from their own experience; `resource`: a link to the prompt, template, repo or guide the video promised; `next`: the video that continues this one; `vote`: "Reply A or B") and asks you to pick one of the best three. The pick goes into `youtube.md` (with the other two as alternatives) and into `youtube.json` as `pinnedComment` and `pinnedCommentType`. The delivery steps say to post it from the channel's account and pin it once the video is public.
- **Links to offer** in `channel/channel.md` (template: `references/channel.example.md`): the newsletter, free resources, repos or product a `resource` comment can link to, with when each one fits. First-run setup fills it from what you name. A `resource` option is only offered with a real link from the video, its research sources or this list, never an invented one.
- **Rules** in `references/script-playbook.md` › Pinned comment: one ask, line 1 carries it, specific to this video, at most one link, ≤ 300 characters, no subscribe ask. Shorts get a `question` or a `vote`, since links in Shorts comments aren't clickable.
- **`youtube-meta.mjs` checks it**: an unknown `pinnedCommentType` or a placeholder link (`<url>`, `example.com`, `youtu.be/…`) fails; it warns on more than one link, a `resource` or `next` comment with no link, a link in a Short's comment, a generic opener ("Thoughts?", "What do you think?"), a subscribe ask, a thank-you opener and more than 300 characters. Its summary prints the comment's type, length and links. A `youtube.json` with an untyped `pinnedComment` still passes.

## 0.6.3 (2026-11-26)

The AI label on Reels and TikTok, apart from YouTube's.

- **`instagram.aiLabel` and `tiktok.aiLabel`** in a Short's `youtube.json` say whether to turn on Instagram's "AI info" and TikTok's "AI-generated content" label. They're `true` for an AI voiceover (every Short the skill renders): Meta requires its label on realistic-sounding AI audio, and TikTok asks for it. YouTube's `containsSyntheticMedia` stays its own answer, so an AI voice reading slides still doesn't need YouTube's disclosure.
- **`youtube-meta.mjs`** warns when a Short with an AI voice has no `aiLabel`, fails `instagram.aiLabel: false` on one, and reminds you which labels to turn on. The upload reminder no longer depends on `containsSyntheticMedia`.

## 0.6.2 (2026-11-26)

Captions for Instagram Reels and TikTok.

- **Every Short gets a Reels caption and a TikTok caption** next to its YouTube metadata: `instagram.caption` and `tiktok.caption` in `youtube.json`, and an Instagram Reels and a TikTok section in `youtube.md`, ready to paste with the same MP4 and cover. Each opens on the Short's hook, puts the search phrase in plain words, names your YouTube channel for the full video (no link, no `#Shorts`) and ends on 3–5 topic hashtags. Reels asks for a save or a send, and TikTok asks a question for the comments. The rules are in `references/shorts-playbook.md` › Instagram Reels and TikTok.
- **`youtube-meta.mjs` checks them**: over 2,200 characters or more than 5 hashtags on Reels fails, and so does over 4,000 characters on TikTok. It warns on a missing caption, fewer than 3 hashtags, a first line past ~125 characters (cut off before "more"), a link, `#Shorts` and `#fyp`-style hashtags, and reminds you to turn on each app's AI label when `containsSyntheticMedia` is true.
- Older Shorts still pass: a missing caption is only a warning.

## 0.6.1 (2026-11-25)

Day or dark pictures.

- **Setup asks "Day or dark pictures?"** next to free or paid and the mode. It is saved as `"imageMode"` in `style.json`, and the config's `look.imageMode` sets the default. **Day** (recommended) adds a lighting line to every generated picture: bright, high-key light, daylight or well-lit rooms, light backgrounds, and night only when the scene asks for it. Vector `scene` slides favour the day backgrounds. **Dark** is the look as it was before this option.
- **Day variants of the looks**: a preset can set `imageStyleDay`, which replaces its `imageStyle` in day mode. `illustrated-explainer` gets pale sky blues instead of indigo night, and `sketch-explainer` loses its dark vignette. `presets.mjs` shows which looks have a day variant.
- The example prompts in the playbooks are now daytime scenes (they used to be 2 a.m. and dusk scenes, which pulled every video dark), and the prompt advice says the light follows `imageMode`.
- Nothing is generated again: a workspace with no `imageMode` is `dark`, and its prompts are byte-for-byte the same as before.

## 0.6.0 (2026-11-24)

Product screens, animated like a demo.

- **`screen` slides**: real screenshots in a browser, window or phone frame drawn in your look, with a `move` per spoken line: the camera zooms into a target (`zoom`), a spotlight dims the rest (`spot`), a cursor travels there on an arc and clicks (`cursor`, `click`), and the real next state fades in (`then`). Consecutive cues on the same screen continue where the last one left off. Treatments (`tint`, `duotone`, `sketch`, or `"screenTreat"` in `style.json`) fit a screenshot to looks where a raw one clashes; the paint look draws the frame in wobbly ink. Each frame carries a source credit ("Screenshot · docs.example.com, Nov 2026"). In a Short, the frame becomes a portrait crop around `focus`. Screens count as an idea's proof.
- **`scripts/capture-screens.mjs`**: captures the screens from `$W/screens/shots.json` with Playwright: public pages, apps behind a login (sign in once with `--login <name> <url>`; the session is kept in `<workspace>/.auth/`), images by URL (`fetch`) or your own files (`src`). Each shot can have states (before → after `do` steps: click, fill, press, scroll, wait…), and records every target's box, so the moves land exactly on the button. Before every picture it applies the config's new `screens.redact` rules and the shot's `redact`, and blurs emails and phone numbers. A selector that misses lists what the page offers instead.
- **`mock` slides**: a UI recreated in your look's colours and fonts from real labels (sidebar, breadcrumb, tabs, cards, rows, toggles, fields, tables, stats, buttons, a dialog, a toast), with the same moves and states. Always labelled "Recreated from <app> · illustrative UI" on screen; never counted as proof (`script-stats.mjs` warns when it's an idea's only one).
- `launchBrowser()` accepts launch options (used for the visible login window).

## 0.5.0 (2026-11-22)

ElevenLabs voices as a first-class option, and thumbnails that state a direct claim.

- **ElevenLabs voices**: when `ELEVENLABS_API_KEY` is set (and `providers.mjs --check` passes), the first setup question offers `ElevenLabs voice + illustrations` and `ElevenLabs voice only` next to the OpenAI and free options. `voice-samples.mjs --provider elevenlabs` picks 3 narrators from your own ElevenLabs library (narration or storytelling voices that speak the video's language first, a female and a male) and samples them; `--list` prints the whole library for any other voice or a clone. The default model is now `eleven_v4` (config `models.elevenlabs`, or `voiceModel` in `style.json`), which acts each `> TONE` line with an audio tag (`[suspenseful]`, `[surprised]`…); tags are only sent to v3 and later, so `eleven_multilingual_v2` still works without them.
- **Direct-claim thumbnails**: every thumbnail and Short cover headline now states the video's claim, flat and specific ("IT CAN'T COUNT", "LONG PROMPTS FAIL"), instead of a topic label ("HOW LLMS WORK"), a hype teaser ("THIS CHANGES EVERYTHING") or a question (only a `curiosity` variant may ask). Each variant carries a `claim` field: the full sentence the headline asserts and where the video proves it. New `scripts/claims.mjs`; `render-thumbnails.mjs` warns on a missing claim, a question outside `curiosity`, a topic label, a hype word or a bare noun. New `references/thumbnail-playbook.md` › Say the claim; the angle formulas and examples are rewritten as claims.

## 0.4.0 (2026-11-21)

Covers for Shorts, and a developer audience.

- **A cover for every Short**: a click-driving 1080×1920 cover image, designed like the long video's thumbnails (a messaging angle, ≤ 4 words, one highlight, the mascot or a scene), for the Shorts shelf, a channel's Shorts tab and TikTok / Instagram grids. You see two covers on different angles, approve or give feedback (same review loop as the thumbnails), and pick the one that ships: `render-thumbnails.mjs` renders `cover-A.png` / `cover-B.png` when the spec (or the Short's `style.json`) has `"format": "short"`, and `--pick A` copies the winner to `cover.png`. The compare sheet shows each cover on the Shorts shelf, in a profile grid's 3:4 crop and small; text outside the cover's safe zone fails the render. Layouts: `bold`, `question`, `title`, `mood`, `card`.
- `youtube-meta.mjs` checks a Short's `cover` (exists, ≤ 2 MB, 9:16).
- **Developer audience**: the first question now offers `Developer (solo / indie)` next to the viewer levels. It saves `"audience": "developer"` with a level (4 by default) and changes the hooks, comparisons (from programming, not everyday life), proof (real code, terminal output, configs and costs on screen) and packaging, not the depth. `script-stats.mjs` stops counting software words (API, JSON, endpoint, SDK, …) as jargon for that audience, and warns when a developer video shows no code. See `references/script-playbook.md` › Audience: developer.

## 0.3.0 (2026-11-20)

Story teller mode.

- **Story teller mode** (`"mode": "storyteller"` in `style.json`, asked next to free or OpenAI): a generated illustration for every sentence. Each sentence gets its own spoken line and its own `illustration` cue; `script-stats.mjs` and the renderer check one sentence per picture and at most ~12 s per picture. The sentence sets the cut at any pace: pictures dissolve into each other, still pictures push in, and with animations on each picture takes the next camera move in turn (push, pan, drift, pull, rise). New `references/video-playbook.md` › Story teller mode and `script-playbook.md` › Writing for Story teller.
- **Recurring characters**: describe a person, place or object once in `style.json` `"characters"` and name it as `{Maya}` in any prompt; every picture that names it gets the same description, so it looks the same from picture to picture. An undescribed `{Name}` is caught before anything is billed.
- `gen-images.mjs` generates 4 pictures at a time (`--jobs`), defaults to `medium` quality in Story teller mode (`"imageQuality"` or `--quality` to change it), lists long batches compactly in `--dry-run` (`--full` for every prompt), stops early when the key, credit or network fails for every picture, and no longer prints the request (with the API key) when a request fails.

## 0.2.1 (2026-11-20)

- **Thumbnail review loop**: you see thumbnails A and B before delivery, approve each one or give feedback on it (words, picture or layout, angle, or free text), and the skill re-renders until both are approved. An approved variant stays as it is, so the A/B test stays fair. After 3 rounds on one variant it offers 3 fresh alternatives. Every round is kept in `thumbs/rounds/r<n>/` and the feedback is logged in `thumbs/feedback.md`, which the next video's thumbnails read. Also works on an existing video's thumbnails ("polish the thumbnails").

## 0.2.0 (2026-11-19)

Shorts from your long videos.

- **Shorts from a long video**: once a video is approved, the skill proposes 5 standalone moments, you pick 3, and each becomes a 30–55 s vertical Short (1080×1920) with its own `[HOOK] [PAYOFF] [LOOP]` script, rendered by the same pipeline in the same look and voice (`"format": "short"` in its `style.json`, or `render-video.mjs --vertical`). Text stays in the Shorts safe zone, pictures keep their 16:9 drawing in a band under the text (`focus`, `fit`), captions are burned in 2–4 words at a time (`"captions": false` turns them off), and `script-stats.mjs` and `youtube-meta.mjs` check a Short's own rules (length, a quick first line, no chapters, the long video linked). New `references/shorts-playbook.md`.
- `out/timeline.json` with every render: each slide's section, start, length and voice takes, to find a moment or cut a clip by time.

## 0.1.0 (2026-11-18)

First public release.

- Topic to finished video, 8–20 minutes long (asked per video): a typed topic, a row from your topic sheet, or a brainstorm from a CSV; script in a fixed structure with subscribe asks, slides with a local AI voiceover (Kokoro), subtitles, real chapter times, titles and description, two A/B thumbnails.
- Beats: a longer pause (≈ 0.6 s) after the hook's promise, lines marked `> BEAT` and every section's conclusion, so viewers take each chunk in; `"beat": 0` turns them off.
- `youtube.json` with every upload field (title, description with chapters, tags, category, language, made-for-kids and altered-content answers, thumbnails, subtitles, pinned comment), checked against YouTube's limits by `youtube-meta.mjs` (local; nothing is uploaded).
- Optional research step before scripting: findings in `research.md` with a numbered, checkable source list the user approves; the script and the description cite it.
- Language asked per video (English or Spanish for now): script, slides, voices, subtitles, titles, description and thumbnails follow it; the renderer stops if the voice speaks another language.
- First-run setup writes `faceless-youtube.config.json` and a **channel kit** in your project: `channel/` with the brief (`channel.md`), your logo and avatar, and `youtube-settings.md` (description, keywords and upload defaults to paste into YouTube Studio). The scripts find `channel/logo.*` and `channel/avatar.*` by themselves; an older `./channel.md` still works.
- Looks: `clean` (your palette, fonts and logo), `paint-explainer` (MS Paint-style hand drawings), `sketch-explainer` (pencil and ink on warm paper) and `editorial` (serif headlines, data first), each with a `preview.png`; new looks from an inspiration folder. `theme.paper` sets an exact slide background.
- Optional paid voices: `"voice": "openai:<voice>"` (OpenAI speech API, with `voiceInstructions`) or `"elevenlabs:<voice id>"`, keys from the environment or the project's `.env`; same cache and pause trimming as Kokoro, which stays the free default.
- Doodles take the look's palette outside the paint look, and no longer draw words (they'd be in one language only).
- Spanish videos get Spanish chrome too: section labels, chapter cards ("Capítulo n"), the "n de N" counter, chapter titles and the Subscribe button.
- Thumbnail layouts in styles common on the home feed (`question`, `title`, `mood`, `card`) over the same scenes as the slides; Anton and Oswald bundled.
- Pace 1–5, optional animations (entrances, count-ups, self-drawing doodles, acting characters), `scene` slides with a mascot, people, robots, 8 backgrounds and props.
- Optional generated illustrations with the OpenAI Image API.
- Illustrated worlds and the `illustrated-explainer` look: layered vector backgrounds (`aurora`, `sea`, `dawn`) with depth, a `camera` that drifts or pushes through scene and illustration slides with parallax (`--camera`, style `camera`, or per cue), `fx` particles (snow, stars, dust, bokeh, sparkle…), `marks` (pins, rings, self-drawing paths, arrows, tags), and layered `illustration`s (`layers`: an opaque backdrop plus transparent cut-outs, generated or local files) with the mascot acting inside them. Theme `outline` and the `soft` texture for flat-vector looks.
- Viewer level, asked first (0–5): how technical the target viewer is. It recommends the length and sets the vocabulary, the everyday comparisons, the depth, the proof and the titles (script playbook › Viewer level); `script-stats.mjs` counts the technical terms the voice says and warns when they don't fit the level, or the length doesn't.
- `flow` diagrams: boxes and arrows laid out from a short list (chains, branches and merges, cycles, a hub with its parts), labelled arrows that draw themselves with a dot running along them, built one box per spoken line with `reveal: "build"`, optionally over an illustrated world.
- Characters: thinking shows as a thought cloud (no more loose white circles), and the mascot's arms are drawn over its body instead of peeking out as white slivers.
- The thumbnail compare sheet always shows the configured channel name; a `"channel"` in the spec is ignored with a warning.
- Working from a clone: `.gitignore` keeps your own files out of git (`faceless-youtube.config.json`, the `channel/` kit, `youtube-topics.csv`, `videos/`, `.env*`, `*.local.*` and your own looks named `styles/my-<name>/`), and the README shows how to copy the samples, so `git pull` updates the skill without touching your channel.
- `references/video-ideas.example.csv`: 12 example video ideas outlined in the script structure (hook, intro, ideas with claim · proof · catch, mid hook, summary, outro), with titles and two thumbnail angles each, across viewer levels 0–4, 8–18 minutes and two non-AI channels.
- Thumbnail messaging angles: each variant takes one angle (`explain`, `desire`, `fear`, `curiosity`, `proof`, `contrarian`, `identity`, `news`) that sets both its words and its picture, and A and B test two different angles by default (thumbnail playbook › Pick the angles first). New optional `angle` field in the thumbnail spec, a note the renderer ignores.
- Optional Zentesimal integration: topics from real customer questions.
- Emotion in the voice: `> TONE <name>` before a spoken line (`intrigue`, `suspense`, `surprise`, `excited`, `serious`, `warm`, `playful`) gives it its own delivery: a held pause before it, its own speed and pause cap, and for paid voices the acting itself (OpenAI per-line instructions on top of a default engaging-narrator one; ElevenLabs expressive settings and `eleven_v3` audio tags). `"expressive"` in `style.json` (or `--expressive`) scales it, 0 = off. The script playbook's new "Emotion and delivery" section gives the arc per section and the writing moves; `script-stats.mjs` counts the tones in its estimate and warns about a hook, idea or mid hook with no emotional turn, suspense that never pays off, a flat read or over-acting.
- The setup questions are a gate: `script-stats.mjs` fails a script whose `style.json` lacks the level, language, length, look, pace or voice (`"format": "presenter"` needs only the first three).
- Free or OpenAI, asked per video before the voice: the free local voice and vector scenes, or an OpenAI voice that acts the tones plus generated illustrations (or either one alone). `scripts/providers.mjs` reports whether the keys are there (never their values); `voice-samples.mjs --provider openai` plays the OpenAI candidates (`coral`, `sage`, `onyx`) in the video's language. `illustrations` joins the setup gate.
- Keys and `.env`: every script reads its variables through `scripts/env.mjs` in one fixed order (the environment, then the project's `.env`), with full `.env` syntax (`export`, quotes, comments); `references/env.example` lists every variable. First-run setup adds `.env` to `.gitignore`.
- `providers.mjs --check` tests that the OpenAI / ElevenLabs keys work and can use the configured models (free), `--live` adds one tiny paid request to confirm credit, and the voice and image scripts explain a failed request the same way (rejected key, model not allowed, organisation to verify, no credit, blocked host). New config field `models.speech` (default `gpt-4o-mini-tts`).
- `script-stats.mjs` runs the renderer's slide checks before any render: every `> SLIDE` is valid JSON on one line, no spoken line is the broken tail of a cue, each section opens with a slide, `reveal` lists have one line per item, and no slide stays up longer than the pace allows (same estimate and thresholds as `render-video.mjs`).
- `flow` diagrams with 6–7 boxes in a row stay readable: the arrow gap shrinks with the number of boxes, narrow boxes get compact padding and smaller text, every box in a diagram uses the same text size, and a word that still doesn't fit is reported instead of spilling over.
- Layered illustrations: a cut-out layer takes `x`, `y` and `scale` to place it in the frame (the image model always returns cut-outs centred), so rings and the cast can line up with it.
- First-run setup asks free or OpenAI once (saved as the default `video.voice` / `video.illustrations`), so the first video doesn't ask again, and asks for a profile picture or logo. With no topic sheet yet, topics are proposed from the channel's pillars instead of the shipped examples; "Brainstorm from a CSV" without a file offers pasted notes, keyword research or pillar ideas. The pace question recommends the chosen look's own pace.
- Estimates follow the chosen voice: `scripts/voices.mjs` holds each voice's real rate (Kokoro ≈ 185 words a minute at 0.92, OpenAI ≈ 170 at its new default speed 1.1), and `script-stats.mjs` and `render-video.mjs --slides` use it instead of assuming 185 (an OpenAI voice read 23 % slower, so scripts timed for Kokoro ran long and slides failed the pace check only after the voice was bought). The render prints the voice's real rate and warns when it drifts from the table.
- The full render stops right after the voice when a slide is far too long for the pace, instead of after filming every clip (minutes later); estimates count the slower delivery of suspense and serious lines.
- The voice cache is content-addressed (`video/voice/raw/<hash>.wav`): adding, moving or removing slides never re-speaks an unchanged line, and cloud takes are bought at their natural pace and sped up afterwards, so changing the speed doesn't buy them again. Progress is saved every 10 lines, so an interrupted run keeps what it bought.
- The look question is built from the `styles/` folder (`scripts/presets.mjs`: name, summary, branding, pace, previews), offering the best-fitting presets within the question's four options; any other preset can be named.
