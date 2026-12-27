# openvideocreator-mcp

The engine behind the [Faceless YouTube Video Creator](../README.md)'s MCP server and web UI, both still to come. It runs the skill's scripts as jobs: it starts a script with `--jsonl` in your project folder, follows its progress, cancels it together with every process it started, and runs one render per video at a time. It also runs the short commands for their JSON, and has one function per step a video needs ([operations](#operations)) and a reader for the writing playbooks.

MIT. Node 20+ on macOS or Linux (on Windows, use WSL). No dependencies; it uses `ps` to find what a cancelled job left running. It carries the skill's version. The package is not on npm yet: from a clone, import `<repo>/mcp/lib/engine.mjs` (and `lib/ops/index.mjs`, `lib/playbooks.mjs`).

```js
import { createEngine } from 'openvideocreator-mcp/engine'

const engine = createEngine()
const job = engine.start({
  project: '/path/to/project',
  script: 'render-video',
  args: ['videos/my-video']
})
for await (const e of job.events()) if (e.type === 'progress') console.log(e.stage, e.done, e.total)
const { ok, status, problems, files } = await job.result
```

## Engine

| Call                                                                   | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createEngine({ skillDir, graceMs = 5000, env, stderrBytes = 65536 })` | `skillDir` defaults to the skill next to the engine (`../skill`, then `../../skills/faceless-youtube-video-creator`); `graceMs` is how long a cancelled script gets before it is killed; `env` is the scripts' environment (default: this process's)                                                                                                                                                                                                                                              |
| `engine.scripts`                                                       | `render-video`, `script-stats`, `render-thumbnails`, `youtube-meta`, `gen-images`, `setup-check`                                                                                                                                                                                                                                                                                                                                                                                                  |
| `engine.start({ project, script, args })`                              | starts the script in `project` and returns a job. `args[0]` is the video folder (or the file) it works on, relative to the project; for `setup-check` it is `.`, the project itself. Throws an `EngineError` whose `code` is `unknown-script`, `no-project`, `bad-args` or `busy` (that video is rendering)                                                                                                                                                                                       |
| `engine.run({ project, script, args, timeoutMs = 120000 })`            | runs a short command (`engine.commands`: `setup`, `outline`, `hook`, `presets`, `voice-samples`, `source`, `title-model`, `competition`, `topics`, `zernio`, `setup-check`, `providers`, `slide-spec`) in `project` and resolves to `{ ok, code, signal, data, text, stderr }`: `data` is the JSON it printed (or `null`), `text` its standard output. Pass `--json` in `args` for the scripts that need it. Rejects with `unknown-script`, `no-project`, `bad-args`, `start-failed` or `timeout` |
| `engine.get(id)`, `engine.list()`                                      | the jobs started so far                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `engine.keyStatus(project)`                                            | `{NAME: {set, source}}` for every key and setting the skill reads; `source` is `environment`, the path of the project's `.env`, or `null`. Never a value                                                                                                                                                                                                                                                                                                                                          |
| `engine.mask(project, text)`                                           | `text` with every key the engine can see (environment, the project's `.env`) replaced by `***`; `run` already does this                                                                                                                                                                                                                                                                                                                                                                           |
| `engine.close()`                                                       | cancels every running job                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

## Job

| Field or call                     | What it is                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `job.id`, `job.pid`, `job.status` | `status` is `running`, then `done` (exit 0), `failed` or `cancelled`                                                                              |
| `job.on('event', fn)`             | each line as it comes ([format](../skills/faceless-youtube-video-creator/references/json-lines.md)); `job.on('end', fn)` gets the result          |
| `job.events()`                    | every event from the start, then each new one, ending with the job                                                                                |
| `job.snapshot()`                  | the job now: `status`, `stage`, `done`, `total`, `problems`, `warnings`, `files`                                                                  |
| `job.cancel()`                    | stops the script and what it started; returns `job.result`                                                                                        |
| `job.result`                      | a promise of `{ ok, status, code, signal, stage, problems, warnings, files, stderr }`; `stderr` is the last 64 KB of the script's text, for a log |

- Cancelling sends SIGTERM to the script's process group, waits up to `graceMs`, then kills whatever the script started that is still running, Chromium included. Problems the script reports after the cancel are dropped and one `cancelled: …` problem is added.
- A script that exits with an error without saying why gets the problem `stopped without saying why (exit N)`.
- Files are only ever kept whole, so starting a cancelled job again picks up from what was finished.
- When the program that holds the engine exits, its running jobs get SIGTERM.

## Operations

```js
import { createEngine } from 'openvideocreator-mcp/engine'
import { createOps } from 'openvideocreator-mcp/ops'

const ops = createOps({ engine: createEngine(), project: '/path/to/project' })
const outline = await ops.outline({ video: 'videos/my-video' })
const job = ops.startRender({ video: 'videos/my-video', first: true })
```

Every `video` is relative to the project; a path that leaves it (`..`, an absolute path, a symlink out, a name starting with `-`) is refused with `bad-path` before anything runs. No result carries a key.

| Call                                                                                              | What it does                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `keyStatus()`                                                                                     | set or not, and where, for each key                                                                                                                              |
| `setupCheck()`, `install('browser' \| 'voice')`                                                   | the setup check's report; the install as a job                                                                                                                   |
| `proposeSettings({ video, profile, last, set })`, `saveSettings({ …, how })`                      | `setup.mjs propose` and `write`; `set` is `{ key: value }`                                                                                                       |
| `profiles()`, `saveProfile({ name, video })`                                                      | the saved profiles; save a video's settings as one                                                                                                               |
| `outline({ video })`, `approveOutline({ video, how })`                                            | `outline.mjs show` and `approve`                                                                                                                                 |
| `scriptCheck({ video, minutes })`                                                                 | `script-stats` on the video's `script.md`, waited for                                                                                                            |
| `hook({ video })`                                                                                 | `hook.mjs show`: the first sentences and signals for the hook check                                                                                              |
| `slideSpecs({ video, slide })`                                                                    | `slide-spec.mjs --json`: the page settings and every slide's JSON (or one slide's), problems included, for a page that plays the slides as the render films them |
| `slidePreview({ video })`, `startRender({ video, first })`                                        | `render-video --slides`, the first 30 seconds or the whole video, as jobs                                                                                        |
| `job(id)`, `cancel(id)`                                                                           | a job of this project: its snapshot, or cancel it                                                                                                                |
| `thumbnails({ video, gallery, pick })`                                                            | `render-thumbnails` on `thumbs/spec.json`, as a job                                                                                                              |
| `packagingCheck({ video, short })`                                                                | `youtube-meta`, waited for                                                                                                                                       |
| `publishPlan({ video, at \| queue \| now, tz, shorts, shortsTime, thumb, visibility, playlist })` | `zernio.mjs plan`; returns `{ plan, code }`                                                                                                                      |
| `publish({ video, what: 'long' \| 'shorts', code })`                                              | posts only with the code of the current plan, once (`bad-code`, `used-code`)                                                                                     |

## Playbooks

`readPlaybooks(skillDir)` from `openvideocreator-mcp/playbooks` gives the script step of `SKILL.md`, the script playbook without the titles, and the slide parts of the video playbook, without the lines that only make sense in Claude Code. `splitSections(text)` splits a playbook by its `##` headings.

## Tests

`npm test` in this folder. See [CONTRIBUTING.md](../CONTRIBUTING.md#tests).
