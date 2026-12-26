import { createHash } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RATE = 24000
export const SECONDS_PER_WORD = 0.4

export function fakeSeconds(text) {
  const words = String(text)
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length
  const jitter = createHash('sha1').update(String(text)).digest()[0] / 2550
  return Math.round((Math.max(1, words) * SECONDS_PER_WORD + jitter) * 1000) / 1000
}

function wav(seconds) {
  const n = Math.round(seconds * RATE)
  const b = Buffer.alloc(44 + n * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + n * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(RATE, 24)
  b.writeUInt32LE(RATE * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++)
    b.writeInt16LE(Math.round(Math.sin((i * 2 * Math.PI * 220) / RATE) * 3000), 44 + i * 2)
  return b
}

export function installFakeVoice(ttsDir) {
  mkdirSync(join(ttsDir, 'venv', 'bin'), { recursive: true })
  for (const f of ['kokoro-v1.0.int8.onnx', 'voices-v1.0.bin']) writeFileSync(join(ttsDir, f), '')
  const py = join(ttsDir, 'venv', 'bin', 'python')
  writeFileSync(
    py,
    `#!/bin/sh\nexec "${process.execPath}" "${fileURLToPath(import.meta.url)}" "$@"\n`
  )
  chmodSync(py, 0o755)
  return py
}

function speak(linesPath, outDir) {
  const lines = JSON.parse(readFileSync(linesPath, 'utf8'))
  mkdirSync(outDir, { recursive: true })
  const fd = Number(process.env.TTS_PROGRESS_FD) || 0
  const durations = {}
  lines.forEach((line, i) => {
    const sec = fakeSeconds(line.text)
    writeFileSync(join(outDir, line.id + '.wav'), wav(sec))
    durations[line.id] = sec
    if (fd) {
      const event = {
        type: 'progress',
        stage: 'voice',
        done: i + 1,
        total: lines.length,
        slide: line.id.split('-')[0]
      }
      writeSync(fd, JSON.stringify(event) + '\n')
    }
  })
  console.log(JSON.stringify(durations))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) speak(process.argv[3], process.argv[4])
