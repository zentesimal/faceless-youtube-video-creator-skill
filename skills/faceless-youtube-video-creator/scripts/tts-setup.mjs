// Voiceover: one-time setup into <workspace>/.tts and a `speak` helper around tts.py. Kokoro (free, local) is the
// default; a voice named `openai:<voice>` or `elevenlabs:<voice id>` uses that paid API instead, with its key from
// the environment or the project's .env (env.mjs).
// Shared by render-video.mjs and voice-samples.mjs.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { env } from './env.mjs'
import { CHILD_OUT, JSONL, stage } from './jsonl.mjs'
import { loadConfig, skill } from './style.mjs'

// cached in the project's workspace (shared by every video), not in the skill folder: a plugin's folder changes per version
export const ttsDirFor = (start = process.argv[2]) => loadConfig(start).ttsDir

/** `kokoro`, `openai` or `elevenlabs`, from the voice name's prefix. */
export const providerOf = (voice) => (voice.includes(':') ? voice.split(':')[0] : 'kokoro')

/** The cloud voices' API key variable, per provider. */
export const KEYS = { openai: 'OPENAI_API_KEY', elevenlabs: 'ELEVENLABS_API_KEY' }

export const KOKORO_FILES = ['kokoro-v1.0.int8.onnx', 'voices-v1.0.bin']

export const VOICE_PYTHON = { min: 10, max: 14 }

