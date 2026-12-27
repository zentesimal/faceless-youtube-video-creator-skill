import { appendFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [cmd, W, ...rest] = process.argv.slice(2)
if (cmd === 'plan') {
  const plan = { video: W, flags: rest.filter((a) => a !== '--json') }
  writeFileSync(join(W, 'publish.json'), JSON.stringify(plan, null, 2) + '\n')
  process.stdout.write(JSON.stringify(plan) + '\n')
} else if ((cmd === 'long' || cmd === 'shorts') && rest.includes('--confirm')) {
  appendFileSync(join(W, 'posted.log'), cmd + '\n')
  process.stdout.write(`posted the ${cmd} video\n`)
} else {
  process.stderr.write(`PROBLEM: zernio ${cmd} needs --confirm\n`)
  process.exit(1)
}
