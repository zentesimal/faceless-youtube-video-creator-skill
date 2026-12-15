# Title model playbook

With `"titles": "model"` (the title mode, asked once at first-run setup and changeable per video), the skill measures the niche before it proposes titles. It finds which title features, and which openings, go with videos that beat their own channel, for **this video's viewer and topic**. Then it ranks the candidate titles against that.

The rules in the script playbook › Titles are a good default. A niche can disagree with them, though. In a December 2026 scan of 549 Spanish videos on making videos with AI, a number in the title barely mattered (1.19×, ahead in only 9 of 30 channels). "GRATIS" went with 3.1× the channel's usual views (ahead in 20 of 24), and titles without a word in capitals went with 0.56×. Only measuring shows that.

`$A` = `$W/analysis/`, the video's own folder for it. Everything is kept there, so a re-title, the Shorts and the next video in the same niche reuse it.

## What it costs

- **Time:** 5–15 minutes, most of it fetching and tagging.
- **YouTube data**, from one of two sources:
  - `YOUTUBE_API_KEY`: free quota, about 300 units a query (searches for long videos run twice, medium and long), out of 10,000 a day.
  - A YouTube connector, such as Manifold: about 1 credit a search, a channel listing or a transcript. That is about 100 for 16 queries, 40 channels and 56 transcripts.
- **JEV:** one call per title or opening. That is usually 300–700 calls: the niche's titles after the filters, up to 56 openings, and your own titles and openings.

`title-model.mjs plan` prints the estimate before anything is spent.

## Why JEV

