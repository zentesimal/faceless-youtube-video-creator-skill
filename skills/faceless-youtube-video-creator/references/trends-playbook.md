# Trends playbook: what's working in the niche, and what to take from it

How SKILL.md §10 reads a trend scan: which videos count as viral, how to read why they work, and how that becomes topic-bank ideas and changes to this skill's playbooks. The numbers come from `scripts/trends.mjs`; the judgment is yours.

## What counts as viral

Raw views mostly measure the size of the channel. A scan ranks two ways (`sheet.md`):

| Signal        | What it is                                                                                                            | Read it as                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Outlier ×** | views ÷ the channel's own median for that format "(ch)" (from its latest uploads), else views ÷ subscribers (≥ 1,000) | **the** viral signal: the topic or packaging beat what that channel normally gets                  |
| Views a day   | views ÷ age in days (`~` = approximate age: the tool only said "3 weeks ago")                                         | what is hot right now, whatever the channel size; a big channel's normal video can top it          |
| Accelerating  | views a day since the last scan ≥ 1.5× its earlier average (`diff`)                                                   | a video picking up late (search, a recommendation wave): its topic has demand that is still rising |

Rules of thumb: outlier ≥ 3 (ch) or ≥ 2 (subscribers) is worth reading; ≥ 10 is a format or topic to study closely. A video with a high rate a day and an outlier under 1 is a big channel being itself: note its topic, don't study its packaging. Shorts and long videos are ranked apart: their numbers aren't comparable.

Before reading anything, drop what doesn't belong to the niche (a "make money clipping" tutorial that matched your tool's name): if it keeps coming back, add a word to the watchlist's `exclude`.

## Reading a viral video (the deep read)

For the top 5–8 outliers per format, read the transcript (a connected YouTube tool's transcript lookup) and look at the thumbnail (save it to `$T/thumbs/<id>.jpg`, `Read` it). Write one block per video in `report.md`:

- **Hook** (the first ~30 s, about 80 words; a Short's first line): quote at most one sentence, then name the move: a result shown first, a failure, a bold claim, a question, a cold open on a moment, a time-boxed promise ("give me 13 minutes"), a challenge ("I only followed its advice for 30 days"), a list count ("7 features"). How many seconds until the topic is clear, and until the first payoff? Then judge it on the hook check's four mistakes (script playbook › The hook check: delay, confusion, irrelevance, disinterest), one word each (`pass` or `fail`), and name its contrast (stated, implied or none). A pattern that viral hooks pass and the channel's fail is a finding.
- **Promise and title pattern**: what the viewer is promised and the title's shape (number, time box, first-person experiment, "X just did Y", superlative, versus, identity "for beginners"). Length vs that promise.
- **Structure**: chapters from the description, how many ideas, where the re-hook sits, how it ends (CTA, a loop for Shorts).
- **Thumbnail**: its angle in the thumbnail playbook's terms (`explain`, `desire`, `fear`, `curiosity`, `proof`, `contrarian`, `identity`, `news`, `joke`), word count, face or no face, what is literal in the picture.
- **Presentation**: talking head, screen recording, slides, illustrations; how often the picture changes; on-screen text.
- **Why it beat the channel**: one sentence, your best explanation, marked as a guess.

Without transcripts (no tool for them), use the title, description, chapters, length and thumbnail only, and say so in the report: hooks are then guesses.

## From videos to patterns

A **pattern** is a move several viral videos share. It needs **3 or more videos from 2 or more channels**; one video is an anecdote, one channel is that creator's style. For each pattern: the move in one line, the evidence (links with outlier ×), and where it would go in this skill.

**Patterns, never content.** Take the move ("open on the result, then rewind"), never the lines, titles, thumbnails or the creator's examples. Never propose copying a title with the words swapped.

## Proposals for this skill

Each proposed change names the file and section it would edit, shows the text before and after, and links its evidence. Where they go:

| A pattern about…                               | Goes to                                                                                                                                                                            |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a hook opening or a summary form               | the config's `script` (`hooks`, `summary`) when the playbook already has the move (script playbook › Hook openings and summary form); otherwise a new option there, off by default |
| intros, re-hooks, retention moves              | `script-playbook.md` › Structure, Retention moves, Emotion and delivery                                                                                                            |
| titles and descriptions                        | `script-playbook.md` › Title and description                                                                                                                                       |
| thumbnail words, angles, pictures              | `thumbnail-playbook.md` › Pick the angles first, Make the claim literal                                                                                                            |
| Shorts: first line, length, loop, cover        | `shorts-playbook.md` › Picking the moments, Structure, Cover                                                                                                                       |
| pace, picture changes, on-screen text, layouts | `video-playbook.md` › Pace, Layouts, Animation                                                                                                                                     |
| what the channel should cover                  | not a playbook change: an idea for the topic bank (below), or a note for the brief                                                                                                 |

Don't propose what the playbooks already say (read the section first), what contradicts the honesty rules (no fake screens, no invented numbers, no hype the video can't prove), or what only fits a talking-head channel (a face reaction a faceless channel can't film).

## From videos to ideas

8–12 candidates, Shorts and long, each scored with §2's criteria (demand, fit, depth, proof, angle, shelf life) plus the trend evidence: the outliers it is based on, and whether the topic is accelerating. A good idea takes a proven **topic or question** and answers it with this channel's angle (tested on real work, honest about the limits), not a copy of the video. Map each to a pillar; drop ones that fit none. Check the topic bank first: an idea close to an existing row becomes a note on that row instead (`trends.mjs ideas` skips near-duplicates anyway).

`ideas.json`, one object per approved idea: `format` (`long` / `short`), `category` (the pillar), `topic`, `title` (a working title in the channel's voice), `target` (the viewer's question), `excerpt` (the promise), `main_keyword`, optional `supporting_keywords` and `real_proof`, `evidence` (video ids or URLs from the scan), optional `notes` (the pattern it borrows). The script adds the id, `status: idea` and the scan's evidence to `notes`.

## `report.md`

1. The scan: date, sources, keywords and channels, cost (quota units or credits).
2. Since the last scan: new entrants and accelerating videos, one line each (from `diff`).
3. Top outliers per format: the table from `sheet.md` with a one-line "why" per row.
4. Deep reads: one block per video (above).
5. Patterns: each with its evidence.
6. Idea candidates: numbered, scored, recommended first.
7. Proposed skill changes: numbered; file › section, before → after, evidence.
