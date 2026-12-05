// The picture behind a `generated` thumbnail (thumbnail playbook › Generated thumbnails). Shared by gen-images.mjs
// (`--thumbs`: makes the picture with the OpenAI Image API) and render-thumbnails.mjs (draws the headline on it).
// No dependencies.
//
// A variant { "layout": "generated", "textSide": "right", "image": { "prompt": "…", "photo": "me.png", "style": "…" } }
// gets its picture at thumbs/gen/<hash>.png, where the hash covers the full prompt and the reference pictures' bytes,
// so an edited prompt or a new photo makes a new picture and an unchanged one is never paid for twice.
// "image": { "character": "mascot" } puts the channel's mascot in (channel/mascot.png as its reference when the kit
// has one, else look.mascot's description), and
// "character": "<path>" any drawn character from its picture: instead of the presenter, or next to them.
// "image": { "src": "my-picture.png" } skips generation: that file is used as it is.
// A Short's cover (spec or style.json "format": "short") gets a tall 9:16 picture with the headline band at the
// top and the subject in the lower middle (inside the profile grid's 3:4 crop, above the Shorts shelf's title).
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// the look of the example that inspired this layout: a real-looking presenter with playful 3D props
export const THUMB_STYLE =
  'An eye-catching YouTube thumbnail, photographic and polished: a real-looking presenter (when there is one) ' +
  'with playful, glossy 3D-cartoon props, saturated colours, a warm subject (yellow, orange) against a cool dark-blue ' +
  'background with a soft glow behind the subject, strong rim light, high contrast, sharp focus. Expressive faces ' +
  'and big gestures that read at a tiny size.'

// a drawn character and no presenter: the whole picture is drawn, in the character's own style, so it doesn't look pasted in
export const CHARACTER_STYLE =
  "An eye-catching YouTube thumbnail, drawn as a bold, polished cartoon in the character's own style (its shapes, " +
  'outline weight and flat colours), with the props and the background drawn the same way: saturated colours, the ' +
  'character against a cool dark-blue background with a warm orange glow behind it, strong rim light, high contrast, ' +
  'clean edges. An expressive face and big gestures that read at a tiny size.'

// `"look": "reaction"` (thumbnail playbook › Reaction look): the loud, hyper-saturated look of reaction and
// curiosity channels: a close-up face reacting on one side, the topic as giant cut-out objects with red arrows
// pointing at them, on a glowing red or deep-blue background
export const REACTION_STYLE =
  'An eye-catching YouTube thumbnail in the loud, hyper-saturated reaction style: the presenter (when there is ' +
  'one) in a tight close-up, head and shoulders, with an exaggerated reaction that reads at a tiny size (a hand on ' +
  'the cheek with an O-shaped mouth, a hand on the chin thinking hard, or the jaw dropped), sharp and rim-lit. The ' +
  'topic as one to four giant, glossy, hyper-real objects, each a clean cut-out with a thin white outline like a ' +
  'sticker, some overlapping the frame edge; one or two thick red curved arrows pointing at the key object. A ' +
  'saturated red (or deep electric blue) background with a bright radial glow behind the subject and a dark ' +
  'vignette, HDR contrast, punchy colours, crisp edges, as if every element were composited.'
// the same look with a drawn character and no presenter: the whole picture drawn, so the character fits in
export const REACTION_CHARACTER_STYLE =
  "An eye-catching YouTube thumbnail in the loud reaction style, drawn as a bold, polished cartoon in the character's " +
  'own style (its shapes, outline weight and flat colours): the character big on one side with an exaggerated ' +
  'reaction (hands on its cheeks with an O-shaped mouth, or a hand on its chin thinking hard); the topic as one to ' +
  'four giant, glossy objects drawn the same way, each with a thin white sticker outline; one or two thick red ' +
  'curved arrows pointing at the key object; a saturated red (or deep electric blue) background with a bright ' +
  'radial glow behind the character and a dark vignette, high contrast, clean edges.'

/**
 * The mascot a `"character": "mascot"` variant gets: { ref, description }, from loadStyle (style.mjs): the kit's
 * mascot.* picture (channel/mascot.png) as the reference, and the config's look.mascot as the description.
 */
export const thumbMascot = (style) => ({
  ref: style?.mascotRef || null,
  description:
    style?.mascotDescription || 'a friendly, simple cartoon mascot with a big expressive face'
})

// where the headline goes, so the picture leaves that part of the frame free
export const TEXT_SIDES = {
  right: 'the right 45% of the frame (top to about two thirds down)',
  left: 'the left 45% of the frame (top to about two thirds down)',
  top: 'the top 35% of the frame, edge to edge'
}

// a Short's cover: the headline always sits at the top (safe zone y 240–1540), the subject under it
const VERTICAL_TEXT =
  'the top 45% of the frame empty, edge to edge: only plain, dark, low-detail background there'
const VERTICAL_SUBJECT =
  'Put the subject, every prop and any screen in the band from about 45% to 80% of the height, centred ' +
  'horizontally and well inside the left and right edges (profile grids crop the sides and the ends). Keep the ' +
  'bottom 20% calm and low-detail (the Shorts shelf writes the title over it).'

