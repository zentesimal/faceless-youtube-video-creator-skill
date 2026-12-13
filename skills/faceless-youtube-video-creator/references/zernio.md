# Publishing with Zernio (optional)

[Zernio](https://zernio.com) (formerly Late) is a scheduling API for social networks. With `"publish": "zernio"` in `style.json` and a `ZERNIO_API_KEY`, the skill schedules the finished long video on YouTube, then its Shorts on YouTube Shorts, TikTok and Instagram Reels, a few days apart. Without them, nothing changes: the skill tells the user how to publish by hand (SKILL.md §8, §9).

Nothing is ever posted without the user's yes to that exact plan, **in every autonomy mode, autopilot included**. `zernio.mjs long` and `shorts` refuse to run without `--confirm`.

## Setup (once)

1. Create a Zernio account, then a profile, and connect the channels in Zernio's dashboard: the YouTube channel (required), plus TikTok and Instagram (optional; a Short goes only to the accounts that are connected). One profile holds one YouTube channel. A second channel (another language) needs a second profile.
2. Zernio › Settings › API keys: create a key. Put it in `ZERNIO_API_KEY`: the environment, or the project's `.env` (next to `faceless-youtube.config.json`). Never print it or commit it.
3. Several profiles: set `ZERNIO_PROFILE_ID`, or `integrations.zernio.profileId` in `faceless-youtube.config.json` when there is one, or pass `--profile`. With a single profile (or a default one), it's picked by itself.
4. Optional: queue slots in Zernio (days and times the channel publishes). `plan --queue` then takes the next free slot.
5. Check: `node scripts/zernio.mjs status` (the profile, the connected accounts, the next queue slot).
6. In the settings summary, `--set publish=zernio` (and `--set uploadSubtitles=true` to send the subtitles too). A profile or "same as last time" carries them, along with `shortsSchedule`.

Cost: Zernio bills per connected account, not per post. The first accounts are free; see zernio.com/pricing. Uploading and scheduling cost nothing extra.

## The flow

```
§8b  plan $W --at "…" ──▶ show it, ask ──▶ long $W --confirm      (long video scheduled, URL when Zernio uploads it)
§9b  plan $W (again, Shorts made) ──▶ show, ask ──▶ shorts $W --confirm   (each at the long video's time + offset)
later  check $W  (statuses, URLs; links the long video from the Shorts; topic bank values)
any time  summary $W  (the publish summary again, from publish.json, no Zernio call)
```

- **When:** `--at "YYYY-MM-DD HH:mm"` in the profile's timezone (or `--tz`), `--queue` (the next free slot) or `--now`. Public by default; Zernio uploads a scheduled video early, as private, and YouTube releases it at that time.
- **The Shorts:** `shortsSchedule` (`"+2d,+4d,+6d"`, or `"+2d@19:00"` for another clock time) counts from the long video's release. A long video uploaded by hand: `plan $W --after <its URL>`, then `shorts $W --confirm`. The offsets then count from now.
- **Spacing (on by default):** a minimum gap and a cap per day on each network, counted with the profile's other posts (scheduled or already out, from any video), so two videos' Shorts don't land on TikTok in the same hour. `plan` reads those posts from Zernio, then moves a Short that clashes to the next day that clears every platform it goes to, at the same clock time, and prints why ("moved from +2d by the spacing rule … tiktok: "Other video" is 2 h away"). The long video's time is the user's pick, so a clash there is only a warning. `shorts` checks again before posting and stops on a new clash (plan again, show it, then post), so nothing is moved without the user seeing it. See Spacing below.
- **The long video's link in the Shorts:** a Short's `youtube.json` keeps its placeholder (`"longVideo": "[URL of the long video]"`, the same text in the description) until the URL exists. `shorts` writes the URL in when it already exists (Zernio has uploaded the long video). Otherwise the Short goes out without that line, and `check` adds the link to its YouTube description once both are up.
- **Subtitles (optional, `uploadSubtitles`, off by default):** each video's subtitle file (`youtube.json` › `captions`: `out/video.srt`, a Short's `out/short.srt`) is uploaded and attached as `mediaItems[0].subtitles: [{url, language}]`, in `youtube.json`'s `language`. YouTube gets the track; TikTok and Instagram ignore it (Zernio warns, and the Shorts have their captions burned in anyway). `--subtitles` / `--no-subtitles` override the setting for one `plan`. Zernio rejects a file over 1 MB or with no timed cues (`INVALID_SUBTITLES`); `plan` checks both first. If YouTube refuses the track at publish time, the video still goes out, without it.
- **Safe to re-run:** `publish.json` keeps every post id. A post already with Zernio is never created twice. `plan` after the long video is scheduled re-plans only the Shorts. `cancel` deletes posts that haven't gone out yet.

