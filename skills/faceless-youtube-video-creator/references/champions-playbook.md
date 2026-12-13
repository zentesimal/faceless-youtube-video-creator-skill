# Channel review playbook: what works on your channel, and what to change

How SKILL.md §11 reads a channel review. It covers which of your videos count as champions, how to compare them (with your laggards, your niche, published ranges, your ICPs and keywords) and where each proposal goes. `scripts/champions.mjs` gives the numbers; you make the judgment.

## What makes a champion

Raw views mostly measure how old a video is and how big the channel was when it came out. A review ranks each video against **your own median for that platform and format** (`sheet.md`):

| Signal                 | What it is                                                                                                                                                                   | Read it as                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Outlier ×**          | the video's basis ÷ the median of its group. The basis is **30-day views** when every video in the group has them (Zernio's daily views), else **views a day** over its life | **the** signal: the topic or packaging beat what your channel normally gets                                  |
| ★ Champion             | ≥ 1.5× and in the top quarter of its group                                                                                                                                   | study it: what it shares with the other champions is a candidate for the next videos                         |
| ▽ Laggard              | ≤ 0.67×                                                                                                                                                                      | the contrast: a setting the champions share and the laggards don't is worth testing                          |
| Average view %         | how much of the video a view watched on average (YouTube; first 30 days when Zernio gives them, else Studio's number)                                                        | retention: a champion with a low % was clicked for its packaging; a laggard with a high % was under-packaged |
| Completion, engagement | completion rate (TikTok, Reels), engagement rate (Zernio)                                                                                                                    | secondary: they break ties and explain Shorts                                                                |
| CTR                    | impressions click-through rate, from a Studio export only                                                                                                                    | packaging: title and thumbnail                                                                               |

Rules of thumb:

- **Groups are apart.** YouTube long videos, YouTube Shorts, TikTok and Reels are ranked separately: their numbers aren't comparable.
- **Fewer than 6 videos in a group is an early read**: write notes per video, draw no conclusions about settings, and say so.
- Videos younger than `review.minAgeDays` (7) are left out. The views-a-day basis favours young videos a little, because views slow down with age, so read a champion's age next to its ×.
- **Under 30 days is an early read, not a laggard.** Many videos barely move for days, then climb for months as YouTube finds their audience. Don't propose changing a young video's title or thumbnail (Test & compare aside), and don't call it a laggard yet.
- **CTR falls as reach grows.** The first impressions go to people who know the channel; as YouTube shows a video to colder audiences, the share who click drops. A video with falling CTR and rising impressions is doing well. Compare CTR between videos at similar impression counts, never a young video's with an old one's.
- **Comments are an early signal.** The videos that take off fastest usually collect the most comments early (per 1,000 views). A dead comment section usually means the video never asked, or asked "what do you think" (script playbook › Comment ask).
- **A champion made elsewhere** (no folder, so no settings) still counts for topic, title and thumbnail. Read it the way the trends playbook reads a viral video.
- One champion is an anecdote. A pattern needs **2 or more champions** that share it, and the laggards should mostly lack it.

## What the join gives

`joined.json` holds each video's numbers plus `made`, read from the folder it was made in:

- `settings`: from `style.json`: level, minutes, clickbait, language, mode, illustrations, preset, pace, voice, animate, captions, sfx, music, imageMode, generatedThumbs, expressive, camera.
- `title`: from `youtube.json`: length, whether it has a number or a curiosity gap, and whether it only names the topic (`packaging.mjs`).
- `thumbs`: from `thumbs/spec.json` (a Short's `cover/spec.json`): each variant's angle, layout and word count, and the Test & compare winner from the topic sheet's `thumbnail_winner`.
- `timeline`: from `out/timeline.json`: the real length and slides a minute.
- `topic`: the topic sheet row: pillar (`category`), `main_keyword` and its volume.

The hook isn't in a file the script can read reliably. For the deep reads, run `hook.mjs show <folder>` (or read the first ~80 words of `script.md`), name the move (script playbook › Hook openings) and judge it on the hook check's four mistakes (delay, confusion, irrelevance, disinterest), with the seconds until the topic is clear. A folder made since the hook check has its verdicts in `brief.md` › `## Hook check`: compare them with how the video did (champions that pass all four against laggards that fail delay is a finding).

## Reading the comparisons

Write each finding as a claim, the evidence (videos, with ×) and a confidence level (strong: 3+ champions and a clear contrast; worth testing: 2 champions; a guess: anything else).

1. **Champions against laggards.** Start from `sheet.md`'s table "What 2+ champions share". A value is a finding when the champions mostly have it and the laggards mostly don't (`pace 5: 3/3 champions, 0/4 laggards`). Look beyond the table too: the pillar, the title shape, the thumbnail angle that won, the length against the minutes asked for, the hook, the publish day. **Correlation, not cause**: the topic usually explains more than the settings. Say when a pattern could be the topic instead.
2. **Against the niche.** From a trend scan at most 7 days old (`trends.mjs latest`: the watched channels' medians per format, the outliers and their deep reads):
   - your median against the niche's per format (behind, level or ahead)
   - your champions' length against the niche outliers' length
   - title shapes and thumbnail angles the niche outliers use that your champions use and your laggards don't (or the reverse)
   - topics the niche is accelerating on that one of your champions already proved

   Use the trends playbook's terms (angles, title patterns, hook moves). A channel 100× your size is a different game: compare with channels near your size first.

3. **Against published ranges.** Use them only as a rough frame, never as a target. Each range has its source and date. When you need one that isn't in this table, look it up, cite the URL and the date you read it, or leave it out. Never write a benchmark from memory.

   | Metric                    | Range                                                                                                     | Source                                                                                                                   |
   | ------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
   | Impressions CTR (YouTube) | half of all channels and videos range between 2% and 10%; new videos and videos under 100 views vary more | YouTube Help, "Impressions & click-through-rate FAQs" (support.google.com/youtube/answer/7628154), read 2026-12-08       |
   | Average view %, retention | no official range: compare with your own videos of similar length                                         | YouTube Studio › a video › Engagement (it compares the video with your recent ones)                                      |
   | Shorts viewed vs swiped   | no official range: compare with your own Shorts                                                           | YouTube Studio › a Short › Engagement                                                                                    |
   | Still watching at 0:30    | one creator's rule of thumb: 70 % or more (lower once a video passes ~100k impressions)                   | Adam Ivy, "9 Reasons YouTube Stopped Showing Your Videos" (youtube.com/watch?v=ddx5ZjEeWqk), 2026-11-27, read 2026-12-12 |
   | Still watching at 50 %    | the same creator's rule of thumb: 35 % or more; less for videos over 30 min                               | the same video                                                                                                           |
   | Suggested share of views  | the same creator's read: most small channels sit under 20 %; near zero is the ceiling on reach            | the same video                                                                                                           |

   The retention numbers are in YouTube Studio › a video › Engagement › Audience retention: hover at 0:30 and at the middle. Read the last three videos together; a pattern shows quickly.

4. **Against your ICPs and keywords.**
   - **Fit.** For each champion: which ICP or pillar it serves (config `identity.audience` / `pillars`, an ICP CSV). A champion that fits none is **audience drift**: it brings viewers the channel won't serve next. Say so before proposing more of it. Ask the user to check YouTube Studio › Analytics › Audience › "Channels your audience watches": when that list has little to do with the channel's pillars, YouTube hasn't learned who the channel is for yet, and the fix is narrower, more consistent topics before anything else.
   - **Demand.** With a keyword tool, compare the champions' main keywords (volume, trend) with the laggards'. For a laggard with real demand, check the idea first (a generic angle, or proof that didn't back the claim), then the packaging and the hook: a great hook on a weak idea stays average; a champion with none was carried by the browse feed and won't repeat through search.
   - **Gaps.** Keywords next to a champion's (same question, the next step, a comparison) that no row in the topic sheet covers: idea candidates.

5. **Where the views come from.** No API gives traffic sources: ask the user for YouTube Studio › a video › Reach › Traffic source on the last 5 videos (or Advanced mode › Traffic source, exported), and read **Suggested** against **Browse**.
   - Browse is the home feed of people who already know the channel; its places are few. Suggested is the slot next to someone else's video, in front of people who have never heard of the channel, and it's the only place a video reaches far past the subscriber count.
   - Suggested near zero on most videos is the ceiling. Proposals then aim at being placed next to the niche's videos: topics and titles that sit close to the champions' and the niche outliers' (the trend scan), a clear title and description first (script playbook › Title and description), and the narrower questions the competition check finds.
   - **Shorts balance.** When Shorts are most of the uploads or most of the new subscribers and the long videos get little Browse or Suggested, say it plainly: Shorts viewers mostly don't carry over to long videos, so the long videos need their own audience. Propose fewer Shorts per long video, each pointing at it, rather than more Shorts.

## Proposals

Each proposal changes **one thing**, names where it goes, shows before → after and links its evidence. It also says which next video will test it, so the next review can tell whether it worked.

| A proposal about…                                                 | Goes to                                                                                                                                                          |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| video settings (pace, minutes, voice, captions, sfx, music, mode) | a profile, `champion` by default: write the settings into `$C/champion/style.json`, then `setup.mjs save champion $C/champion`; or the config's `video` defaults |
| the look, illustrations, image style, day or dark pictures        | the config's `look` (`preset`, `imageStyle`, `imageMode`), or a look's `style.md`                                                                                |
| hook openings and the summary form                                | the config's `script` (`hooks`, `summary`)                                                                                                                       |
| how hard titles and thumbnails sell                               | the config's `video.clickbait`                                                                                                                                   |
| thumbnail angles, layouts, words                                  | `thumbnail-playbook.md` › Pick the angles first, Make the claim literal                                                                                          |
| titles and descriptions                                           | `script-playbook.md` › Title and description                                                                                                                     |
| Shorts: first line, length, cover, posting days                   | `shorts-playbook.md`, the config's or a profile's `shortsSchedule`                                                                                               |
| what the channel should make next                                 | ideas for the topic sheet (below)                                                                                                                                |
| what to stop making                                               | a note in `channel/channel.md`, not a deletion: rows already in the sheet stay                                                                                   |

Don't propose:

- what the playbooks or the config already say (read them first)
- what contradicts the honesty rules (no invented numbers, no promise the video can't keep)
- what a faceless channel can't film
- a change backed only by a published range

## Ideas

Write 6–10 candidates, each scored with §2's criteria (demand, fit, depth, proof, angle, shelf life). Base each on a champion's topic or question, or on a keyword gap next to it, answered with the channel's angle. Use the trends playbook's `ideas.json` format, with `evidence` = the champions (ids or URLs) and `notes` = what it borrows. Write them to `$C/ideas.json`. `trends.mjs ideas --dir $C` appends them as `idea` rows, with "channel review <date>" and each champion's × in `notes`, and skips near-duplicates.

## `report.md`

1. The review: the date, the sources read and those skipped (with what would unlock them), the cost.
2. Your channel: per group, the median, the champions and the laggards (the table from `sheet.md`, with one line "why" per champion).
3. Deep reads: the top 3–5 champions and the 2–3 worst laggards: hook (with its four hook-check verdicts), title, thumbnail, length, what it was made with, and why it did what it did (marked as a guess).
4. What the champions share: each finding with its evidence and confidence.
5. Against the niche and the published ranges.
6. ICP and keyword fit: drift, demand, gaps.
7. Where the views come from: Suggested against Browse, and the Shorts balance (when the user gave the traffic sources).
8. Idea candidates: numbered, scored, recommended first.
9. Proposed changes: numbered; where it goes, before → after, evidence, the video that will test it.
10. Next review: when (30 days, or 3 more videos in a group), and what it should check.
