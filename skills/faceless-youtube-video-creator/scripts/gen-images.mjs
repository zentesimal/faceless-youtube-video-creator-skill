#!/usr/bin/env node
// Generates the pictures a script asks for, with the OpenAI Image API (model: config models.image):
// every `illustration` cue with a "prompt" (or each prompt in its "layers": the first one an opaque
// backdrop, the others cut-outs on a transparent background, for the camera's parallax), and every `scene`
// cue whose "bg" is {"prompt": …}.
//
//   node gen-images.mjs <$W> [--dry-run] [--quality low|medium|high] [--jobs 4] [--force] [--only <hash>]
//                            [--full]
//
// Each picture is saved as $W/assets/gen/<hash>.png, where the hash covers the prompt and the look's image
// style (style.mjs › imageStyle), so the renderer finds it by itself and an edited prompt makes a new one.
// Existing files are skipped (--force regenerates). --dry-run lists what would be generated, with the full
// prompts (the first 3 and one line each for the rest past 20 pictures; --full prints them all), and spends nothing.
// Every real call is billed to the OpenAI account: run --dry-run first.
// --jobs = pictures generated at once (default 4): a story-teller video (style.json "mode": "storyteller", one
// picture per sentence) asks for 100–200, so they run in parallel. --quality defaults to style.json
// "imageQuality", else medium in story-teller mode (a picture is up for a few seconds) and high otherwise.
// A prompt's {Name} takes its description from style.json "characters" (storyteller.mjs); an unknown name stops.
// --thumbs: the pictures behind `generated` thumbnails instead (thumbs/spec.json; thumb-image.mjs), saved as
// $W/thumbs/gen/<hash>.png at high quality; a variant with "image": { "photo": … } sends that photo as the
// presenter's reference (the Image API's edits endpoint), so the thumbnail shows their likeness; "character"
// ("mascot" or a picture's path) sends that drawn character's picture the same way (after the photo, if both).
// A Short's folder ($W/shorts/<n>-<slug>, with cover/spec.json) makes its cover's pictures the same way, tall
// (864x1536), saved as cover/gen/<hash>.png: `gen-images.mjs $W/shorts/<n>-<slug> --thumbs`.
// Key: OPENAI_API_KEY in the environment, else in the project's .env. Model: config models.image. Needs api.openai.com.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { env, openaiHint } from './env.mjs'
import { writeAtomic } from './guard.mjs'
import { note, problem, progress, stage, wrote } from './jsonl.mjs'
import { readScript } from './script-reader.mjs'
import { isStoryteller, unknownCharacters } from './storyteller.mjs'
import { genPath, imagePrompt, loadStyle } from './style.mjs'
import { isVertical, thumbJobs, thumbSize } from './thumb-image.mjs'

const args = process.argv.slice(2)
const flag = (name, d) => {
  const i = args.indexOf(name)
  return i < 0 ? d : (args[i + 1] ?? d)
}
const W = args[0] && resolve(args[0])
const THUMBS = args.includes('--thumbs')
// --thumbs: a long video's thumbs/spec.json, or a Short's cover/spec.json
const SOURCE = THUMBS
  ? W && !existsSync(join(W, 'thumbs/spec.json')) && existsSync(join(W, 'cover/spec.json'))
    ? 'cover/spec.json'
    : 'thumbs/spec.json'
  : 'script.md'
if (!W || !existsSync(join(W, SOURCE))) {
  console.error(
    'usage: gen-images.mjs <video folder with script.md> [--dry-run] [--quality high] [--force]\n' +
      '       gen-images.mjs <video folder with thumbs/spec.json, or a Short with cover/spec.json> --thumbs [--dry-run] [--force]'
  )
  process.exit(1)
}
const dry = args.includes('--dry-run')
const force = args.includes('--force')
const only = flag('--only', '')
const style = loadStyle(W)
const STORY = isStoryteller(style)
// a thumbnail is the video's one picture that has to win the click: always high unless asked
const quality = flag(
  '--quality',
  THUMBS ? 'high' : style.imageQuality || (STORY ? 'medium' : 'high')
)
const JOBS = Math.max(1, Math.min(8, Math.round(Number(flag('--jobs', '4'))) || 4))
const model = flag('--model', style.config.models.image)
// the picture size: 16:9, or 9:16 for a Short's cover (set once the spec is read)
let SIZE = thumbSize(false)

