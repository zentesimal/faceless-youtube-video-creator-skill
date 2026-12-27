import { line } from './jsonl.mjs'

line({ type: 'stage', stage: 'check', total: 1 })
line({ type: 'problem', message: 'the title is too long', argv: process.argv.slice(2) })
process.stderr.write(`checked with ${process.env.OPENAI_API_KEY ?? ''}\n`)
process.exit(2)
