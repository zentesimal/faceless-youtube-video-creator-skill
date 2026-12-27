#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { env } from './env.mjs'
import { CANCELLED, CHILD_OUT, JSONL, problem, progress, stage } from './jsonl.mjs'
import { loadConfig, loadPlaywright, skill } from './style.mjs'
import { KOKORO_FILES, VOICE_PYTHON, ensureKokoro, voicePython } from './tts-setup.mjs'
import { providerOf } from './voices.mjs'

export const WINDOWS =
  "Windows isn't supported yet: run the skill inside WSL (Windows Subsystem for Linux)."

const USAGE = `usage: setup-check.mjs [<project folder>] [--json]
       setup-check.mjs [<project folder>] --install browser|voice`

const SELF = join(skill, 'scripts', 'setup-check.mjs')
const PLAYWRIGHT_CLI = join(skill, 'node_modules', 'playwright', 'cli.js')
export const INSTALL = {
  browser: `node "${SELF}" --install browser`,
  voice: `node "${SELF}" --install voice`
}

const PACKAGES = {
  brew: {
    node: 'brew install node',
    python: `brew install python@3.${VOICE_PYTHON.max}`,
    ffmpeg: 'brew install ffmpeg'
  },
  apt: {
    node: 'curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs',
    python: 'sudo apt-get install -y python3 python3-venv',
    ffmpeg: 'sudo apt-get install -y ffmpeg'
  },
  dnf: {
    node: 'sudo dnf install -y nodejs',
    python: 'sudo dnf install -y python3',
    ffmpeg:
      'sudo dnf install -y https://mirrors.rpmfusion.org/free/fedora/rpmfusion-free-release-$(rpm -E %fedora).noarch.rpm && sudo dnf install -y ffmpeg --allowerasing'
  }
}
const NEEDS = {
  node: 'Node.js 20 or later',
  python: `Python 3.${VOICE_PYTHON.min} to 3.${VOICE_PYTHON.max}, with venv`,
  ffmpeg: 'ffmpeg and ffprobe, with the libx264 encoder',
  browser: "Playwright's Chromium, Google Chrome, or CHROMIUM_PATH",
  voice: 'the Kokoro voice files, about 120 MB'
}
const LABELS = {
  node: 'Node.js',
  python: 'Python',
  ffmpeg: 'ffmpeg',
  browser: 'Browser',
  voice: 'Free voice (Kokoro)'
}
const OS = { darwin: 'macOS', linux: 'Linux', win32: 'Windows' }
const MANAGERS = { brew: 'Homebrew', apt: 'apt', dnf: 'dnf' }

export function parseVersion(text) {
  const m = String(text ?? '').match(/(\d+)\.(\d+)(?:\.(\d+))?/)
  return m
    ? m
        .slice(1, 4)
        .filter((n) => n !== undefined)
        .join('.')
    : null
}

export function atLeast(version, [major, minor = 0]) {
  if (!version) return false
  const [a, b = 0] = String(version).split('.').map(Number)
  return a > major || (a === major && b >= minor)
}