// the pictures the script (or, with --thumbs, the thumbnail spec) asks for
const jobs = []
if (THUMBS) {
  const specDir = dirname(join(W, SOURCE))
  let spec
  try {
    spec = JSON.parse(readFileSync(join(W, SOURCE), 'utf8'))
  } catch (e) {
    console.error(`${SOURCE} is not valid JSON: ` + e.message)
    process.exit(1)
  }
  const vertical = isVertical(spec, style)
  SIZE = thumbSize(vertical)
  for (const j of thumbJobs(spec, specDir, style, vertical)) {
    const missing = j.refs.find((p) => !existsSync(p))
    if (missing) {
      console.error(
        `variant ${j.variant}: reference ${missing === j.photo ? 'photo' : 'character picture'} not found: ${missing}`
      )
      process.exit(1)
    }
    jobs.push({ line: 0, kind: 'thumbnail', ...j })
  }
  if (!jobs.length)
    console.log(
      `no \`generated\` variant with an image.prompt (and no image.src) in ${SOURCE}: nothing to make`
    )
} else
  for (const { spec: c, line } of readScript(readFileSync(join(W, 'script.md'), 'utf8')).slides) {
    if (!c) continue
    // a layered illustration: the first layer is the opaque backdrop, the rest are cut-outs on transparency
    if (c.layout === 'illustration' && Array.isArray(c.layers) && c.layers.length)
      c.layers.forEach((l, j) => {
        if (l && l.prompt && !l.src)
          jobs.push({ line, prompt: l.prompt, kind: j ? 'layer' : 'backdrop' })
      })
    else if (c.layout === 'illustration' && c.prompt && !c.src)
      jobs.push({ line, prompt: c.prompt, kind: 'illustration' })
    if (c.layout === 'scene' && c.bg && typeof c.bg === 'object' && c.bg.prompt && !c.bg.src)
      jobs.push({ line, prompt: c.bg.prompt, kind: 'background' })
  }
// a {Name} the style.json "characters" don't describe would be drawn as a random stranger in every picture
const unknown = [
  ...new Set(
    jobs
      .filter((j) => j.kind !== 'thumbnail')
      .flatMap((j) => unknownCharacters(j.prompt, style.characters))
  )
]
if (unknown.length) {
  console.error(
    `script.md names ${unknown.map((n) => `{${n}}`).join(', ')} but style.json "characters" doesn't describe ${unknown.length === 1 ? 'it' : 'them'}: add ${unknown.length === 1 ? 'a description' : 'descriptions'} (look, age, hair, clothes, colours) or drop the braces`
  )
  process.exit(1)
}
// thumbnail jobs already carry their path and full prompt (thumb-image.mjs)
for (const j of jobs) {
  if (j.kind === 'thumbnail') continue
  j.out = genPath(W, j.prompt, style, j.kind)
  j.full = imagePrompt(j.prompt, style, j.kind)
}
const seen = new Set()
const todo = jobs.filter((j) => {
  if (seen.has(j.out)) return false
  seen.add(j.out)
  if (only && !basename(j.out).startsWith(only)) return false
  return force || !existsSync(j.out)
})

console.log(
  `${jobs.length} picture cue${jobs.length === 1 ? '' : 's'} in ${SOURCE}, ${seen.size} distinct, ${todo.length} to generate (${model}, ${quality}, ${SIZE}${todo.length > 1 ? `, ${Math.min(JOBS, todo.length)} at a time` : ''})${STORY ? ' · story teller: one picture per sentence' : ''}`
)
stage('pictures', todo.length)
// many pictures (a story-teller video): the full prompt for the first few, one line for the rest
const full = args.includes('--full') || todo.length <= 20
// what a thumbnail's picture is sent with: the presenter's photo and/or the character's picture
const refNote = (j) => {
  const with_ = [
    j.photo && 'the reference photo',
    j.character && j.character !== 'described' && 'the character picture'
  ]
  const on = with_.filter(Boolean)
  return on.length
    ? ` (with ${on.join(' and ')})`
    : j.character
      ? ' (character by description)'
      : ''
}
todo.forEach((j, k) => {
  const where =
    j.kind === 'thumbnail'
      ? `thumbnail ${j.variant}${refNote(j)} → ${j.out.replace(W + '/', '')}`
      : `script line ${j.line} (${j.kind}) → ${j.out.replace(W + '/', '')}`
  if (full || k < 3) console.log(`\n· ${where}\n${j.full}`)
  else console.log(`· ${where}: ${j.prompt.length > 90 ? j.prompt.slice(0, 89) + '…' : j.prompt}`)
})
if (!full) console.log('\n(--full prints every full prompt)')
if (dry || !todo.length) process.exit(0)

