# Contributing

Maintained by [Zentesimal](https://zentesimal.com/?utm_source=github&utm_medium=oss&utm_campaign=faceless-youtube-video-creator-skill). Issues and pull requests are welcome; we read every one, usually within a week.

How the code fits together: [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it locally

1. `npm install --prefix skills/faceless-youtube-video-creator` and `npx playwright install chromium`.
2. Install `ffmpeg` and Python 3.10 to 3.14 (`node skills/faceless-youtube-video-creator/scripts/setup-check.mjs` checks both).
3. In an empty folder, copy `skills/faceless-youtube-video-creator/references/faceless-youtube.config.example.json` to `faceless-youtube.config.json`, write a short `videos/test/script.md` (see `references/video-playbook.md`), and run:

   ```bash
   node <repo>/skills/faceless-youtube-video-creator/scripts/render-video.mjs videos/test --slides
   ```

## Tests

```bash
cd skills/faceless-youtube-video-creator
npm install                      # once
npx playwright install chromium  # once, for the slides smoke test
npm test
```

The tests live in `skills/faceless-youtube-video-creator/tests/` and use Node's built-in runner (`node --test`), so there's nothing extra to install. They run offline: scripts that call a provider (OpenAI, ElevenLabs, Zernio, YouTube) get a stubbed `fetch`, and every test works in its own temp folder. The slides smoke test renders a tiny script in headless Chromium and is skipped, with the reason, when Chromium can't start. GitHub Actions runs `npm test` on every pull request, on Node 20 and 22.

The engine in `mcp/` has its own tests, also with Node's runner and nothing to install:

```bash
cd mcp
npm test
```

They run a fake skill in `mcp/tests/fixtures/skill/` to check how the engine reads JSON lines, cancels a job with everything it started and refuses a second render of the same video. With the skill's `npm install` done, Chromium and ffmpeg, they also render a small video with a stand-in voice (no key, no download), cancel it during the slides and run it again; without them those tests are skipped. GitHub Actions installs both and runs these tests too.

- **Every bug fix comes with a regression test**: one that fails before the fix and passes after it. Name the version it shipped in when you know it (see the `0.8.2` tests in `tests/setup.test.mjs` and `tests/trends.test.mjs`).
- **Bug reports: include the smallest input that reproduces it**, such as the few `script.md` lines, the CSV rows or the config keys involved. That input is usually the regression test.
- Most scripts are command-line tools, so their tests run them the way you would (`run()` in `tests/helpers.mjs`) and check the output and the files they write. Modules that export functions (`csv.mjs`, `tones.mjs`, `style.mjs`, …) are tested directly.

## Pull requests

- `npm test` passes, and a bug fix adds a regression test (see Tests above).
- One change per PR, with a before/after (a slide PNG, a frame strip or a short clip) when it changes how videos look.
- Keep the skill generic: anything specific to one channel goes in the config, a preset or a `channel.md`, not in the code.
- No new network calls without saying why in the README's Requirements, and nothing that phones home.
- New fonts or assets need their licence file next to them and a row in `THIRD_PARTY.md`.

## Get your channel listed

Made videos with the skill and kept the credit line in their descriptions? You can have your channel listed in the README's [Channels made with it](README.md#channels-made-with-it): email [hello@zentesimal.com](mailto:hello@zentesimal.com) or open a pull request that adds your row to the table (the rules are in [Get your channel listed](README.md#get-your-channel-listed)). A listing PR is just the row: no tests or checklist needed.
