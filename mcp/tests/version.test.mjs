import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const json = (...p) => JSON.parse(readFileSync(join(here, ...p), 'utf8'))

test('the engine carries the version of the skill it runs', () => {
  assert.equal(
    json('..', 'package.json').version,
    json('..', '..', '.claude-plugin', 'plugin.json').version
  )
})