export function packageManager(platform, osRelease = '', has = () => false) {
  if (platform === 'darwin') return has('brew') ? 'brew' : null
  const ids = [...osRelease.matchAll(/^ID(?:_LIKE)?=(.*)$/gm)].flatMap((m) =>
    m[1].replace(/["']/g, '').trim().split(/\s+/)
  )
  if (ids.some((id) => id === 'debian' || id === 'ubuntu') && has('apt-get')) return 'apt'
  if (ids.includes('fedora') && has('dnf')) return 'dnf'
  return null
}

export function installCommand(tool, pm, platform) {
  if (pm) return PACKAGES[pm][tool]
  if (platform === 'darwin')
    return `install Homebrew (https://brew.sh), then: ${PACKAGES.brew[tool]}`
  return `install ${NEEDS[tool]} with your system's package manager`
}

const entry = (name, fields) => ({
  name,
  label: LABELS[name],
  ok: false,
  optional: false,
  version: null,
  needs: NEEDS[name],
  note: null,
  install: null,
  installs: null,
  ...fields
})

function nodeCheck(probe, pm) {
  const version = parseVersion(probe.node)
  if (atLeast(version, [20])) return entry('node', { ok: true, version })
  return entry('node', {
    version,
    note: `found ${version}, needs 20 or later`,
    install: installCommand('node', pm, probe.platform)
  })
}

function pythonCheck(probe, pm) {
  const install = installCommand('python', pm, probe.platform)
  const r = probe.run('python3', ['--version'])
  const found = r?.code === 0 ? parseVersion(r.out) : null
  const voice = voicePython(probe.run)
  if (!voice)
    return entry('python', {
      version: found,
      note: found
        ? `found ${found}, the free voice needs 3.${VOICE_PYTHON.min} to 3.${VOICE_PYTHON.max}`
        : 'not found',
      install
    })
  const venv = probe.run(voice.cmd, ['-c', 'import venv, ensurepip'])
  if (!venv || venv.code !== 0)
    return entry('python', { version: voice.version, note: 'its venv module is missing', install })
  return entry('python', {
    ok: true,
    version: voice.version,
    note: voice.cmd === 'python3' ? null : `the free voice uses ${voice.cmd}`
  })
}

function ffmpegCheck(probe, pm) {
  const install = installCommand('ffmpeg', pm, probe.platform)
  const r = probe.run('ffmpeg', ['-hide_banner', '-version'])
  if (!r || r.code !== 0) return entry('ffmpeg', { note: 'not found', install })
  const version = r.out.match(/ffmpeg version (\S+)/)?.[1] ?? parseVersion(r.out)
  const probeTool = probe.run('ffprobe', ['-hide_banner', '-version'])
  if (!probeTool || probeTool.code !== 0)
    return entry('ffmpeg', { version, note: 'ffprobe not found', install })
  const encoders = probe.run('ffmpeg', ['-hide_banner', '-encoders'])
  if (!encoders?.out.includes('libx264'))
    return entry('ffmpeg', { version, note: 'this ffmpeg has no libx264 (H.264) encoder', install })
  return entry('ffmpeg', { ok: true, version })
}

function browserCheck(b, platform) {
  if (b.via) return entry('browser', { ok: true, version: b.version, note: b.via })
  if (!b.playwright)
    return entry('browser', {
      note: "Playwright isn't installed",
      install: INSTALL.browser,
      installs: 'browser'
    })
  if (b.chromiumPath)
    return entry('browser', {
      note: `CHROMIUM_PATH (${b.chromiumPath}) doesn't start`,
      install: `fix CHROMIUM_PATH in the project's .env, or remove it and run: ${INSTALL.browser}`
    })
  if (b.downloaded && platform === 'linux')
    return entry('browser', {
      note: "Chromium is downloaded but doesn't start: it needs system libraries",
      install: `sudo "${process.execPath}" "${PLAYWRIGHT_CLI}" install-deps chromium`
    })
  return entry('browser', {
    note: 'no Chromium or Google Chrome found',
    install: INSTALL.browser,
    installs: 'browser'
  })
}

function voiceCheck(v, voiceName) {
  if (v.venv && !v.installing && v.model) return entry('voice', { ok: true })
  const note = v.installing
    ? 'set up halfway: install it again to finish'
    : v.venv
      ? 'the model files are missing'
      : 'not installed'
  const install = { install: INSTALL.voice, installs: 'voice' }
  if (voiceName && providerOf(voiceName) !== 'kokoro')
    return entry('voice', {
      ok: true,
      optional: true,
      note: `${note}, only needed for a free voice (this project uses ${voiceName})`,
      ...install
    })
  return entry('voice', { note, ...install })
}

export async function checkSetup(probe) {
  if (probe.platform === 'win32')
    return {
      ok: false,
      supported: false,
      message: WINDOWS,
      platform: { os: 'win32', packageManager: null },
      tools: []
    }
  const pm = packageManager(probe.platform, probe.osRelease, probe.has)
  const tools = [
    nodeCheck(probe, pm),
    pythonCheck(probe, pm),
    ffmpegCheck(probe, pm),
    browserCheck(await probe.browser(), probe.platform),
    voiceCheck(probe.voice(), probe.voiceName)
  ]
  return {
    ok: tools.every((t) => t.ok),
    supported: true,
    platform: { os: probe.platform, packageManager: pm },
    tools
  }
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000 })
  if (r.error) return null
  return { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

const has = (cmd) => run('sh', ['-c', 'command -v "$1"', 'sh', cmd])?.code === 0

function skillPlaywright() {
  try {
    createRequire(join(skill, 'package.json')).resolve('playwright')
    return true
  } catch {
    return false
  }
}

async function browserProbe(start) {
  let pw
  try {
    pw = await loadPlaywright()
  } catch {
    return { playwright: false }
  }
  const chromiumPath = env('CHROMIUM_PATH', start) || null
  const tries = chromiumPath
    ? [['CHROMIUM_PATH', { executablePath: chromiumPath }]]
    : [
        ["Playwright's Chromium", {}],
        ['Google Chrome', { channel: 'chrome' }],
        ['/opt/pw-browsers/chromium', { executablePath: '/opt/pw-browsers/chromium' }]
      ]
  for (const [via, opts] of tries) {
    try {
      const browser = await pw.chromium.launch({ ...opts, timeout: 20000 })
      const version = browser.version()
      await browser.close()
      return { playwright: true, via, version, chromiumPath }
    } catch {}
  }
  let downloaded = false
  try {
    downloaded = existsSync(pw.chromium.executablePath())
  } catch {}
  return { playwright: true, via: null, downloaded, chromiumPath }
}

function voiceProbe(dir) {
  const venv = join(dir, 'venv')
  return {
    venv: existsSync(join(venv, 'bin', 'python')),
    installing: existsSync(join(venv, '.installing')),
    model: KOKORO_FILES.every((f) => existsSync(join(dir, f)))
  }
}

export function realProbe(start) {
  const config = loadConfig(start)
  return {
    platform: process.platform,
    osRelease: existsSync('/etc/os-release') ? readFileSync('/etc/os-release', 'utf8') : '',
    node: process.versions.node,
    run,
    has,
    browser: () => browserProbe(start),
    voice: () => voiceProbe(config.ttsDir),
    voiceName: config.video?.voice ?? null
  }
}

function print(report) {
  const { os, packageManager: pm } = report.platform
  console.log(`Setup check (${OS[os] ?? os}${pm ? `, ${MANAGERS[pm]}` : ''})`)
  for (const t of report.tools) {
    const version = t.version ? ` ${t.version}` : ''
    console.log(`  ${t.ok ? '✓' : '✗'} ${t.label}${version}${t.note ? `: ${t.note}` : ''}`)
    if (!t.ok && t.install) console.log(`      ${t.install}`)
  }
  const missing = report.tools.filter((t) => !t.ok).length
  console.log(
    missing
      ? `${missing} to fix: install ${missing === 1 ? 'it' : 'them'}, then run this check again.`
      : 'Everything is ready.'
  )
}

function report(r) {
  stage('check', r.tools.length)
  for (const t of r.tools) {
    const { name, ok, optional, version, note, install, installs } = t
    progress({ tool: name, ok, optional, version, note, install, installs })
    if (!ok) problem(`${t.label}: ${note}. ${install}`)
  }
}

async function installBrowser(start) {
  if (!skillPlaywright()) {
    stage('playwright')
    console.log(`installing Playwright in ${skill}…`)
    execFileSync('npm', ['install', '--no-audit', '--no-fund', '--no-package-lock'], {
      cwd: skill,
      stdio: ['ignore', CHILD_OUT, 'inherit']
    })
  }
  stage('browser')
  console.log('downloading Chromium for the slides…')
  execFileSync(process.execPath, [PLAYWRIGHT_CLI, 'install', 'chromium'], {
    cwd: skill,
    stdio: ['ignore', CHILD_OUT, 'inherit']
  })
  const b = browserCheck(await browserProbe(start), process.platform)
  if (!b.ok) {
    problem(`Browser: ${b.note}. ${b.install}`)
    return 1
  }
  console.log(`the browser works: ${b.note} ${b.version}`)
  return 0
}

function installVoice(start) {
  const probe = realProbe(start)
  const python = pythonCheck(probe, packageManager(probe.platform, probe.osRelease, has))
  if (!python.ok) {
    problem(`the free voice needs ${NEEDS.python} first (${python.note}): ${python.install}`)
    return 1
  }
  const dir = loadConfig(start).ttsDir
  if (voiceCheck(voiceProbe(dir)).ok) {
    console.log(`the free voice is already installed in ${dir}`)
    return 0
  }
  ensureKokoro({ dir })
  console.log(`the free voice is installed in ${dir}`)
  return 0
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--install')
  const what = at >= 0 ? args[at + 1] : null
  const start = args.find((a, i) => !a.startsWith('--') && !(at >= 0 && i === at + 1))
  const json = args.includes('--json')
  const unknown = args.filter((a) => a.startsWith('--') && a !== '--json' && a !== '--install')
  if (unknown.length || (at >= 0 && what !== 'browser' && what !== 'voice')) {
    console.error(USAGE)
    process.exit(1)
  }
  if (process.platform === 'win32') {
    if (json) console.log(JSON.stringify(await checkSetup({ platform: 'win32' }), null, 2))
    problem(WINDOWS)
    process.exit(1)
  }
  if (what) {
    try {
      process.exit(what === 'browser' ? await installBrowser(start) : installVoice(start))
    } catch (e) {
      problem(
        e?.signal ? CANCELLED : `installing the ${what} failed: ${String(e?.message ?? e).trim()}`
      )
      process.exit(1)
    }
  }
  const r = await checkSetup(realProbe(start))
  if (JSONL) report(r)
  else if (json) console.log(JSON.stringify(r, null, 2))
  else print(r)
  process.exit(r.ok ? 0 : 2)
}
