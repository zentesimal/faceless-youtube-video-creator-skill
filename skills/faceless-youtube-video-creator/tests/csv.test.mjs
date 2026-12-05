import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { line, parse, readTable, stringify } from '../scripts/csv.mjs'

describe('csv.mjs', () => {
  test('parses plain rows and drops blank lines', () => {
    assert.deepEqual(parse('a,b\n1,2\n\n3,4\n'), [
      ['a', 'b'],
      ['1', '2'],
      ['3', '4']
    ])
  })

  test('reads CRLF, LF and a missing last newline the same way', () => {
    const want = [
      ['id', 'title'],
      ['yt-001', 'One']
    ]
    assert.deepEqual(parse('id,title\r\nyt-001,One\r\n'), want)
    assert.deepEqual(parse('id,title\nyt-001,One\n'), want)
    assert.deepEqual(parse('id,title\nyt-001,One'), want)
  })

  test('keeps commas, escaped quotes and newlines inside quoted fields', () => {
    const text = 'a,b\n"x, y","say ""hi"""\n"two\nlines",z\n'
    assert.deepEqual(parse(text), [
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['two\nlines', 'z']
    ])
  })

  test('readTable keys rows by the header and fills missing cells with ""', () => {
    const { header, rows } = readTable('id,title,notes\nyt-001,One\n')
    assert.deepEqual(header, ['id', 'title', 'notes'])
    assert.deepEqual(rows, [{ id: 'yt-001', title: 'One', notes: '' }])
  })

  test('line quotes only the cells that need it, in header order', () => {
    const header = ['id', 'title', 'notes']
    assert.equal(
      line(header, { notes: 'a "b"', id: 'yt-1', title: 'x, y' }),
      'yt-1,"x, y","a ""b"""'
    )
    assert.equal(line(header, { id: 'yt-2', title: null }), 'yt-2,,')
    assert.equal(line(['a'], { a: 'multi\nline' }), '"multi\nline"')
  })

  test('stringify and readTable round-trip awkward values', () => {
    const header = ['id', 'title', 'notes']
    const rows = [
      { id: 'yt-001', title: 'Commas, "quotes"', notes: 'line one\nline two' },
      { id: 'yt-002', title: 'CR\r\nLF', notes: '' }
    ]
    const text = stringify(header, rows)
    assert.ok(text.endsWith('\n'))
    assert.deepEqual(readTable(text), { header, rows })
  })
})