Every title and every opening is tagged with **yes/no questions**, one per label ("Does the title promise free, unlimited or no-subscription use?"). JEV (TypeSafe.ai's classifier, `POST /v1/systemone`, one `noul` question per label) answers with a probability, and a label counts at P ≥ 0.7. A classifier that answers one narrow question at a time is consistent across 500 titles in a way that free-form reading isn't, and it gives the same answer on the next run.

The key is `TYPESAFE_API_KEY` (environment or the project's `.env`). **Without it there is no model mode.** `setup.mjs` switches the video to `default` and says so, and the titles follow the script playbook.

## The steps (SKILL.md §3)

1. **Plan first, then reuse.** Run `title-model.mjs plan $W --init` and fill `$A/plan.json` (below), then `title-model.mjs reuse $W`. It only offers a model under 30 days old with the same keyword, the same viewer and the same viewer level; with no plan it offers nothing, because a model built for another viewer ranks the wrong titles. Copy a fit with `reuse $W --from <that $W>` (free; this video's plan stays). `--from` on a model that doesn't fit copies it anyway and says how it differs: use it only as a weak hint.
2. **Plan** (`plan.json`, written by `plan --init` with the video's `level`):
   - `icp`: the brief's viewer, with their level.
   - `keyword`: the main search phrase.
   - `queries`: 8–16 phrases this viewer would search. Include the topic, its neighbours, the tools they'd name, and "free" or "for beginners" variants when the viewer would type them.
   - `niche`: a regex that the titles must match (channels post off-topic too).
   - `excludeChannels`: channels to skip.
   - `language`, `regionCode`, `since` (365 days), `formats` (`long`, or `long` and `short`), `minViews` for a channel to be listed, and `maxChannels`.

   Then run `plan $W`. It checks the plan and prints the cost, which you tell the user in one line. A connector that bills credits is asked about first in `checkpoints` and `hands-on` (as in the channel review).

3. **Fetch.** There are two routes:
   - `title-model.mjs fetch $W`, with the YouTube API key (`--min-views N` changes the plan's bar for a channel to be listed: lower it to learn from channels your size). It runs the plan's searches, then lists the uploads of the channels behind results over `minViews` (their medians), all through `trends.mjs fetch --dir $A/scan`.
   - With a connector instead: run each query (popular first; add "relevance" searches when popular returns other languages), then each channel's latest 30 uploads. Save every answer as JSON in `$A/scan/in/` and import it with `trends.mjs import --dir $A/scan <file> --query "<q>"`. A channel's own uploads take `--listing`.
4. **Build.** Run `title-model.mjs build $W`. It scores every video against its own channel (`trends.mjs score`). A tool's auto-translated titles are swapped for the originals (YouTube oEmbed, free). It drops titles in another language, off the niche, or alone in their channel. The result goes to `dataset.json`, with `hook-picks.json` listing each channel's best and worst long video.
5. **Transcripts** (optional, with a connector that has them): save the first ~200 words of each pick as `$A/transcripts/<id>.txt`. Without them, the hooks aren't measured and the report says so.
6. **Tag.** Run `title-model.mjs tag $W --dry-run` (the count), then `tag $W`: the niche's titles, the openings, and your own titles and openings (from the workspace's `youtube.json` and `script.md`). It is resumable: a second run only tags what's missing.
7. **Read before you trust it.** Run `title-model.mjs sample $W` (and `--set hooks`) and read the 10 items with their labels. If a label is wrong on 2 or more:
   - tighten its definition in `scripts/title-labels.mjs`
   - re-tag only that label: `tag $W --only <label>`
   - sample again
8. **Analyze.** `title-model.mjs analyze $W` writes `model.json`, `tags.csv` and `report.md`. `show $W` prints the short version for the brief.

## Reading it

- **Outlier ×** = a video's views ÷ the median of its own channel's latest uploads. Above 1, it beat its channel; above 3 is a real outlier.
- **Within the channel** is the number that counts. For each channel, its titles with the feature are compared with its titles without it, averaged over the channels that have both. **Channels ahead** says in how many of them the feature won. This removes channel size and style, because a big channel's habits don't pass for a winning title. It does not remove the topic: "GRATIS" may stand for what the niche searches for (free tools).
- **Verdicts:**
  - `wins`: ahead in 55 % or more of the channels, and either ×1.25 or more, or ahead in 65 % or more.
  - `loses`: the mirror of `wins`.
  - `neutral`: no clear effect.
  - `thin`: fewer than 8 titles, 4 channels, or 5 channels with both. Don't act on `thin`.
- **Pairs** (two labels together, 8+ titles, 4+ channels) can beat either label alone. "GRATIS" plus a concrete result went with 3.9× in 17 of 19 channels.
- **Hooks are paired:** each channel's best video against its worst. With about 27 pairs, nothing is statistically sure (a sign test needs about 6 pairs to 0 for p < 0.05), so these are tendencies. A clear lean (8 pairs to 2) is still worth acting on when it agrees with the hook check.
- **Top outliers** (`report.md`, and the top 5 in `show`): the 15 biggest outliers, at most 2 per channel so one channel's hits don't fill the list, each with the winning, losing and other features it carries. Read them for the move: which winning features a hit combines, and what it names (a tool, a result, a limit it removes). Never copy the words. They also show how the features read in a real title, which the tables can't.
- **Your channel against the niche:** how often your own titles and openings carry each winning feature, against the niche's top quarter. A gap of 20 points or more is a finding: "you name the topic in sentence 1 in 6 % of your videos, the winners in 39 %".

## Using it

- **The brief (§3)** gets a `## Title model` section: the 3–5 findings that matter for this video (winning features the video can honestly use, losing ones to avoid), your gaps, and the hook findings. The outline's hook takes them into account: a losing opening (a greeting, "today I'll show you", "stay until the end", a finished example first) needs a reason.
- **The titles (§6):**
  - Write the title brief first (viewer in their words, the job they click for, the level: script playbook › Titles). Then read the top outliers in `report.md` and write 8–10 candidates that keep the promise, pass the viewer test and come in the level's shapes.
  - Use the winning features the video makes true, try the winning pairs, and avoid the losing ones. Never trade the viewer's outcome for a feature: a title that lists what the tool does fails the viewer test whatever its signal.
  - Rank them: `title-model.mjs rank $W --file $A/candidates.txt` writes `titles.md` (a **To offer** list at the video's click-bait level, then every candidate with its shape) and `rank.json` (`offer`, `levelWarnings`, `viewerWarning`).
  - The **To offer** three (after your own viewer test) go to `youtube.json` as `title` and `titleOptions`; `youtube.md` links `analysis/titles.md`. A `viewerWarning` (a model built for another viewer, level or keyword) means its signal is weak here: say so when you offer the titles.
  - The **signal** is the product of the within-channel lifts a title carries. It shows a direction, not a forecast, and the user decides.
- **Honesty, always:** a feature is used only when the video makes it true. "Free" means free to follow, with no card and no trial. "New" means new this month. A number must be one the video proves, and money claims need real figures. `rank` prints these checks next to each title, and they beat the signal.
- **Shorts (§9):** `rank $W/shorts/<n>-<slug> …` uses the long video's model, its `short` part when the plan measured Shorts, otherwise the long one with a note. The shorts playbook's title rules come first. Shorts from your own channel are better evidence for Shorts than long videos from the niche.
- **Never copy** a creator's title. Take the move (free plus a concrete result), not the words.

## Files in `$A`

| File                                                                             | What it is                                                        |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `plan.json`                                                                      | topic, viewer, keyword, queries, niche, filters                   |
| `scan/`                                                                          | the trend-scan data: `in/`, `raw/`, `candidates.json`, `sheet.md` |
| `oembed.json`                                                                    | original titles for a tool's translated ones                      |
| `dataset.json`                                                                   | the titles kept, with views and outlier ×                         |
| `hook-picks.json`, `transcripts/`                                                | each channel's best and worst video, and their openings           |
| `jev-titles.json`, `jev-hooks.json`, `jev-own-titles.json`, `jev-own-hooks.json` | JEV's probabilities per label                                     |
| `model.json`                                                                     | features, verdicts, pairs, hooks, your channel                    |
| `tags.csv`                                                                       | one row per title, one column per feature                         |
| `report.md`                                                                      | the tables; the reading goes in the brief                         |
| `candidates.txt`, `jev-candidates.json`, `rank.json`, `titles.md`                | this video's candidates and their ranking                         |
