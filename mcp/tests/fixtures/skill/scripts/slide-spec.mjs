const argv = process.argv.slice(2)
const broken = argv.some((a) => a.endsWith('broken'))
process.stdout.write(
  JSON.stringify({
    argv,
    chrome: {},
    slides: [{ id: 's1', layout: 'statement', spec: { layout: 'statement' } }],
    problems: broken ? ['PROBLEM [s1, line 3]: image not found: a.png'] : [],
    warnings: []
  }) + '\n'
)
process.exit(broken ? 2 : 0)
