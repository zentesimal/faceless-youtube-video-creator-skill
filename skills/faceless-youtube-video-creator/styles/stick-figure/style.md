# Stick figure

A flat stick-figure explainer for psychology, habits and self-improvement: white stage, black ink, the protagonist in blue and one red word; best with generated illustrations, which draw the stick figures acting out each idea.

## Source

| Field   | Value                                                                                                                                                                                                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Basis   | a genre study (2026-12-08) of faceless psychology and self-improvement channels on YouTube, the fastest-growing of the four genres studied (a top video at over 20× its channel's subscribers, and tutorials on making the format going viral); titles, lengths and thumbnails, no transcripts                              |
| Seen    | pure white (or black) grounds, black ink, one red word, one coloured figure singled out among grey ones; heavy geometric caps on thumbnails, hand lettering for labels inside videos; figures acting out the idea, a brain, thought bubbles, icon grids, before → after; 14–15 min videos with a new pose every few seconds |
| Not     | any channel's mascot, figure design, colours or thumbnails                                                                                                                                                                                                                                                                  |
| Picture | **generated illustrations carry this look** (`illustrations: true`): the `imageStyle` asks for stick figures in black ink with the protagonist in blue. Without them, slides fall back to the vector `scene` characters on a plain white stage, which read as a cartoon, not as stick figures                               |

## Look

Pure white (`paper` `#ffffff`, no texture), near-black ink `#141414`, red `#e0322b` for the key word, blue `#2f6fe0` for highlights and the protagonist. Inter (heavy) for headlines, Patrick Hand for text and labels. No logo, no progress bar.

## Imagery source

- One illustration per idea, acted out: the anxious figures shake, the calm one (blue) doesn't. Brain, thought bubble and arrow are the recurring props.
- Lists become a `flow` (`"shape": "hub"` around the idea) or short `points`, not long bullets; the proof (a study, a number) on a `number` or `doc` slide.

## Narration

- Second person, from a familiar moment ("You told yourself you'd start Monday…").
- The mechanism in plain words first, the study or researcher named once after it.
- Contrast pairs: "the anxious one does X, the calm one does Y".
- End each section with one thing to try today.
- No diagnosing the viewer; "research suggests" where the evidence is mixed. Manipulation topics framed as how to spot it.

## Slides

- Pace 4–5. At most 3 words on screen per beat, the key word in red (`highlight`).
- The protagonist is always the blue one; everybody else black or grey.
- A white stage only: no rooms or scenery behind the figures (`"bg": "plain"` for vector scenes).

## Avoid

Copying a channel's figure or meme face, clip-art people, gradients, therapy claims, more than one red word per slide.
