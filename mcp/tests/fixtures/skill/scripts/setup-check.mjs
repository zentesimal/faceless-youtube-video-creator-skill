import { line } from './jsonl.mjs'

line({ type: 'args', argv: process.argv.slice(2), cwd: process.cwd() })
line({ type: 'stage', stage: 'voice-setup' })
