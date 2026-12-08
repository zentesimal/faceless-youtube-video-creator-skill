# Dark documentary

A case-file documentary for mysteries, history and true crime: near-black slides with film grain, condensed headlines in bone white, one red for the thing that doesn't add up and yellow for dates and numbers.

## Source

| Field   | Value                                                                                                                                                                                                                                                                                                                                                           |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Basis   | a genre study (2026-12-08) of fast-growing faceless mystery, history and true-crime channels on YouTube: titles, lengths and thumbnails of their most-viewed recent videos (YouTube search and channel listings), no transcripts                                                                                                                                |
| Seen    | near-black grounds with a warm tint; blood red, off-white and warning yellow; heavy condensed type with one red word or a red box; film grain and vignettes; stamped folders, a big date or number, one lit artifact, maps and timelines; 20–40 min videos with long beats on documents and photos; "(No AI)" in some titles, so pictures must read as evidence |
| Not     | any channel's name, logo, stamp, intro or artwork. The look borrows the genre's palette family and devices only                                                                                                                                                                                                                                                 |
| Picture | vector `scene`s on the dark backgrounds (`night`, `stage`, `space`) without generated pictures; with them, the `imageStyle` asks for archival stills that look like found evidence                                                                                                                                                                              |

## Look

Every slide dark (`"mode": "dark"`): near-black `#0f0e0c` with `grain` and a vignette, bone white `#ece6da` text, red `#d63a2f` for bold words, yellow `#e8b931` for highlights, dates and numbers. Oswald headlines, Inter text, JetBrains Mono for case labels (dates, places, "EXHIBIT 03"). A punch slide can flip to bone white with `"theme": "light"`. No logo, no progress bar.

## Imagery source

- Real documents, maps and dates carry it: `doc` slides for records and letters, `number` for dates and counts, `table` for timelines, `flow` for who-knew-what.
- `scene` slides on `night`, `stage` or `space` only; generated illustrations, when on, are archival stills (`imageStyle`): one subject, side light, grain, never glossy.

## Narration

- Cold open on the strangest concrete fact (a date, a number, a place), never "In this video".
- Tell it as a case file: who, where, when, then what doesn't add up. Hold the resolution for the last third.
- End every section on an open question the next one picks up.
- Short declarative sentences, low and calm, no exclamations; one pause after each reveal (`sectionGap`).
- Say what is record, theory or rumour out loud ("Records show…", "One theory says…").
- True crime: no private victims beyond the public record, no graphic detail.

## Slides

- Pace 3–4. One piece of evidence per slide: a document, a date card, a map pin.
- Dates and numbers huge (`number`), with the place and year in `label`.
- Red only for the one wrong thing on screen: the gap in the record, the missing person, the anomaly.
- Maps and timelines over bullet lists.

## Avoid

Gore and real crime-scene photos, glossy fantasy art, jump scares, neon colours, more than 4 words on a title card, theories said as fact.
