# Style presets

One folder per look. Each one names **where its imagery comes from** and how the video should sound, so a new video can say "same as the paint one" instead of rebuilding a theme. The setup question (SKILL.md §1b) offers every folder here as a look option: `scripts/presets.mjs` lists them (name, the first paragraph of `style.md` as the summary, branding, default pace, whether generated illustrations carry it, the preview), so a new folder shows up in the next video's question by itself. Keep that first paragraph a one-sentence pitch of the look.

```
styles/<name>/
├── style.json   # the preset: style ("brand" | "story"), theme ("mode": "dark" for an all-dark look), and optional defaults (pace, gap, sectionGap, maxPause, animate, camera, imageStyle, imageStyleDay)
├── style.md     # imagery source, narration rules, slide rules, what to avoid
├── preview.png  # six sample slides in this look (headline, scene, doc, number, table, dark punch)
└── images/      # optional reference images for the moodboard (keep them local: don't commit other people's work)
```

A video uses one with `$W/style.json`:

```json
{ "preset": "paint-explainer", "pace": 3, "voice": "am_michael" }
```

The preset is the base; anything in `$W/style.json` wins (the `theme` is merged key by key). `voice` is still asked per video, so presets don't set it. Captions, sound effects and music (`captions`, `sfx`, `music`, `sfxVolume`, `musicVolume`) are the user's choice for each video too: a preset can't set them (`loadStyle` ignores them there).

## Presets

| Folder                  | Imagery source                                                                                                                                                        | Narration                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `clean` (default)       | your real artifacts and screenshots, scenes; your palette, fonts and logo                                                                                             | how-to, ideas as a numbered list                                                              |
| `paint-explainer`       | MS Paint-style hand drawings (`paint` texture, doodles, wobbly-ink scenes)                                                                                            | one continuous story: cold open, paradox, named studies, analogies, plot twist                |
| `sketch-explainer`      | pencil-and-ink sketches on warm paper; **best with generated illustrations** (its `imageStyle`), vector scenes in the paper palette without them                      | calm second person, one visual metaphor per idea, proof on real artifacts                     |
| `editorial`             | real data and sources (numbers, tables, docs); big serif headlines on white                                                                                           | news-magazine: question and headline answer first, one sourced number per idea                |
| `illustrated-explainer` | flat-vector worlds with depth layers, glow and particles (`aurora`, `sea`, `dawn`), a moving camera, map pins and paths; richer with generated `layers` illustrations | picture first, the mascot as guide, maps and pins instead of lists, almost no text            |
| `dark-documentary`      | every slide dark: near-black with film grain, bone-white condensed headlines, red for the anomaly, yellow for dates; archival stills when pictures are generated      | case file: cold open on a strange fact, what doesn't add up, the resolution in the last third |
| `stick-figure`          | white stage, black ink, the protagonist in blue; **best with generated illustrations** (stick figures acting out each idea)                                           | second person, a familiar moment, the mechanism in plain words, one thing to try today        |
| `money-infographic`     | every slide on banknote green: cream Anton headlines, gold amounts, mint growth; numbers, tables and flows carry it                                                   | follow the money: a counter-intuitive claim, one sourced number per idea, a tiny story first  |
| `kinetic-type`          | every slide black: huge Anton words, yellow for the stressed word, red for arrows; `word` and `number` slides                                                         | a countdown list: the count and the payoff up front, the strongest item last                  |

The project config's `look.preset` picks the default; a video's `style.json` can pick another. Every folder has a `preview.png`; [`docs/styles.png`](../../../docs/styles.png) shows them all.

**Try a look**: `node scripts/preview-style.mjs <name>` renders its six sample slides (a headline, a scene, a doc, a number, a table and a punch) into `styles/<name>/preview.png`; `--out <file>` writes elsewhere, `--lang es` uses Spanish text, `--theme '{"main":"#c0392b"}'` tries a colour without editing the preset. `--all --sheet ../../docs/styles.png` redoes every preview and the overview.

**Dark looks**: `"mode": "dark"` in the theme draws every slide on `second` (the dark colour) with `ground` as the text, as `dark-documentary`, `money-infographic` and `kinetic-type` do; a cue's `"theme": "light"` is then the punch slide. `main` and `accent` are checked for contrast against `second` in that case.

## Adding a preset

Working from a clone of the repo, name your own looks `my-<name>` (e.g. `styles/my-brand/`): `.gitignore` keeps `styles/my-*/` out of git, so your look survives `git pull` and never shows up as a change. Use a plain name only for a look you'll contribute back.

1. `mkdir styles/<name>/images` and drop 6–12 reference frames or images in `images/` (screenshots you took, your own art, licensed stock). They stay local.
2. Run the moodboard: `node ${CLAUDE_SKILL_DIR}/scripts/moodboard.mjs styles/<name>/images --out styles/<name>`. Read `moodboard-sheet.png` and the images.
3. Write `style.json` (optionally `theme.paper` for an exact slide background, otherwise the ground is tinted toward `main`; optionally an `imageStyle`: one paragraph describing the look for generated illustrations; optionally an `imageStyleDay`, the same look in bright daylight on light backgrounds, used when the video picks day pictures (`"imageMode": "day"`), and needed when `imageStyle` is built on night or dark colours; without it one is built from the theme colours) (theme roles as in SKILL.md §1b: `ground`, `second` ≥ 4.5:1 on ground, `main` ≥ 3:1, `accent`) and `style.md` (source, mood, palette roles, type, texture, narration rules, slide rules, avoid list).
4. Render its preview: `node scripts/preview-style.mjs <name>`, look at it, adjust the theme, repeat.
5. From a YouTube video you admire: describe its devices in your own words (structure, pacing, how it uses pictures); if a transcript tool is connected, read the transcript for the narration. Take frames yourself for the palette. Record only what you could check, and never copy its words.

Rules:

- **Reference only.** Images in `images/` shape the palette, type and texture. They never appear in a video, a thumbnail or `$W/assets/`, and they're never committed: other people's frames aren't yours to redistribute.
- **Don't imitate a channel.** A preset borrows a feel (palette family, pacing, narrative devices), not someone's identity: no copied titles, catchphrases, logos, characters or artwork.
- Proof slides stay real in every look (your files, sheets, prompts, real screenshots).