## Spacing

The default rule, per network (YouTube counts long videos and Shorts together: one channel, one subscription feed):

| Network   | Minimum gap | At most a day |
| --------- | ----------- | ------------- |
| YouTube   | 20 h        | 1             |
| TikTok    | 8 h         | 2             |
| Instagram | 20 h        | 1             |

The TikTok row comes from the posting pattern of AI-tips accounts in a December 2026 sample: the ones doing well posted at one or two fixed times a day (median about 16 h apart), and the ones posting 2–5 a day, 1–2 h apart, had the weakest recent views.

Change it for the channel in `faceless-youtube.config.json`, for one video in its `style.json`, or for one run with a flag; the later one wins, platform by platform:

```json
"publish": {
  "spacing": {
    "tiktok": { "minGap": "6h", "maxPerDay": 3 },
    "instagram": false
  }
}
```

- `minGap`: a duration (`20h`, `90m`, `1d12h`, `0` for none). `maxPerDay`: a whole number, `0` for no cap. A platform set to `false` has no rule.
- `"spacing": false` (in the config or `style.json`) turns it off; `zernio.mjs plan --no-spacing` for one run, and `--spacing tiktok=6h/3,youtube=20h/1` to change it for one run.
- The day is the profile's timezone. Posts that failed or were cancelled don't count, nor do this video's own posts when it is planned again.
- `publish.json` keeps the rule the plan used (`spacing`), and each moved Short its first offset (`plannedOffset`) and why (`spacing`).
- If Zernio can't list the profile's posts, `plan` warns and spaces the video's own posts only.

## The publish summary

`long`, `shorts` and `check` end with it, `summary $W` prints it again (offline, from `publish.json`), and each run saves it as `$W/publish-summary.md`. `--json` gives the same as `rows`, `notes` and `todo`.

