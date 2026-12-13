# YouTube learnings

What we've learned about growing a YouTube channel, from creators' videos and our own channel reviews. The playbooks build on it; this file keeps each lesson with its source, so each one can be checked again or replaced on its own. Sources marked _ours_ are our own reasoning or rules, not data. Results from your own channel belong in its channel review (§11), not here.

## Reach: where YouTube places a video

- **An impression is a placement, not a reward.** Someone opens YouTube, the platform builds a page for that person, and a video either fits one of its spots or it doesn't. Source: [Adam Ivy, "9 Reasons YouTube Stopped Showing Your Videos"](https://www.youtube.com/watch?v=ddx5ZjEeWqk) (2026-11-27, read 2026-12-12), citing YouTube's Todd Beaupré.
- **YouTube has to know who the channel is for.** It learns this from who watches, who watches a second video and who engages. Ten uploads in ten directions means no pattern, so no audience and nowhere to place you. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - Check Studio › Audience › "Channels your audience watches": if that list has nothing to do with what you make, YouTube doesn't know who to show you to. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - Example: a client posting on AI, Upwork and paid ads was stuck for two years; cut down to Upwork only, the channel took off (almost 6,000 subscribers). Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - Start from one viewer, not a topic: who they are and which problems they want solved, then make every video for that person. Formats can change from video to video; the audience can't. Source: [Kallaway, "How I Grew from 0 to 100K Subscribers in 5 Months (Nobody Teaches This)"](https://www.youtube.com/watch?v=3y-WiiUaqb4) (2025-03-26, read 2026-12-13).
  - Topics that look close can be different audiences: science, tech, careers in science and a science vlog each serve a different viewer. People watch for what they get, not for you, so following your own interests splits the audience. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
  - Example: his storytelling video got 1 million views on his current channel; the same video on his older, mixed channel stopped at 1,700. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **Check Suggested against Browse on your last 5 videos** (Studio › a video › Reach › Traffic source). Browse is the home page of people who already know you, and its spots are few. Suggested puts you next to someone else's video, in front of strangers, and it's the only place a video reaches far past your audience. When Suggested is near zero, that's your ceiling; most small channels are probably under 20 %. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - Look at Suggested _impressions_ and its CTR too, not only Suggested views. Many Suggested impressions with a CTR near zero means YouTube does place the video but strangers don't click: a title and thumbnail problem, not a placement problem. Few Suggested impressions is the placement problem. Source: _ours_.
- **Don't link a long video from other social platforms.** Viewers arriving from a fast feed (Reels, TikTok, X) leave after 30–60 seconds, and a link skips the thumbnail, so YouTube records a short watch and no thumbnail click. He has 800k followers elsewhere and never tells them about his YouTube videos. If you must, post a screenshot of the thumbnail so people search for it on YouTube. Email is the exception: readers come from a slower medium and tend to stay. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4); his claim that YouTube judges a video only on CTR and average view duration is a simplification.
  - The same pace argument explains why Shorts viewers launch long videos poorly (see Shorts). Source: _ours_.

## Topics: go narrow while small, then widen

- **YouTube won't bet a viewer on you against a video with years of watch time behind it.** Search your topic and look at the channels behind the top 5 results: if they're all huge, someone else owns the topic for now. Answer narrower questions until you're the best answer to them: fewer searches, but better viewers. Then move up to slightly more general topics. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
- **"Small" is relative.**
  - **To the topic:** you're too small for it when 4 or more of its top 5 results come from channels with ≥ 100k subscribers, or are videos ≥ 1 year old with ≥ 100k views ("owned"); 2–3 is contested (take a sharper angle), 0–1 is open. Source: _ours_, the thresholds in [`competition.mjs`](../scripts/competition.mjs); the video only says "huge".
  - **To YouTube's picture of you:** you're still small while "Channels your audience watches" has no data or nothing to do with your topics, and Suggested is under ~20 % of views. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk) for both signals; combining them as a size test is _ours_.
  - **For titles:** what Adam Ivy gets away with at 65k subscribers he couldn't at 5–10k. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - **To viewers:** below a credibility line, people who like a title still hesitate when they see few subscribers or views. He puts it around 10,000 subscribers on YouTube, varying by niche. Most channels reach it 100–200 subscribers at a time; a few jump ahead with an outlier, and a video made far better than the channel's size suggests ("quality shock") makes one likelier. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **When to widen:** once narrow videos get steady Suggested views, returning viewers grow and the audience-watches list matches the niche, widen one step at a time to neighbouring topics, not straight to the broadest ones. Source: _ours_.