/** Whether a spec makes a Short's cover (1080×1920) rather than a 16:9 thumbnail. */
export const isVertical = (spec = {}, style = {}) =>
  spec?.format === 'short' || style?.format === 'short'

/** Where the headline goes: always `top` on a Short's cover, else the variant's textSide (default right). */
export const textSide = (v = {}, vertical = false) =>
  vertical ? 'top' : TEXT_SIDES[v.textSide] ? v.textSide : 'right'

/** The picture's size for the Image API: 16:9, or 9:16 for a Short's cover. */
export const thumbSize = (vertical = false) => (vertical ? '864x1536' : '1536x864')

/** The reference photo's absolute path (relative paths are relative to the spec's folder), or null. */
export const thumbPhoto = (v, specDir) => (v?.image?.photo ? resolve(specDir, v.image.photo) : null)

/**
 * The drawn character a variant asks for, or null: { ref, description }. "mascot" = the channel mascot (its
 * reference picture when there is one, else its description); any other value is the path to the character's
 * picture, relative to the spec's folder.
 */
export function thumbCharacter(v, specDir, style) {
  const c = v?.image?.character
  if (!c) return null
  if (c === 'mascot') {
    const m = thumbMascot(style)
    return { ref: m.ref && existsSync(m.ref) ? m.ref : null, description: m.description }
  }
  return { ref: resolve(specDir, String(c)), description: '' }
}

/** The full prompt for one variant's picture (character: from thumbCharacter; vertical: a Short's cover). */
export function thumbPrompt(v = {}, character = null, vertical = false) {
  const image = v.image || {}
  const photo = Boolean(image.photo)
  const reaction = v.look === 'reaction'
  const lines = [
    image.style ||
      (character && !photo
        ? reaction
          ? REACTION_CHARACTER_STYLE
          : CHARACTER_STYLE
        : reaction
          ? REACTION_STYLE
          : THUMB_STYLE),
    'Scene: ' + String(image.prompt || '').trim(),
    vertical
      ? `Tall 9:16 portrait composition with one clear focal point. Keep ${VERTICAL_TEXT}, because a big ` +
        `headline is added on top later. ${VERTICAL_SUBJECT}`
      : `Wide 16:9 composition with one clear focal point. Keep ${TEXT_SIDES[textSide(v)]} empty: only plain, dark, ` +
        'low-detail background there, because a big headline is added on top later. Keep the bottom-right corner ' +
        'calm (YouTube draws the video length there).'
  ]
  if (photo)
    lines.push(
      (character?.ref ? 'The first reference image is the presenter. ' : '') +
        'The presenter is the person in the reference photo: keep their face, hair and likeness exactly. They are the only real, recognisable person in the image.'
    )
  if (character)
    lines.push(
      character.ref
        ? `The character is the one in the ${photo ? 'second reference image' : 'reference image'} (a drawing): keep its shape, proportions, colours, outline and face exactly; only its pose, arms and expression change to act the scene. Draw exactly one of it, never a look-alike.`
        : `The character is ${character.description}. Draw exactly one of it, always the same.`
    )
  if (!photo) lines.push('No real, recognisable people.')
  lines.push(
    'No logos, brand marks or watermarks. No text anywhere, except short labels the scene quotes exactly ' +
      '(at most 2 words each, e.g. "Page 2"), spelled exactly as quoted.'
  )
  return lines.join('\n\n')
}

/** The reference pictures sent with the prompt, in the order the prompt names them: the photo, then the character. */
export const thumbRefs = (v, specDir, character) =>
  [thumbPhoto(v, specDir), character?.ref || null].filter(Boolean)

/** Where a variant's picture lives: image.src as given, else gen/<hash>.png next to the spec. */
export function thumbImagePath(v, specDir, style, vertical = false) {
  const image = v?.image || {}
  if (image.src) return resolve(specDir, image.src)
  const character = thumbCharacter(v, specDir, style)
  const h = createHash('sha1').update(thumbPrompt(v, character, vertical))
  for (const ref of thumbRefs(v, specDir, character))
    if (existsSync(ref)) h.update(readFileSync(ref))
  return join(specDir, 'gen', h.digest('hex').slice(0, 12) + '.png')
}

/** The pictures a spec asks for: one per `generated` variant with an image.prompt and no image.src. */
export function thumbJobs(spec, specDir, style, vertical = isVertical(spec, style)) {
  return Object.entries(spec?.variants || {})
    .filter(([, v]) => v && v.layout === 'generated' && v.image?.prompt && !v.image?.src)
    .map(([name, v]) => {
      const character = thumbCharacter(v, specDir, style)
      return {
        variant: name,
        prompt: String(v.image.prompt),
        full: thumbPrompt(v, character, vertical),
        size: thumbSize(vertical),
        photo: thumbPhoto(v, specDir),
        character: character?.ref || (character ? 'described' : null),
        refs: thumbRefs(v, specDir, character),
        out: thumbImagePath(v, specDir, style, vertical)
      }
    })
}
