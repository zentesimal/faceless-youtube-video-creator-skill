import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { findSkill } from '../lib/engine.mjs'
import { readPlaybooks, splitSections } from '../lib/playbooks.mjs'

const SKILL = findSkill()

describe('playbooks', () => {
  test('a heading inside a code block does not start a section', () => {
    const sections = splitSections('# T\n\n## A\n\n```\n## [HOOK]\n```\n\n## B\n')
    assert.deepEqual(
      sections.map((s) => s.heading),
      ['', 'A', 'B']
    )
  })

  test('keeps the writing rules and leaves out titles and rendering', () => {
    const p = readPlaybooks(SKILL)
    assert.match(p.step4, /^### 4\. Script/)
    assert.match(p.script, /## `script\.md` format/)
    assert.match(p.script, /### The hook check/)
    assert.doesNotMatch(p.script, /^## Titles$/m)
    assert.match(p.video, /^## Layouts/m)
    assert.doesNotMatch(p.video, /^## Render$/m)
    assert.doesNotMatch(p.step4 + p.script + p.video, /AskUserQuestion|\$\{CLAUDE_SKILL_DIR\}/)
  })
})
