# Shorts playbook: 3 Shorts from a long video

A Short is a **standalone retelling of one moment** from a long video, not a clip cut out of it: a new 30–45 s script, re-rendered at 1080×1920 by the same `render-video.mjs`, in the same look and voice, with burned-in captions. The long video stays the product; each Short is a door into it.

Keep it that way. A channel whose uploads and new subscribers come mostly from Shorts teaches YouTube that its audience watches 30 seconds at a time, so YouTube has no reason to think those viewers will give a long video 12 minutes, and the long videos get little Browse or Suggested reach. Three Shorts per long video, each pointing at it, is the balance this skill keeps; the channel review (§11) flags a channel that has tipped the other way.

## Picking the moments

Propose 5, the user picks 3. A good moment:

- **stands alone**: it makes sense to someone who has never seen the long video (no "as we saw", no "idea 3");
- **has a turn**: a question and its surprising answer, a myth and the fact, a before/after number, a mistake and the fix;
- **is a test or a surprise, not a tour**: someone tried something and it went wrong or right ("I asked an agent to count a file that didn't exist"), or a concrete claim that goes against what people assume ("the AI you use can't open a single file"). A product announcement or a how-to step makes a weak Short;
- **has one picture**: a scene, a number or a chat that tells it without the voice;
- **pays off in under a minute**: one idea, one proof. A five-step process is a long video, not a Short.

Good sources, in order: the hook's paradox, each idea's wow line (`> TONE surprise`), a surprising number (`number` slide), the honest catch (`serious`), a before/after. Avoid the intro, the summary and anything that needs a demo to land.

Spread the 3 picks: different ideas, different openings (a question, a number, a bold claim), so the three Shorts don't feel like the same video.

## Structure

```markdown
## [HOOK]

> SLIDE {"layout":"word","text":"Generic.","theme":"dark"}

> TONE intrigue
> Why does AI give you a different script every single time?

## [PAYOFF]

> SLIDE {…}
> …3–6 slides: the answer, the one proof, the takeaway…

## [LOOP]

> SLIDE {"layout":"statement","text":"Full video\nlinked above.","highlight":"linked above"}

And next time you ask, the answer isn't generic. Full video linked above.
```