const key = env('OPENAI_API_KEY', W)
if (!key) {
  console.error(
    '\nNo OPENAI_API_KEY (environment or the project .env): add it, or skip generated pictures. `providers.mjs --check` tests it.'
  )
  process.exit(1)
}

mkdirSync(join(THUMBS ? dirname(join(W, SOURCE)) : join(W, 'assets'), 'gen'), { recursive: true })
const run = promisify(execFile)
let failed = 0
let fatal = false
let done = 0
let saved = 0
// one picture: a curl call (it goes through the environment's proxy), saved as soon as it's back
const generate = async (j, k) => {
  const tmp = join(tmpdir(), `yt-gen-${process.pid}-${k}.json`)
  writeFileSync(
    tmp,
    JSON.stringify({
      model,
      prompt: j.full,
      size: j.size || SIZE,
      quality,
      output_format: 'png',
      background: j.kind === 'layer' ? 'transparent' : 'opaque',
      n: 1
    })
  )
  const tag =
    `[${++done}/${todo.length}] ` +
    (j.kind === 'thumbnail' ? `thumbnail ${j.variant}` : `line ${j.line}`)
  const where = j.kind === 'thumbnail' ? { variant: j.variant } : { line: j.line }
  // reference pictures (a thumbnail's presenter photo, its character) go to the edits endpoint as a multipart upload
  const request = j.refs?.length
    ? [
        'https://api.openai.com/v1/images/edits',
        ...['model', 'prompt', 'size', 'quality', 'output_format'].flatMap((k) => [
          '--form-string',
          `${k}=${{ model, prompt: j.full, size: j.size || SIZE, quality, output_format: 'png' }[k]}`
        ]),
        ...j.refs.flatMap((p) => ['-F', `image[]=@"${p}"`])
      ]
    : [
        'https://api.openai.com/v1/images/generations',
        '-H',
        'Content-Type: application/json',
        '-d',
        `@${tmp}`
      ]
  let json
  try {
    const { stdout } = await run(
      'curl',
      ['-sS', '--max-time', '300', '-H', `Authorization: Bearer ${key}`, ...request],
      { maxBuffer: 64 * 1024 * 1024 }
    )
    json = JSON.parse(stdout)
  } catch (e) {
    // curl's own message (never the command line: it carries the key)
    const why = String(e.stderr || '').trim() || (e.code ? `curl exit ${e.code}` : 'no response')
    problem(`${tag}: request failed: ${why.split(key).join('***')}`, where)
    progress(where)
    failed++
    // the network or the host is blocked: every picture would fail the same way
    if (!saved && failed >= 3) fatal = true
    return
  } finally {
    rmSync(tmp, { force: true })
  }
  const b64 = json.data?.[0]?.b64_json
  if (!b64) {
    problem(
      `${tag}: no image: ` +
        (json.error ? openaiHint(0, json.error) : JSON.stringify(json).slice(0, 400)),
      where
    )
    progress(where)
    failed++
    // a key, access or credit problem fails every picture the same way: start no more
    if (
      json.error &&
      /invalid_api_key|model_not_found|insufficient_quota|verif/i.test(JSON.stringify(json.error))
    )
      fatal = true
    return
  }
  writeAtomic(j.out, Buffer.from(b64, 'base64'))
  saved++
  console.log(`${tag} → ${j.out}`)
  wrote('picture', j.out, where)
  progress(where)
}
// a small pool: JOBS pictures in flight, the next one starting as soon as one is back
let next = 0
await Promise.all(
  Array.from({ length: Math.min(JOBS, todo.length) }, async () => {
    while (!fatal && next < todo.length) {
      const k = next++
      await generate(todo[k], k)
    }
  })
)
const skipped = todo.filter((j) => !existsSync(j.out)).length - failed
if (fatal && skipped > 0)
  note(
    `\nstopped: ${skipped} more not started (fix the problem above, then re-run: done ones are kept)`
  )
if (failed) {
  note(`\n${failed} picture${failed === 1 ? '' : 's'} failed`)
  process.exit(1)
}
console.log(
  THUMBS
    ? `\nRead each picture (the text side is empty, the face and props read small, a character looks like its reference, labels spelled right), then render-thumbnails.mjs ${join(W, SOURCE)} draws the headlines on them.`
    : STORY
      ? '\nCheck the pictures before rendering: `render-video.mjs <$W> --slides` puts every one on video/sheet.png (right subject, the same characters, no text, no fake screens, fits the look); Read the ones that look off.'
      : '\nRead each picture before rendering: right subject, no text, no fake screens, fits the look.'
)