## Titles and packaging

- **Pass the stranger test.** Read your titles the way a stranger would: if they can't tell what the video is about, neither can YouTube. Title, thumbnail, description and tags are how YouTube sorts who a video belongs next to. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - Curiosity titles work better once the channel has momentum. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - How we apply it: the first two lines of the description say what the video is about and who it's for. Source: [the script playbook](script-playbook.md).
- **CTR falls as reach grows.** The first impressions go to people who know you; colder audiences click less. His biggest video has a 2 % CTR and 605k views; a weaker one opened at 9 % and settled at 4.5 % with 10k views. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - So compare CTR only between videos at similar impression counts. Source: _ours_, from the point above.
- **Title and thumbnail before the video.** The best CTRs are around 10–12 %, so 9 in 10 people who see a video never click; don't start making it until the title and thumbnail work. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
  - The title names the viewer's dream outcome or a pain point you'll solve, and complements the thumbnail instead of repeating it. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
  - At most 3 things on the thumbnail (for example a face, a couple of words, one graphic); anything small or detailed goes unseen. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
  - With a face on the thumbnail, its expression should match the feeling the title gives. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4). Faceless channels have no tested equivalent. Source: _ours_.

## Retention

- **Give something usable before 0:30.** Viewers who see early that you'll deliver are the ones who stay to the end; holding every payoff back for the end loses them. Aim for 70 % or more still watching at 0:30 (Studio › a video › Engagement, hover at 0:30; read your last 3 videos together). Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - The first 10–20 seconds confirm the click: show right away that the video is what the thumbnail promised, or it feels like bait and viewers leave. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
  - A hook that holds sets a common belief against your contrary take, aimed at a pain point the viewer has. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
  - Check every hook against the 4 S's. **Subject:** say what or who the video is about in the first sentence, so the right viewers opt in; hiding it frustrates them. **Stakes:** a reason to keep watching, usually a result they want and a hint that you have an easier, faster or cheaper way to it; the S most often missing. **Simple:** words a child would know. **Super clear:** short, active, said fast. Source: [Kallaway, "You Will Hate This, But It'll Grow Your Social Media 10x Faster"](https://www.youtube.com/watch?v=tKRDZqXgLcQ) (2026-10-29, read 2026-12-13); also [Kallaway, "The BEST & WORST Advice for Growing on Social Media"](https://www.youtube.com/watch?v=SJ0OtNuUzls) (2026-09-03, read 2026-12-13), which has "Speed" in place of "Simple".
- **No coasting middle.** Most people polish the first 10–15 seconds, then coast. Viewers leave one at a time, on a slow "ski slope". Aim for 35 % or more still watching at the 50 % mark (a little less for videos over 30 minutes, and both numbers drop past ~100k impressions). Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - How we apply it: every idea after the middle needs its own proof, a catch and a loop into the next idea. Source: [the script playbook](script-playbook.md).

## Value and proof