- **The table:** one row per resource and platform: the long video on YouTube, then each Short on YouTube Shorts, TikTok and Instagram Reels. Each row has when it goes out (in the profile's timezone; a Short not scheduled yet shows its offset), its status (`scheduled`, `published`, `failed: <Zernio's reason>`, `skipped: <why>`, `not scheduled yet`) and its link (once the platform has one; `check` fills them in). Platforms not connected in Zernio are named once under the table instead of on every Short.
- **Manual checks:** a checklist, problems first (a platform that failed, a video not scheduled yet), then what Zernio can't do for the long video (Studio check of the title, thumbnail and go-live time, its playlist (or adding it by hand, when it went up by hand or the playlist couldn't be set), the AI disclosure, pinning the first comment, subtitles when `uploadSubtitles` is off, the end screen, Test & compare), then for each Short (Related video, the long video's link in its description, the comment to post and pin, the cover and AI label on each platform), then when to run `check` and the topic bank values.

The agent shows both as they are. Padded columns keep the table readable in a terminal too.

## What each field becomes

| Zernio                                             | Long video                                                                                                                                                           | Short                                                                                       |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `content` (YouTube description)                    | `youtube.json` › `description`                                                                                                                                       | `description` with the long video's URL                                                     |
| YouTube `title`                                    | `title` (≤ 100)                                                                                                                                                      | `title` (≤ 70, `#Shorts` in title or description)                                           |
| YouTube `visibility`                               | `public` (or `--visibility`)                                                                                                                                         | same as the long video                                                                      |
| `categoryId`, `madeForKids`                        | the same fields                                                                                                                                                      | the same fields                                                                             |
| `containsSyntheticMedia` (YouTube's AI disclosure) | `true` whenever the video uses AI (an AI voiceover or generated illustrations); `plan` refuses `false` on such a video                                               | the same rule                                                                               |
| YouTube `defaultLanguage`, `defaultAudioLanguage`  | the channel's tag for `language` (the channel's languages: `es` → `es-ES` when it lists `es-ES`), or `youtube.json`'s own `defaultLanguage` / `defaultAudioLanguage` | the same rule (TikTok and Instagram take no language)                                       |
| `tags`                                             | `tags` (≤ 500 characters together)                                                                                                                                   | `tags`                                                                                      |
| `mediaItems[0].thumbnail`                          | the first of `thumbnails` (`--thumb B` for another)                                                                                                                  | `cover` (also TikTok's and Instagram's cover)                                               |
| YouTube `firstComment`                             | `pinnedComment` (posted, **not pinned**)                                                                                                                             | none                                                                                        |
| YouTube `playlistId`                               | the video's playlist: `style.json`'s `playlist` (setup.mjs), else `youtube.json`'s `playlist.id`; `--playlist <id>` for another, `--playlist none` for none          | none (a Short never goes in a playlist)                                                     |
| `mediaItems[0].subtitles` (with `uploadSubtitles`) | `captions` (`out/video.srt`) in `language`                                                                                                                           | `captions` (`out/short.srt`), YouTube only                                                  |
| TikTok caption · AI label                          | none                                                                                                                                                                 | `tiktok.caption` · `tiktok.aiLabel` (`video_made_with_ai`), public, comments/duet/stitch on |
| Instagram caption · AI label                       | none                                                                                                                                                                 | `instagram.caption` · `instagram.aiLabel` (`isAiGenerated`), shared to the feed             |

A platform is skipped (and `plan` says why) when its account isn't connected, the Short has no caption for it, the file breaks its limits, or the post is private (Instagram has no private Reels).

## Limits `plan` checks

- YouTube: unverified channels take videos up to 15 min (`plan` warns; verify once at youtube.com/verify). Titles ≤ 100, tags ≤ 500 characters, thumbnail ≤ 2 MB (YouTube's limit, checked by `youtube-meta.mjs`), uploads ≤ 5 GB. A Short is a vertical video of 3 min or less; there's no flag.
- TikTok: 3 s to 10 min, 9:16, ≤ 4 GB. Instagram Reels: 3 s to 15 min, ≤ 300 MB.

## Playlists

The long video goes in its own playlist, set per post: `plan` takes `style.json`'s `playlist` (from `setup.mjs`: a key from the playlists, linked to a profile or set with `--set playlist=…`), else `youtube.json`'s `playlist.id`, and prints it with where it came from; `--playlist <id>` names another for one run, `--playlist none` keeps it out. A Short never goes in one.

**Never set a default playlist**, neither in Zernio (its YouTube account settings) nor in YouTube Studio's upload defaults: a default puts every upload in it, Shorts and off-topic videos included, and the skill can't take them out again. The playlist goes on each post, from the video's own setting.

If the long video went up by hand (`plan --after`) or YouTube refused the playlist, the publish summary's manual checks say to add it in Studio.

## Still done by hand (Zernio can't)

- Upload `out/video.srt` as subtitles (Studio › Subtitles), unless `uploadSubtitles` is on.
- Turn on the end screen (Studio › Editor › End screen).
- Test & compare with A/B(/C). Zernio sets one thumbnail; add the others in Studio once the video is uploaded.
- Pin the first comment (the comment's ⋮ › Pin).
- Set each Short's Related video to the long video. No API sets it.
- Add the long video to its playlist when it went up by hand or Zernio couldn't set it (the summary says).

## Analytics (channel review, SKILL.md §11)

`champions.mjs fetch` reads your numbers with the same key. Nothing is posted or changed.

- **Post metrics:** API v2, `GET https://api.zernio.com/v2/metrics/posts`. It reads every post of the profile on YouTube, TikTok and Instagram over `review.windowDays` (365; Zernio allows 366). That includes posts that didn't go through Zernio (`postId` is null for those). It returns views, likes, comments, shares, saves, engagement rate and, where the platform gives it, average watch time and completion rate.
- **A YouTube video's first 30 days:** API v2, `GET /metrics/insights` with `accountId`, `platformPostId` (the video id) and `granularity=day`. It asks for `views`, `averageViewPercentage` and `subscribersGained` per day; if Zernio refuses one of those names, it asks again with Zernio's default metrics, and a number it doesn't give stays empty. It is read for up to `review.maxDaily` (50) videos at least 33 days old, because YouTube's numbers arrive about 3 days late. `fetch` sums those days into the topic sheet's `views_30d`, `avg_view_pct_30d` and `subs_gained_30d`.
- **Not available from Zernio:** impressions click-through rate (the YouTube Analytics API doesn't expose it), and subscribers per video beyond the daily rows. For CTR, use a YouTube Studio export: `champions.mjs import <file> --kind studio`.
- **Plan:** analytics are included in Zernio's usage-based plans; older plans need the Analytics add-on (otherwise HTTP 402). Follower counts need analytics too. Reads cost no credits; rate limits apply: per team, and 120 calls an hour per account on account-level routes.
- **Errors in `fetch`:**
  - A 402 or 403 on post metrics stops with the reason.
  - On daily views:
    - a 402, or a permission error (Zernio lacks YouTube Analytics permission: reconnect the YouTube account in Zernio), keeps the post metrics and leaves the 30-day columns empty
    - a 429 does the same; it also happens when the shared YouTube quota ran out
- **The Zernio MCP** (connected in the session) can read the same post metrics: save its answer as JSON and `champions.mjs import <file> --kind zernio`.

## API versions

Every call goes to Zernio's API v2 (`https://api.zernio.com/v2`), except for posts with a subtitle track:

- **v2:** profiles, accounts, the queue's next slot, the profile's other posts (for spacing), uploads, creating, reading, editing and deleting posts, and the analytics.
- **Writes are idempotent:** every v2 write carries an `Idempotency-Key` made from the call itself. Sending the same post again, after a crash or a lost answer, gets Zernio's first answer back instead of a second post. A different body with the same video for the same account within 24 hours is refused as a duplicate (`duplicate_content`). `long` and `shorts` then stop and say to look for it in Zernio's dashboard.
- **Subtitles stay on v1:** v2 has no way to attach a subtitle file to an upload. A video or Short with `uploadSubtitles` on is uploaded and posted through v1 (`https://zernio.com/api/v1`, or `ZERNIO_API_URL`), with its track. `publish.json` records the version per post (`"api": 1` or `2`), and `check`, the description edit and `cancel` use the same one. Posts planned before this change have no `api` field and count as v1.
- **v1 support** ends on 2027-03-07. After that, v1 keeps working without support. If Zernio adds subtitles to v2, those posts move too. Until then, turn `uploadSubtitles` off to send everything through v2, and upload `out/video.srt` in Studio by hand.
- **Description edits on v2** are queued (a job): YouTube shows the long video's link in a Short's description within a few minutes.

## Errors

`PROBLEM:` lines say what to do. The common ones:

- 401: the key was rejected; replace it.
- 402: the account is paused, has no balance, or a payment failed (Zernio › Billing).
- 409 `duplicate_content`: the same video went to the same account in the last 24 hours (see API versions).
- 429: rate-limited or in a publishing cooldown; wait a few minutes.
- A platform `failed` in `check`: Zernio's error message for that platform (an expired connection, a rejected video). Fix it, then retry the post in Zernio's dashboard, or `cancel` and plan again.

If the Zernio MCP is connected in the session, it's fine for looking things up (a post's status, rescheduling, a cancelled post). Posts are always created with `zernio.mjs`, so the payload comes from `youtube.json` and the ids land in `publish.json`.
