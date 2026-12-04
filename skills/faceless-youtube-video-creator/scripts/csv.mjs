// CSV for the topic bank (topics.mjs, trends.mjs): RFC 4180 read and write, so quoted fields with commas,
// quotes ("") and newlines survive a round trip. No dependencies.

/** Rows of fields; blank lines are dropped. */
export function parse(text) {
  const rows = []
  let row = [],
    field = '',
    q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') ((field += '"'), i++)
      else if (c === '"') q = false
      else field += c
    } else if (c === '"') q = true
    else if (c === ',') (row.push(field), (field = ''))
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      ;(row.push(field), rows.push(row), (row = []), (field = ''))
    } else field += c
  }
  if (field || row.length) (row.push(field), rows.push(row))
  return rows.filter((r) => r.some((x) => x !== ''))
}

/** {header, rows}: each row an object keyed by the header's column names. */
export function readTable(text) {
  const [header = [], ...body] = parse(text)
  return {
    header,
    rows: body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])))
  }
}

const cell = (v) => {
  const s = v == null ? '' : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** One CSV line (no newline) for `row` (an object) in the header's column order. */
export const line = (header, row) => header.map((h) => cell(row[h])).join(',')

/** The whole file: header, then every row, each line ending in \n. */
export const stringify = (header, rows) =>
  [header.map(cell).join(','), ...rows.map((r) => line(header, r))].join('\n') + '\n'
