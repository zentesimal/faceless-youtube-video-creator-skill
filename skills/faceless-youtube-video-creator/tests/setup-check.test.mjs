import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import {
  INSTALL,
  WINDOWS,
  atLeast,
  checkSetup,
  packageManager,
  parseVersion
} from '../scripts/setup-check.mjs'
import { pythonFits, voicePython } from '../scripts/tts-setup.mjs'
import { SCRIPTS, run, tmpProject } from './helpers.mjs'

const UBUNTU = 'NAME="Ubuntu"\nID=ubuntu\nID_LIKE=debian\n'
const FEDORA = 'NAME="Fedora Linux"\nID=fedora\n'

const OUTPUTS = {
  'python3 --version': 'Python 3.12.4',
  'python3 -c import venv, ensurepip': '',
  'ffmpeg -hide_banner -version': 'ffmpeg version 7.1.1 Copyright (c) 2000-2025',
  'ffprobe -hide_banner -version': 'ffprobe version 7.1.1',
  'ffmpeg -hide_banner -encoders': ' V....D libx264              libx264 H.264 / AVC'
}

function probe({
  platform = 'darwin',
  osRelease = '',
  node = '22.21.1',
  tools = ['brew', 'apt-get', 'dnf'],
  outputs = {},
  browser = { playwright: true, via: "Playwright's Chromium", version: '141.0.7390.37' },
  voice = { venv: true, installing: false, model: true },
  voiceName = 'af_heart'
} = {}) {
  const all = { ...OUTPUTS, ...outputs }
  return {
    platform,
    osRelease,
    node,
    has: (cmd) => tools.includes(cmd),
    run: (cmd, args) => {
      const out = all[[cmd, ...args].join(' ')]
      if (out === undefined || out === null) return null
      return typeof out === 'object' ? out : { code: 0, out }
    },
    browser: async () => browser,
    voice: () => voice,
    voiceName
  }
}

const tool = (report, name) => report.tools.find((t) => t.name === name)

describe('setup-check: versions and package managers', () => {
  test('parseVersion reads the first version in a line', () => {
    assert.equal(parseVersion('Python 3.12.4'), '3.12.4')
    assert.equal(parseVersion('ffmpeg version n7.1 Copyright'), '7.1')
    assert.equal(parseVersion('22.21.1'), '22.21.1')
    assert.equal(parseVersion('nothing here'), null)
  })

  test('atLeast compares major and minor', () => {
    assert.equal(atLeast('22.1.0', [20]), true)
    assert.equal(atLeast('18.19.0', [20]), false)
    assert.equal(atLeast('3.10.0', [3, 10]), true)
    assert.equal(atLeast('3.9.18', [3, 10]), false)
    assert.equal(atLeast(null, [3, 10]), false)
  })

  test('the package manager comes from the system', () => {
    const all = (cmd) => ['brew', 'apt-get', 'dnf'].includes(cmd)
    assert.equal(packageManager('darwin', '', all), 'brew')
    assert.equal(
      packageManager('darwin', '', () => false),
      null
    )
    assert.equal(packageManager('linux', UBUNTU, all), 'apt')
    assert.equal(packageManager('linux', 'ID=pop\nID_LIKE="ubuntu debian"\n', all), 'apt')
    assert.equal(packageManager('linux', FEDORA, all), 'dnf')
    assert.equal(packageManager('linux', 'ID=arch\n', all), null)
  })

  test('the voice takes Python 3.10 to 3.14, trying python3 first', () => {
    assert.equal(pythonFits('3.10.12'), true)
    assert.equal(pythonFits('3.14.0'), true)
    assert.equal(pythonFits('3.15.2'), false)
    assert.equal(pythonFits('3.9.18'), false)
    const versions = { python3: 'Python 3.15.2', 'python3.13': 'Python 3.13.1' }
    const fake = (cmd) => (versions[cmd] ? { code: 0, out: versions[cmd] } : null)
    assert.deepEqual(voicePython(fake), { cmd: 'python3.13', version: '3.13.1' })
    assert.equal(
      voicePython(() => null),
      null
    )
  })
})