function runQuiet(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000 })
  return r.error ? null : { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

export function pythonFits(version) {
  const m = String(version ?? '').match(/^3\.(\d+)/)
  return !!m && Number(m[1]) >= VOICE_PYTHON.min && Number(m[1]) <= VOICE_PYTHON.max
}

export function voicePython(run = runQuiet) {
  const minors = []
  for (let n = VOICE_PYTHON.max; n >= VOICE_PYTHON.min; n--) minors.push(`python3.${n}`)
  for (const cmd of ['python3', ...minors]) {
    const r = run(cmd, ['--version'])
    const version = r?.code === 0 ? r.out.match(/(\d+\.\d+(?:\.\d+)?)/)?.[1] : null
    if (pythonFits(version)) return { cmd, version }
  }
  return null
}

/**
 * Language of the voice. Kokoro's comes from the voice name (ef_/em_ = Spanish, bf_/bm_ = British); cloud voices
 * are multilingual, so they speak the video's language.
 */
export const langFor = (voice, language = 'en') =>
  providerOf(voice) !== 'kokoro'
    ? language === 'es'
      ? 'es'
      : 'en-us'
    : voice.startsWith('e')
      ? 'es'
      : voice.startsWith('b')
        ? 'en-gb'
        : 'en-us'

/** The API key for a cloud voice: the environment, else the project's .env (env.mjs), else null. */
export function apiKey(provider, start = process.argv[2]) {
  const name = KEYS[provider]
  return (name && env(name, start)) || null
}

/**
 * Creates the venv and, unless `model` is false (cloud voices only), downloads the Kokoro model files the first
 * time (~120 MB). Returns the venv's python.
 */
export function ensureKokoro({ model = true, dir = ttsDirFor() } = {}) {
  const venv = join(dir, 'venv')
  const py = join(venv, 'bin', 'python')
  const installing = join(venv, '.installing')
  const files = KOKORO_FILES
  if (
    existsSync(py) &&
    !existsSync(installing) &&
    (!model || files.every((f) => existsSync(join(dir, f))))
  )
    return py
  console.log(`setting up the Kokoro voice in ${dir} (once, ~120 MB)…`)
  stage('voice-setup')
  mkdirSync(venv, { recursive: true })
  writeFileSync(installing, '')
  if (existsSync(py) && !pythonFits(runQuiet(py, ['--version'])?.out.match(/(\d+\.\d+)/)?.[1]))
    rmSync(venv, { recursive: true, force: true })
  if (!existsSync(py)) {
    const python = voicePython()
    if (!python)
      throw new Error(
        `the free voice needs Python 3.${VOICE_PYTHON.min} to 3.${VOICE_PYTHON.max} on the PATH (python3, or python3.${VOICE_PYTHON.max} and older)`
      )
    mkdirSync(venv, { recursive: true })
    writeFileSync(installing, '')
    execFileSync(python.cmd, ['-m', 'venv', venv], {
      stdio: ['inherit', CHILD_OUT, 'inherit']
    })
  }
  execFileSync(join(venv, 'bin', 'pip'), ['install', '-q', 'kokoro-onnx', 'soundfile'], {
    stdio: ['inherit', CHILD_OUT, 'inherit']
  })
  rmSync(installing, { force: true })
  for (const f of model ? files : [])
    if (!existsSync(join(dir, f))) {
      execFileSync(
        'curl',
        [
          '-sSfL',
          '-o',
          join(dir, f + '.part'),
          `https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/${f}`
        ],
        { stdio: ['inherit', CHILD_OUT, 'inherit'] }
      )
      renameSync(join(dir, f + '.part'), join(dir, f))
    }
  return py
}

/** Voices available in voices-v1.0.bin. */
export function listVoices(dir = ttsDirFor()) {
  const py = ensureKokoro({ dir })
  const out = execFileSync(
    py,
    [
      '-I',
      '-c',
      'import json,sys; from kokoro_onnx import Kokoro; k=Kokoro(sys.argv[1],sys.argv[2]); print(json.dumps(sorted(k.get_voices())))',
      join(dir, 'kokoro-v1.0.int8.onnx'),
      join(dir, 'voices-v1.0.bin')
    ],
    { encoding: 'utf8' }
  )
  return JSON.parse(out.trim().split('\n').pop())
}

/**
 * Speaks [{id, text}] into <outDir>/<id>.wav (cached per line by tts.py) and returns {id: seconds}.
 * Cloud voices also take `model` and `instructions` (OpenAI: how to speak, e.g. tone and accent).
 */
export function speak(
  lines,
  outDir,
  {
    voice,
    speed,
    lang = langFor(voice),
    maxPause = 0.2,
    model = '',
    instructions = '',
    dir = ttsDirFor()
  }
) {
  const provider = providerOf(voice)
  const env = { ...process.env, KOKORO_DIR: dir }
  if (provider !== 'kokoro') {
    const key = apiKey(provider)
    if (!key)
      throw new Error(
        `${voice} is a paid ${provider} voice: set ${KEYS[provider]} in the environment or the project's .env, or pick a free Kokoro voice`
      )
    env[KEYS[provider]] = key
  }
  const py = ensureKokoro({ model: provider === 'kokoro', dir })
  stage('voice', lines.length)
  mkdirSync(outDir, { recursive: true })
  const linesPath = join(outDir, '.lines.json')
  writeFileSync(linesPath, JSON.stringify(lines, null, 1))
  const argv = [
    join(skill, 'scripts', 'tts.py'),
    linesPath,
    outDir,
    '--voice',
    voice,
    '--speed',
    String(speed),
    '--lang',
    lang,
    '--max-pause',
    String(maxPause),
    ...(model ? ['--model', model] : []),
    ...(instructions ? ['--instructions', instructions] : [])
  ]
  const opts = { encoding: 'utf8', maxBuffer: 1 << 26 }
  let out
  if (JSONL) {
    // tts.py writes its own progress lines to our standard output, on its file descriptor 3
    const r = spawnSync(py, argv, {
      ...opts,
      stdio: ['ignore', 'pipe', 'pipe', 1],
      env: { ...env, TTS_PROGRESS_FD: '3' }
    })
    if (r.error) throw r.error
    const said = r.stderr.trimEnd()
    if (said) console.log(said)
    if (r.status !== 0) throw new Error(said.split('\n').pop() || `tts.py exited ${r.status}`)
    out = r.stdout
  } else out = execFileSync(py, argv, { ...opts, stdio: ['ignore', 'pipe', 'inherit'], env })
  return JSON.parse(out.trim().split('\n').pop())
}