- **Aim for the most value per minute on the topic.** Hold each video to "the best video on this topic", meaning the most usable points per minute, with nothing held back. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **Differentiate on at least one axis:** what you say (a unique take), how you say it (distillation), or how you explain it (examples and metaphors). Don't start a channel without a guess at which one. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **Proof that you can do what you teach.** Without it, viewers have less reason to trust you and the take comes out generic. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **An idea is topic + angle + substance:** what you talk about, your take on it, and the facts, opinions or examples that back the take. When a video doesn't break through, one of the three is failing: a topic the viewer doesn't care about, a generic take, or substance that doesn't clearly support the take. Source: [Kallaway, "10x Faster"](https://www.youtube.com/watch?v=tKRDZqXgLcQ).
- **The idea beats the hook.** A great hook on a weak topic makes an average video; a great topic with an average hook can still go viral. Source: [Kallaway, "Best & Worst Advice"](https://www.youtube.com/watch?v=SJ0OtNuUzls).
- **Use data to pick the topic, not to copy the video.** Find which topics win in your niche, then bring your own angle and substance. A copy never beats the bigger original it copies, and viewers won for someone else's words leave you with nothing to offer them. Source: [Kallaway, "10x Faster"](https://www.youtube.com/watch?v=tKRDZqXgLcQ) and [Kallaway, "Best & Worst Advice"](https://www.youtube.com/watch?v=SJ0OtNuUzls).
- **The $1,000 test:** imagine each video costs $1,000 to make; if you wouldn't spend that on this one, find a sharper angle. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **Production quality still counts.** Clean audio, picture and edits hold some viewers a moment longer. Not required, but it helps a small channel. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
  - YouTube is about 40 hours a week of work across 5 roles: ideas and packaging, thumbnails, script, recording, editing. He hired one specialist per role instead of an agency. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).

## Shorts

- **Don't overpublish Shorts.** If a channel mainly does Shorts, its long videos suffer. YouTube has watched its audience consume 30 seconds at a time and has no confidence those viewers will give a long video 12 minutes. The result is a subscriber count that looks healthy on top of an audience that can't launch a long video. Build the long-form audience separately: its first few hundred viewers are worth more than most Shorts subscribers. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - How we apply it: about 3 Shorts per long video, each pointing to it. Source: [the Shorts playbook](shorts-playbook.md).

## Comments

- **Ask for comments, with a real question.** The videos that pick up the most comments usually take off fastest. Most channels get none because they never ask, and "let me know what you think" isn't a question anyone answers. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - How we apply it: one question the viewer can answer from their own experience, said once, shown on screen and repeated in the pinned comment. Source: [the script playbook](script-playbook.md) › Comment ask.

## Judging a video

- **Don't judge a video at 48 hours.** His biggest video barely moved at first, then climbed for months. Changing it early would have killed it. Source: [Adam Ivy](https://www.youtube.com/watch?v=ddx5ZjEeWqk).
  - How we apply it: under 30 days is an early read, not a laggard. Source: [the channel review playbook](champions-playbook.md).
- **Compare videos of the same age.** When comparing two groups of videos (two upload methods, two formats), use videos published in the same days, so neither group just had more time. Source: _ours_.
- **Split volume from reaction.** For Shorts, views ≈ times shown in the feed × share who stayed to watch. If two groups have the same "stayed to watch" and average % viewed but different views, the difference is in how often YouTube showed them, not in how viewers reacted. Source: _ours_.

## Expectations

- **Plan for about 50 videos before traction:** one a week for 12 months, never missing a week, with one improvement per video. At two a month it takes two years. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **Plan for no outliers.** If one comes, work out what made it so you can repeat it. His were his 5th and 6th videos on the channel, after about 300 earlier videos (long and Shorts). Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).
- **Expect about 10,000 subscribers after 12 months and next to no AdSense.** He makes about $3k a month from 400k monthly views; the value is in leads for a business. Source: [Kallaway](https://www.youtube.com/watch?v=3y-WiiUaqb4).

## Tools and how to read the numbers

- **Zernio: `isExternal` doesn't tell you how a post was uploaded.** Zernio's analytics list every post on the channel with `isExternal: true`, including posts Zernio made. Use `latePostId` instead (non-null = posted through Zernio), or match `platformPostId` against `GET /api/v1/posts`. Source: Zernio API `GET https://zernio.com/api/v1/analytics?platform=youtube`, read 2026-12-12.
- **Zernio doesn't set a cover for YouTube Shorts**; an upload from the YouTube app lets you pick one. Source: [the Zernio reference](zernio.md) (the manual checks list the cover for each Short).
- **Studio Advanced mode takes URL parameters.** For one video's traffic sources: `studio.youtube.com/video/<id>/analytics/tab-overview/period-default/explore?entity_type=VIDEO&entity_id=<id>&time_period=lifetime&explore_type=TABLE_AND_CHART&metric=VIEWS&t_metrics=VIEWS&t_metrics=VIDEO_THUMBNAIL_IMPRESSIONS&t_metrics=VIDEO_THUMBNAIL_IMPRESSIONS_VTR&dimension=TRAFFIC_SOURCE_TYPE`. For every video at once, use `entity_type=CHANNEL&entity_id=<channel id>&dimension=VIDEO` (50 rows a page). Source: _ours_, used in Studio on 2026-12-12.

## Open questions

- **Do Shorts posted through a scheduler (the YouTube API) get less feed exposure than Shorts uploaded from Studio or the app?** Creators claim it; nobody we know has checked. One channel so far shows a gap, with other differences mixed in. Source: none for the general claim.
- **Do hashtags in a Short's title matter?** Unknown. Source: none yet.
