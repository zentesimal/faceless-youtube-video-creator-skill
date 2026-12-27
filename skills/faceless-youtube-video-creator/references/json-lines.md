# Progress as JSON lines (`--jsonl`)

For a program that runs the scripts: an app, a server, a CI job. Six scripts take the option, anywhere among their arguments: `render-video.mjs`, `script-stats.mjs`, `render-thumbnails.mjs`, `youtube-meta.mjs`, `gen-images.mjs` and `setup-check.mjs`.

```bash
node scripts/render-video.mjs videos/my-video --jsonl
```

- **Standard output** has one JSON object per line and nothing else, written as things happen.
- **Standard error** has the text the script prints without the option, for a log. Don't parse it.
- **Exit codes** don't change: 0 is done, 1 is a wrong call or a failed step, 2 is a problem to fix in the video's files. An exit code other than 0 always comes with at least one `problem`.
- The values of the skill's API keys are replaced with `***` in both.

Ignore a `type`, `stage`, `kind` or field you don't know: later versions can add them.

## Lines

| `type`     | When                                                                | Fields                                                                |
| ---------- | ------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `stage`    | a step starts                                                       | `stage`; `total`, the number of `progress` lines it will have at most |
| `progress` | one part of the step is done, including one that failed             | `stage`, `done`, `total`; `slide` and `line`, or `variant`            |
| `problem`  | something to fix; the script goes on to find the others when it can | `message`; `slide`, `line` or `variant` when it has one               |
| `warning`  | something worth a look                                              | the same as `problem`                                                 |
| `file`     | a file is written                                                   | `kind`, `path` (absolute); `slide` and `line`, or `variant`           |

- `line` is a line number in `script.md`.
- `slide` is the slide's id, as in `video/slides/s004.png`. `script-stats.mjs` doesn't number slides, so its problems have only a `line`.
- `variant` is a thumbnail's name in `spec.json`.
- A `progress` line belongs to the `stage` it names. A step with no `total` has no `progress`.

## Stages and files, in order

| Script                  | Stages                                                                                                                                                                                     | Files (`kind`)                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `script-stats.mjs`      | `script`                                                                                                                                                                                   | `teleprompter`, `chapters` (long videos)                                                |
| `gen-images.mjs`        | `pictures` (with `--dry-run`, `total` is how many it would make)                                                                                                                           | `picture`                                                                               |
| `render-video.mjs`      | `script`, `voice-setup` (first run only), `voice`, `slides`, `captions`, `sound`, `clips`, `join`, `mux`                                                                                   | `slide`, `sheet`, `preview`, `chapters` (long videos), `subtitles`, `timeline`, `video` |
| `render-thumbnails.mjs` | `thumbnails`                                                                                                                                                                               | `thumbnail`, `gallery`, `compare`, `cover` (with `--pick`)                              |
| `youtube-meta.mjs`      | `details`                                                                                                                                                                                  | none                                                                                    |
| `setup-check.mjs`       | `check`; with `--install browser`: `playwright` (only when the skill's Playwright isn't installed), `browser`; with `--install voice`: `voice-setup` (only when the voice isn't there yet) | none                                                                                    |

`render-video.mjs` leaves out the stages a video doesn't need: `captions` without burned-in captions, `clips` when no slide moves. With `--slides` it stops after `slides`.

`setup-check.mjs` has one `progress` line per tool in its `check` stage, with `tool` (`node`, `python`, `ffmpeg`, `browser`, `voice`), `ok`, `optional` (`true` for the free voice when the project's voice is a paid one: it then counts as ok even when it isn't installed), `version`, `note`, `install` (the command to run, or `null`) and `installs` (`browser` or `voice` when `--install` can do it), and a `problem` for each tool that is missing. Exit 2 means something is missing.

```json
{
  "type": "progress",
  "stage": "check",
  "done": 5,
  "total": 5,
  "tool": "voice",
  "ok": false,
  "optional": false,
  "version": null,
  "note": "not installed",
  "install": "node \"/…/scripts/setup-check.mjs\" --install voice",
  "installs": "voice"
}
```

Its `join` stage has one `progress` line per part of the video, with `reused`: `true` when the part was kept from an earlier render, `false` when it was encoded again. `mux` then joins the parts and adds the sound.

```json
{"type":"stage","stage":"join","total":14}
{"type":"progress","stage":"join","done":1,"total":14,"reused":true}
```

## Stopping a script

Start the script in a process group of its own (`detached: true` in Node) and send `SIGTERM` or `SIGHUP` to the group (the negative pid), so the ffmpeg or voice process it is waiting on stops too.

- The script writes the problem `cancelled: stopped before the end; run it again to go on, what was finished is kept` and exits with 1. Chromium, which runs in its own group, is closed on the way out.
- Clips, voice takes, pictures and the video are written to a temporary name and renamed once complete, so a stopped run leaves nothing half-written for the next one to reuse. Run the same command again to pick up from what was finished.
- `render-video.mjs` holds `video/.render.lock` while it runs. A second render of the same video exits with 1 and a problem naming the process that holds it. A lock left by a process that is no longer running is taken over.

## Example

```json
{"type":"stage","stage":"slides","total":2}
{"type":"file","kind":"slide","path":"/work/videos/my-video/video/slides/s001.png","slide":"s001","line":2}
{"type":"progress","stage":"slides","done":1,"total":2,"slide":"s001","line":2}
{"type":"problem","message":"image not found: chart.png","slide":"s002","line":5}
```
