// The picture behind a `generated` thumbnail (thumbnail playbook › Generated thumbnails). Shared by gen-images.mjs
// (`--thumbs`: makes the picture with the OpenAI Image API) and render-thumbnails.mjs (draws the headline on it).
// No dependencies.
//
// A variant { "layout": "generated", "textSide": "right", "image": { "prompt": "…", "photo": "me.png", "style": "…" } }
// gets its picture at thumbs/gen/<hash>.png, where the hash covers the full prompt and the reference photo's bytes,
// so an edited prompt or a new photo makes a new picture and an unchanged one is never paid for twice.
// "image": { "src": "my-picture.png" } skips generation: that file is used as it is.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// the look of the example that inspired this layout: a real-looking presenter with playful 3D props
export const THUMB_STYLE =
  'An eye-catching YouTube thumbnail, photographic and polished: a real-looking presenter (when there is one) ' +
  'with playful, glossy 3D-cartoon props, saturated colours, a warm subject (yellow, orange) against a cool dark-blue ' +
  'background with a soft glow behind the subject, strong rim light, high contrast, sharp focus. Expressive faces ' +
  'and big gestures that read at a tiny size.'

// where the headline goes, so the picture leaves that part of the frame free
export const TEXT_SIDES = {
  right: 'the right 45% of the frame (top to about two thirds down)',
  left: 'the left 45% of the frame (top to about two thirds down)',
  top: 'the top 35% of the frame, edge to edge'
}

export const textSide = (v = {}) => (TEXT_SIDES[v.textSide] ? v.textSide : 'right')

/** The full prompt for one variant's picture. */
export function thumbPrompt(v = {}) {
  const image = v.image || {}
  return [
    image.style || THUMB_STYLE,
    'Scene: ' + String(image.prompt || '').trim(),
    `Wide 16:9 composition with one clear focal point. Keep ${TEXT_SIDES[textSide(v)]} empty: only plain, dark, ` +
      'low-detail background there, because a big headline is added on top later. Keep the bottom-right corner ' +
      'calm (YouTube draws the video length there).',
    image.photo
      ? 'The presenter is the person in the reference photo: keep their face, hair and likeness exactly. They are the only real, recognisable person in the image.'
      : 'No real, recognisable people.',
    'No logos, brand marks or watermarks. No text anywhere, except short labels the scene quotes exactly ' +
      '(at most 2 words each, e.g. "Page 2"), spelled exactly as quoted.'
  ].join('\n\n')
}

/** The reference photo's absolute path (relative paths are relative to the spec's folder), or null. */
export const thumbPhoto = (v, specDir) => (v?.image?.photo ? resolve(specDir, v.image.photo) : null)

/** Where a variant's picture lives: image.src as given, else thumbs/gen/<hash>.png next to the spec. */
export function thumbImagePath(v, specDir) {
  const image = v?.image || {}
  if (image.src) return resolve(specDir, image.src)
  const h = createHash('sha1').update(thumbPrompt(v))
  const photo = thumbPhoto(v, specDir)
  if (photo && existsSync(photo)) h.update(readFileSync(photo))
  return join(specDir, 'gen', h.digest('hex').slice(0, 12) + '.png')
}

/** The pictures a spec asks for: one per `generated` variant with an image.prompt and no image.src. */
export function thumbJobs(spec, specDir) {
  return Object.entries(spec?.variants || {})
    .filter(([, v]) => v && v.layout === 'generated' && v.image?.prompt && !v.image?.src)
    .map(([name, v]) => ({
      variant: name,
      prompt: String(v.image.prompt),
      full: thumbPrompt(v),
      photo: thumbPhoto(v, specDir),
      out: thumbImagePath(v, specDir)
    }))
}
