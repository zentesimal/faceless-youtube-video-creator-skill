import { existsSync, readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
if (argv.includes('sleep')) setInterval(() => {}, 1000)
else if (argv.includes('fail')) {
  process.stderr.write('PROBLEM: broken\n')
  process.exit(2)
} else {
  if (argv.includes('noisy')) process.stdout.write('setting things up\n')
  const key = process.env.OPENAI_API_KEY ?? ''
  const dotenv = existsSync('.env') ? readFileSync('.env', 'utf8') : ''
  process.stderr.write(`using ${key} ${dotenv}\n`)
  process.stdout.write(JSON.stringify({ argv, cwd: process.cwd(), key, dotenv }) + '\n')
}
