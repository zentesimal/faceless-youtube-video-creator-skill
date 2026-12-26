# openvideocreator-mcp

The engine behind the [Faceless YouTube Video Creator](../README.md)'s MCP server and web UI, both still to come. It runs the skill's scripts as jobs: it starts a script with `--jsonl` in your project folder, follows its progress, cancels it together with every process it started, and runs one render per video at a time.

MIT. Node 20+ on macOS or Linux (on Windows, use WSL). No dependencies; it uses `ps` to find what a cancelled job left running. It carries the skill's version. The package is not on npm yet: from a clone, import `<repo>/mcp/lib/engine.mjs`.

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

| Call                                                                   | What it does                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createEngine({ skillDir, graceMs = 5000, env, stderrBytes = 65536 })` | `skillDir` defaults to the skill next to the engine (`../skill`, then `../../skills/faceless-youtube-video-creator`); `graceMs` is how long a cancelled script gets before it is killed; `env` is the scripts' environment (default: this process's)       |
| `engine.scripts`                                                       | `render-video`, `script-stats`, `render-thumbnails`, `youtube-meta`, `gen-images`                                                                                                                                                                          |
| `engine.start({ project, script, args })`                              | starts the script in `project` and returns a job. `args[0]` is the video folder (or the file) it works on, relative to the project. Throws an `EngineError` whose `code` is `unknown-script`, `no-project`, `bad-args` or `busy` (that video is rendering) |
| `engine.get(id)`, `engine.list()`                                      | the jobs started so far                                                                                                                                                                                                                                    |
| `engine.keyStatus(project)`                                            | `{NAME: {set, source}}` for every key and setting the skill reads; `source` is `environment`, the path of the project's `.env`, or `null`. Never a value                                                                                                   |
| `engine.close()`                                                       | cancels every running job                                                                                                                                                                                                                                  |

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

## Tests

`npm test` in this folder. See [CONTRIBUTING.md](../CONTRIBUTING.md#tests).