- **[HOOK]**: one spoken line, ≤ 12 words, on a slide that already shows the tension. The scroll decides in 2–3 s: no greeting, no channel name, no "in this video". Open on the question or the claim itself. It passes the hook check (script playbook › The hook check) in that one line: it names the topic (a curiosity line with no topic, "this changed everything", isn't a hook), every word is plain, it speaks to "you" or to a pain they have, and it opens a gap between what they believe and what the Short shows ("The cable between your apps and your AI… is you.").
- **[PAYOFF]**: retold, not copied. Cut every reference to the rest of the video. One idea, one proof, one takeaway. A slide every 3–5 s (pace 4–5). With `"commentAsk": "on"`, its last line is the comment ask (`> COMMENT` before it, ≤ 10 words, on screen as an `over` card; script playbook › Comment ask).
- **[LOOP]**: a last line that runs back into the first (the viewer rewatches, which counts) or sends them to the long video. Never "subscribe": the Shorts player has its own button.
- **Length**: 30–45 s spoken, about 40 s at best (≈ 90–140 words at 185 wpm). On a Spanish AI channel's first 46 Shorts (December 2026), 38–42 s ones had a median of 199 views, 43 s and longer 78. YouTube takes up to 3 min, but past 60 s a Short stops looping and is shown less. `script-stats.mjs` warns outside 20–50 s and fails past 180 s.
- **Tones**: the hook gets `intrigue` or `suspense`, the payoff its `surprise`; one or two tones per Short.

## The frame (1080×1920)

The renderer handles the layout; what you control is what goes on each slide.

- **Safe zone**: slide text sits between y ≈ 230 and y ≈ 1220, x 90–960. Above it is the Shorts top bar, to the right the like/comment/share buttons, below the captions and then the title and channel overlay.
- **Captions** sit in the band y ≈ 1270–1440, 2–4 words at a time, white with an outline in the theme's ink, in the look's display font. `"captions": "karaoke"` shows them word by word (the spoken word in the accent colour, `**emphasis**` boxed), as the long video does when it has them; `"captions": "off"` (or `false`) turns them off (for a Short that is only words on slides). Video playbook › Captions.
- **Overlays and pins** (`over`, `pin`; video playbook › Overlays and pins) work as in the long video: they sit inside the safe column, pins under the top bar or just above the captions band, and overlays keep clear of the pins. A Short copies the long video's `sfx` and `music` with its `style.json`; change them there.
- **Listicle motion** (each its own choice): open on a `grid` (3 columns, up to 24 cards) whose `focus` pulls the ones that matter forward at the word that names them (`focusAt`); pin a `steps` row by hand over the payoff (`"steps": "auto"` only counts a long video's ideas); compare with a `versus` (the two sides stack). With `"sidekick"` on, the character stands in a corner of the safe column (above the captions band, clear of the buttons) and reacts on the punchlines (`react`). `"captions": "pill"` pops each word in an accent pill.
- **Text layouts** (`statement`, `word`, `number`, `point`, `points`, `quote`, `chat`, `image`, `doodle`, `grid`, `versus`) use the full column, a quarter bigger than in 16:9. Keep `points` to 3 and statements to two short lines.
- **Pictures** (`scene`, `illustration`, `flow`) keep their 1920×1080 drawing, scaled into a band under the text: by default 0.8× (the middle ~70 % shows), `"focus": <x>` (in the 1920 frame) centres another spot, `"fit": true` shows the whole picture smaller. A scene's `text` goes on a plate above the picture, and the cast stands as if there were no text.
- **Product screens** (`screen`, `mock`) use the full column: the frame becomes a portrait crop of the screenshot (about 4:5) instead of a thin strip, centred on the picture or on `focus` (a target name). Zoom in on what the voice names from the first or second slide: a whole desktop page is unreadable on a phone.
- **Hard to read on a phone**: `table`, `doc`, `fields`, `flow` (the renderer warns). Turn a table into a `number` or a `chat`, a doc into a `quote` of its one line.
- **Not in a Short**: chapter cards, `subscribe`, `end`, the label, the logo and the progress bar (YouTube draws its own).
- **The first frame** is what people see when the Short starts playing in the feed: make slide 1 readable on its own. The cover (below) is a separate picture.

## Cover

A cover is the Short's thumbnail: what sells the click on the Shorts shelf, in a channel's Shorts tab and in TikTok and Instagram profile grids, where nothing plays yet. It's a separate 1080×1920 picture, rendered by `render-thumbnails.mjs` from `cover/spec.json` with `"format": "short"`, in the same look as the Short. Everything in the thumbnail playbook applies (angles, ≤ 4 words, one highlight, words and picture pulling the same way); what changes:

- **The angle comes from the Short's hook**, not from the long video's thumbnails: the Short has its own promise. Draft one headline per angle, then A and B from different angles. The user picks one: YouTube has no Test & compare for Shorts.
- **Headline on top, picture under it.** Layouts: `bold` (headline + mascot, photo or doodle under it), `question`, `title`, `mood` (over a full-height scene), `card` (the white card over the picture) and `generated` (a set-up + punchline over a tall picture from the OpenAI Image API). `chat` and `versus` don't read at phone-cover size, and the renderer refuses them.
- **A generated C with an OpenAI key.** When the Short's `style.json` has `"generatedThumbs": true`, add variant C as `generated` next to A and B (thumbnail playbook › Vertical covers): `gen-images.mjs <the Short's folder> --thumbs` makes its 864×1536 picture (`cover/gen/<hash>.png`, one high-quality picture per Short), with the top 45% left empty for the headline and the subject between 45% and 80% of the height. Aim for ≤ 10 words (15 max), the punchline highlighted.
- **Safe zone**: text in x 60–1020, y 240–1540. Profile grids crop the cover to its middle 3:4 (y 240–1680) and the Shorts shelf writes the title over the bottom ~380 px, so the bottom band is picture only. The renderer fails a cover whose text leaves the zone.
- **Scenes**: the 16:9 scene fills the tall frame, so only its middle ~600 px (of 1920) show. The cast stands close together in the middle; `"focus": <x>` in `scene` centres the crop on another spot. One character reads best; two or three get small.
- **Check `compare.png`**: each cover on the shelf (with the title over it), in the 3:4 grid crop and at 120 px. Read the headline at the smallest size.
- Once approved: `render-thumbnails.mjs …/cover/spec.json --pick <A|B|C>` copies it to `cover/cover.png`.

## Packaging

`youtube.json` in the Short's folder, checked by `youtube-meta.mjs` (it sees `"format": "short"` in `style.json`):

- `title` ≤ 70 characters, not the long video's title, written as one of these, best first: a first-person test or confession ("I asked an AI agent to count a file that didn't exist", "My skill is 37,000 words and Claude reads 454"), a surprising concrete claim ("The AI you use can't open a single file"), or an order to stop ("Stop asking AI for five posts"). Not a question, not a feature announcement ("Claude now turns chats into desktop apps"), not a how-to label ("Your first app with Claude, no code"). A first-person title only when the Short shows a test that was really run. On the same channel's Shorts, first-person titles had a median of 315 views against 91 for the rest, and question titles and feature announcements sat at the bottom. Sell as hard as the video's click-bait level says (the Short's `style.json` carries it; script playbook › Titles);
- `description`: 1–2 lines, the long video's URL, `#Shorts` and 2–3 topic hashtags;
- `longVideo`: the long video's URL; set it as the Short's **Related video** in Studio (no API sets it);
- `cover`: `cover/cover.png`, the approved cover (below);
- `tags`, `language`, `containsSyntheticMedia`, `madeForKids` as for the long video;
- `pinnedComment` and `pinnedCommentType`: a `question` or `vote` about the Short's moment, with no link (links in Shorts comments aren't clickable; the Related video sends people to the long video). Script playbook › Pinned comment;
- `instagram.caption` and `tiktok.caption`: the captions for the same MP4 on Instagram Reels and TikTok, and `instagram.aiLabel` / `tiktok.aiLabel`: whether to turn on that app's AI label (below);
- no chapters, no A/B thumbnails.

`youtube.md` is the readable version, with an **Instagram Reels** and a **TikTok** section under the YouTube one, so each caption can be copied as it is.

Publish after the long video, a few days apart, and add each Short's URL to the topic sheet row's `related_links`.

## Instagram Reels and TikTok

The same `out/short.mp4` and `cover/cover.png` go to Reels and TikTok, but not the YouTube description: its `#Shorts` belongs to YouTube, and its link can't be clicked in either app. Each platform gets its own caption, in the Short's language, written as the exact text to paste with the hashtags at the end.

Both captions:

- **Line 1 is the hook**, reworded for reading: the Short's `[HOOK]` question or claim, not the YouTube title. Reels shows about 125 characters before "more", and TikTok shows less.
- **Search words in the text.** People search both apps the way they search Google, so put the long video's main search phrase (from the brief or the topic sheet row) in the first two lines, in plain words.
- **No links, no `#Shorts`.** Send people to the full video by naming the YouTube channel (`@handle` from `channel/channel.md`): "Full video on YouTube: @handle".
- **3–5 topic hashtags**: one broad (`#ai`, `#inteligenciaartificial`) and the rest niche (`#promptengineering`, `#chatgpttips`), in the Short's language (a Spanish Short can add one English hashtag). No `#fyp`, `#foryou`, `#viral` or `#parati`: they say nothing about the topic.
- **The AI label** (`instagram.aiLabel`, `tiktok.aiLabel`): **`true` whenever the Short has an AI voiceover**, which is every Short this skill renders (all but `"format": "presenter"`). The apps' rules aren't YouTube's: Meta requires its "AI info" label on realistic-sounding AI audio (its own example is a Reel narrated by an AI voice), and TikTok asks for "AI-generated content" on realistic AI audio or video and can add its own label, which can't be removed. YouTube's `containsSyntheticMedia` is `true` for the same Shorts (the AI voiceover), so all three platforms disclose it. `youtube-meta.mjs` warns when the field is missing and fails `instagram.aiLabel: false` on a Short with an AI voice. The rules change: check each app's label options when you upload.

**Instagram Reels** (`instagram.caption`): 2–4 short lines, ≤ 2,200 characters, **at most 5 hashtags** (Instagram's limit). Ask for a save or a send ("Save this for your next prompt", "Send this to someone who still…"): Reels weighs saves and sends more than likes.

**TikTok** (`tiktok.caption`): TikTok has no separate title for a video: the caption is the title, and its first line is what shows under the video. Up to 4,000 characters, but write **250–450**, in 3–5 short lines, with emojis. That's what the niche's best posts do: in a December 2026 sample of the 60 most-viewed posts from AI-tips accounts in English and Spanish, captions ran a median 287 characters (middle half 164–438) over about 4 lines, and the very long ones (1,000+) went with weaker views.

- **Line 1 is the title**: 40–70 characters, at the video's click-bait level (a plain statement of the topic at 0–1, a claim with a number or a curiosity gap from 2; script playbook › Titles), with one emoji at its start or end (🤯 💸 👀).
- **Lines 2–3**: the search phrase in a sentence with the concrete fact the Short proves (the number, the setting, the mistake). A list of 3 or more things can take emoji bullets (🔹, 1️⃣ 2️⃣ 3️⃣); fewer stay a sentence.
- **The asks**: save it (📌) and a question to answer in a comment (👇). Comments and saves push a TikTok further than anything else.
- **Emojis**: 1–3 in English, 2–4 in Spanish (Spanish captions in the sample used them far more: 82% did, against 37% in English). On line 1, the asks and list bullets only; never one per word.
- Then the channel line and 3–5 hashtags in the Short's language.

```json
"instagram": {
  "caption": "Why does AI give you a different answer every time?\n\nIt isn't broken: it picks every word with a roll of the dice, and you can turn that down.\n\nSave this for your next prompt. Full video on YouTube: @handle\n\n#ai #chatgpt #promptengineering #aitips #llm",
  "aiLabel": true
},
"tiktok": {
  "caption": "ChatGPT gives you a different answer every time 🎲\n\nIt picks every word with a roll of the dice, and one setting (temperature) turns that down: same prompt, same answer.\n\nSave this for your next prompt 📌 Did you ever get the same answer twice? 👇\n\nFull video on YouTube: @handle\n\n#ai #chatgpt #promptengineering #aitips",
  "aiLabel": true
}
```

`youtube-meta.mjs` checks both: length, the hashtag count (more than 5 on Reels fails), a first line past 125 characters, links, `#Shorts`, empty hashtags and the AI label. On TikTok it also warns on a caption under 200 or over 600 characters, a first line over ~90, no emoji (fewer than 2 in Spanish) and an emoji pile-up.