describe('setup-check: the report', () => {
  test('everything found', async () => {
    const r = await checkSetup(probe())
    assert.equal(r.ok, true)
    assert.equal(r.supported, true)
    assert.deepEqual(r.platform, { os: 'darwin', packageManager: 'brew' })
    assert.deepEqual(
      r.tools.map((t) => t.name),
      ['node', 'python', 'ffmpeg', 'browser', 'voice']
    )
    for (const t of r.tools) {
      assert.equal(t.ok, true, t.name)
      assert.equal(t.install, null, t.name)
      assert.ok(t.needs, t.name)
    }
    assert.equal(tool(r, 'python').version, '3.12.4')
    assert.equal(tool(r, 'ffmpeg').version, '7.1.1')
    assert.equal(tool(r, 'browser').note, "Playwright's Chromium")
  })

  test('a missing tool gets the install command for the system', async () => {
    const missing = { 'python3 --version': null, 'ffmpeg -hide_banner -version': null }
    const mac = await checkSetup(probe({ outputs: missing }))
    assert.equal(mac.ok, false)
    assert.equal(tool(mac, 'python').note, 'not found')
    assert.equal(tool(mac, 'python').install, 'brew install python@3.14')
    assert.equal(tool(mac, 'ffmpeg').install, 'brew install ffmpeg')

    const ubuntu = await checkSetup(
      probe({ platform: 'linux', osRelease: UBUNTU, outputs: missing })
    )
    assert.equal(ubuntu.platform.packageManager, 'apt')
    assert.equal(tool(ubuntu, 'python').install, 'sudo apt-get install -y python3 python3-venv')
    assert.equal(tool(ubuntu, 'ffmpeg').install, 'sudo apt-get install -y ffmpeg')

    const fedora = await checkSetup(
      probe({ platform: 'linux', osRelease: FEDORA, outputs: missing })
    )
    assert.match(tool(fedora, 'ffmpeg').install, /rpmfusion.*sudo dnf install -y ffmpeg/)

    const bare = await checkSetup(probe({ tools: [], outputs: missing }))
    assert.equal(bare.platform.packageManager, null)
    assert.match(tool(bare, 'ffmpeg').install, /brew\.sh.*brew install ffmpeg/)
  })

  test('too old, too new and half there', async () => {
    const r = await checkSetup(
      probe({
        platform: 'linux',
        osRelease: UBUNTU,
        node: '18.19.0',
        outputs: {
          'python3 --version': 'Python 3.9.18',
          'ffmpeg -hide_banner -encoders': ' V....D libopenh264'
        }
      })
    )
    assert.equal(tool(r, 'node').ok, false)
    assert.equal(tool(r, 'node').note, 'found 18.19.0, needs 20 or later')
    assert.match(tool(r, 'node').install, /nodesource/)
    assert.equal(tool(r, 'python').note, 'found 3.9.18, the free voice needs 3.10 to 3.14')
    assert.equal(tool(r, 'ffmpeg').note, 'this ffmpeg has no libx264 (H.264) encoder')

    const newer = await checkSetup(probe({ outputs: { 'python3 --version': 'Python 3.15.2' } }))
    assert.equal(tool(newer, 'python').ok, false)
    assert.equal(tool(newer, 'python').note, 'found 3.15.2, the free voice needs 3.10 to 3.14')
    const picked = await checkSetup(
      probe({
        outputs: {
          'python3 --version': 'Python 3.15.2',
          'python3.12 --version': 'Python 3.12.8',
          'python3.12 -c import venv, ensurepip': ''
        }
      })
    )
    assert.equal(tool(picked, 'python').ok, true)
    assert.equal(tool(picked, 'python').version, '3.12.8')
    assert.equal(tool(picked, 'python').note, 'the free voice uses python3.12')

    const noVenv = await checkSetup(
      probe({
        outputs: {
          'python3 -c import venv, ensurepip': { code: 1, out: 'No module named ensurepip' }
        }
      })
    )
    assert.equal(tool(noVenv, 'python').note, 'its venv module is missing')
  })

  test('the browser and the voice say how to install them', async () => {
    const none = await checkSetup(
      probe({
        browser: { playwright: false },
        voice: { venv: false, installing: false, model: false }
      })
    )
    assert.equal(tool(none, 'browser').note, "Playwright isn't installed")
    assert.equal(tool(none, 'browser').installs, 'browser')
    assert.equal(tool(none, 'browser').install, INSTALL.browser)
    assert.match(INSTALL.browser, /setup-check\.mjs" --install browser$/)
    assert.equal(tool(none, 'voice').note, 'not installed')
    assert.equal(tool(none, 'voice').installs, 'voice')
    assert.match(tool(none, 'voice').install, /setup-check\.mjs" --install voice$/)

    const halfway = await checkSetup(
      probe({ voice: { venv: true, installing: true, model: false } })
    )
    assert.equal(tool(halfway, 'voice').note, 'set up halfway: install it again to finish')
    assert.equal(tool(halfway, 'voice').optional, false)

    const libs = await checkSetup(
      probe({
        platform: 'linux',
        osRelease: UBUNTU,
        browser: { playwright: true, via: null, downloaded: true, chromiumPath: null }
      })
    )
    assert.match(tool(libs, 'browser').note, /needs system libraries/)
    assert.match(
      tool(libs, 'browser').install,
      /^sudo ".*" ".*playwright[/\\]cli\.js" install-deps chromium$/
    )
    assert.equal(tool(libs, 'browser').installs, null)

    const path = await checkSetup(
      probe({
        browser: { playwright: true, via: null, downloaded: false, chromiumPath: '/x/chrome' }
      })
    )
    assert.equal(tool(path, 'browser').note, "CHROMIUM_PATH (/x/chrome) doesn't start")
  })

  test('the free voice is optional when the project uses a paid voice', async () => {
    const missing = { venv: false, installing: false, model: false }
    const paid = await checkSetup(probe({ voice: missing, voiceName: 'openai:coral' }))
    assert.equal(paid.ok, true)
    assert.equal(tool(paid, 'voice').ok, true)
    assert.equal(tool(paid, 'voice').optional, true)
    assert.equal(
      tool(paid, 'voice').note,
      'not installed, only needed for a free voice (this project uses openai:coral)'
    )
    assert.equal(tool(paid, 'voice').installs, 'voice')

    const free = await checkSetup(probe({ voice: missing, voiceName: 'af_heart' }))
    assert.equal(free.ok, false)
    assert.equal(tool(free, 'voice').optional, false)
  })

  test('Windows is not supported', async () => {
    const r = await checkSetup(probe({ platform: 'win32' }))
    assert.equal(r.ok, false)
    assert.equal(r.supported, false)
    assert.equal(r.message, WINDOWS)
    assert.match(WINDOWS, /WSL/)
    assert.deepEqual(r.tools, [])
  })
})

describe('setup-check.mjs', () => {
  test('--json in a new project: the voice is missing, exit 2', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const r = run('setup-check.mjs', ['--json'], { cwd: dir })
    assert.equal(r.code, 2, r.stderr)
    const j = r.json()
    assert.deepEqual(Object.keys(j), ['ok', 'supported', 'platform', 'tools'])
    assert.equal(j.ok, false)
    assert.deepEqual(
      j.tools.map((x) => x.name),
      ['node', 'python', 'ffmpeg', 'browser', 'voice']
    )
    const voice = j.tools.find((x) => x.name === 'voice')
    assert.equal(voice.ok, false)
    assert.equal(voice.installs, 'voice')
    for (const x of j.tools)
      assert.deepEqual(Object.keys(x), [
        'name',
        'label',
        'ok',
        'optional',
        'version',
        'needs',
        'note',
        'install',
        'installs'
      ])
  })

  test('--jsonl: one progress line per tool and a problem for each missing one', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const r = run('setup-check.mjs', ['--jsonl'], { cwd: dir })
    assert.equal(r.code, 2, r.stderr)
    const lines = r.stdout
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    assert.deepEqual(lines[0], { type: 'stage', stage: 'check', total: 5 })
    const tools = lines.filter((l) => l.type === 'progress').map((l) => l.tool)
    assert.deepEqual(tools, ['node', 'python', 'ffmpeg', 'browser', 'voice'])
    const problems = lines.filter((l) => l.type === 'problem')
    assert.ok(
      problems.some((p) =>
        /^Free voice \(Kokoro\): not installed\. node ".*" --install voice$/.test(p.message)
      )
    )
  })

  test('a wrong call exits 1 with the usage', (t) => {
    const dir = tmpProject({}, t)
    for (const args of [['--install'], ['--install', 'ffmpeg'], ['--bogus']]) {
      const r = run('setup-check.mjs', args, { cwd: dir })
      assert.equal(r.code, 1, args.join(' '))
      assert.match(r.stderr, /usage: setup-check\.mjs/)
    }
  })

  test('on Windows it says to use WSL and exits 1', (t) => {
    const dir = tmpProject({}, t)
    const win = 'data:text/javascript,Object.defineProperty(process,"platform",{value:"win32"})'
    for (const args of [[], ['--install', 'voice']]) {
      const r = spawnSync(
        process.execPath,
        ['--import', win, join(SCRIPTS, 'setup-check.mjs'), ...args],
        {
          cwd: dir,
          encoding: 'utf8'
        }
      )
      assert.equal(r.status, 1, r.stderr)
      assert.match(r.stderr, /WSL/)
    }
  })
})
