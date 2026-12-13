// scripts/zernio.mjs: the publish summary printed after an upload (a table of every resource with its link, then
// the manual checks). `summary` reads publish.json only; `check` runs against a stubbed fetch
// (tests/fixtures/fetch-stub.mjs), so nothing reaches Zernio.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { read, readJson, run, tmpProject, write } from './helpers.mjs'

const LONG_URL = 'https://www.youtube.com/watch?v=long123'

/** A video folder after `long` and `shorts`: the long video scheduled, two Shorts, one TikTok post failed. */
function published() {
  return {
    'faceless-youtube.config.json': {},
    'video/style.json': { voice: 'af_heart', format: 'faceless' },
    'video/youtube.json': {
      title: 'How LLMs read | a prompt',
      description: 'd',
      pinnedComment: 'Which tip will you try first?',
      thumbnails: ['thumbs/thumb-A.png', 'thumbs/thumb-B.png'],
      containsSyntheticMedia: true
    },
    'video/shorts/1-tokens/youtube.json': {
      title: 'Tokens are not words',
      pinnedComment: 'Did you know this?',
      tiktok: { caption: 'c', aiLabel: true }
    },
    'video/shorts/2-context/youtube.json': { title: 'The context window, fast' },
    'video/publish.json': {
      version: 1,
      via: 'zernio',
      profileId: 'p1',
      profileName: 'My channel',
      timezone: 'Europe/Madrid',
      long: {
        folder: '.',
        mode: 'at',
        date: '2030-01-10',
        time: '18:00',
        tz: 'Europe/Madrid',
        visibility: 'public',
        title: 'How LLMs read | a prompt',
        thumbnail: 'thumbs/thumb-A.png',
        subtitles: null,
        firstComment: true,
        accounts: { youtube: 'yt1' },
        postId: 'post-long',
        status: 'scheduled',
        platformStatus: { youtube: 'pending' },
        urls: { youtube: LONG_URL }
      },
      shorts: [
        {
          n: 1,
          folder: 'shorts/1-tokens',
          title: 'Tokens are not words',
          offset: '+2d',
          days: 2,
          date: '2030-01-12',
          time: '18:00',
          accounts: { youtube: 'yt1', tiktok: 'tt1' },
          skipped: ['instagram: not connected'],
          postId: 'post-s1',
          status: 'partial',
          platformStatus: { youtube: 'pending', tiktok: 'failed: video too short' },
          urls: {},
          linked: true
        },
        {
          n: 2,
          folder: 'shorts/2-context',
          title: 'The context window, fast',
          offset: '+4d',
          days: 4,
          accounts: { youtube: 'yt1' },
          skipped: ['tiktok: no tiktok.caption in youtube.json', 'instagram: not connected'],
          postId: null
        }
      ],
      uploads: {}
    }
  }
}

describe('zernio.mjs summary', () => {
  test('a table row per resource and platform, with when, status and link', (t) => {
    const dir = tmpProject(published(), t)
    const r = run('zernio.mjs', ['summary', 'video'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const rows = r.stdout
      .split('\n')
      .filter((l) => l.startsWith('| ') && !l.startsWith('| Resource'))
    assert.equal(rows.length, 5, r.stdout)
    assert.match(
      rows[0],
      /Long video: How LLMs read \\\| a prompt +\| YouTube +\| 2030-01-10 18:00 +\| scheduled +\| https:\/\/www\.youtube\.com\/watch\?v=long123/
    )
    assert.match(
      rows[1],
      /Short 1: Tokens are not words +\| YouTube Shorts +\| 2030-01-12 18:00 +\| partial +\| —/
    )
    assert.match(rows[2], /Short 1: .* \| TikTok +\| .* \| failed: video too short/)
    assert.match(
      rows[3],
      /Short 2: .* \| YouTube Shorts +\| \+4d after the long video \| not scheduled yet/
    )
    assert.match(
      rows[4],
      /Short 2: .* \| TikTok +\| — +\| skipped: no tiktok\.caption in youtube\.json/
    )
    assert.match(r.stdout, /Not connected in Zernio, so not posted there: Instagram Reels\./)
    // every row has the same width: the table reads well raw too
    assert.equal(new Set(rows.map((l) => l.length)).size, 1)
  })

  test('the manual checks: problems first, then Studio, the Shorts and the topic bank', (t) => {
    const dir = tmpProject(published(), t)
    const r = run('zernio.mjs', ['summary', 'video'], { cwd: dir })
    const todo = r.stdout
      .split('### Manual checks')[1]
      .split('\n')
      .filter((l) => l.startsWith('- [ ] '))
    assert.match(todo[0], /\*\*Short 1\*\* failed on TikTok \(video too short\)/)
    const all = todo.join('\n')
    assert.match(all, /pin the first comment .*"Which tip will you try first\?"/)
    assert.match(all, /Studio › Subtitles: upload `out\/video\.srt`/)
    assert.match(all, /End screen/)
    assert.match(all, /Test & compare: add the thumbnails \(A \/ B\)/)
    assert.match(all, /"Altered or synthetic content" says Yes/)
    assert.match(all, /\*\*Short 2\*\* not scheduled yet: `zernio\.mjs plan video`/)
    assert.match(
      all,
      /\*\*Short 1\*\* · Studio › the Short › Related video: the long video \(https:/
    )
    assert.match(
      all,
      /\*\*Short 1\*\* · post and pin the comment on YouTube and TikTok: "Did you know this\?"/
    )
    assert.match(all, /and that TikTok.s "AI-generated content" label is on/)
    assert.match(all, /After 2030-01-12 18:00 \(Europe\/Madrid\): `zernio\.mjs check video`/)
    assert.match(todo.at(-1), /Topic bank row: status `scheduled`, youtube_url https:/)
  })

  test('saved as publish-summary.md; --json gives rows, notes, todo and the topic values', (t) => {
    const dir = tmpProject(published(), t)
    const r = run('zernio.mjs', ['summary', 'video', '--json'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const j = r.json()
    assert.equal(j.rows.length, 5)
    assert.equal(j.rows[0].link, LONG_URL)
    assert.ok(j.todo.length > 5)
    assert.equal(j.topic.status, 'scheduled')
    assert.match(read(dir, 'video/publish-summary.md'), /## Publish summary: How LLMs read/)
  })

  test('works without a key and calls nobody', (t) => {
    const dir = tmpProject(published(), t)
    const log = join(dir, 'fetch.log')
    writeFileSync(log, '')
    const r = run('zernio.mjs', ['summary', 'video'], {
      cwd: dir,
      stub: true,
      env: { FETCH_LOG: log }
    })
    assert.equal(r.code, 0, r.stderr)
    assert.equal(readFileSync(log, 'utf8'), '')
  })

  test('no publish.json: says nothing was planned (exit 2)', (t) => {
    const dir = tmpProject({ 'video/youtube.json': {} }, t)
    const r = run('zernio.mjs', ['summary', 'video'], { cwd: dir })
    assert.equal(r.code, 2)
    assert.match(r.stderr, /PROBLEM: no publish\.json/)
  })
})

describe('zernio.mjs check', () => {
  test('refreshes the posts, then prints the summary with the live links', (t) => {
    const files = published()
    files['video/publish.json'].shorts.pop()
    const dir = tmpProject(files, t)
    const post = (id, platforms) => ({ post: { _id: id, status: 'published', platforms } })
    const rules = [
      [
        '/posts/post-long',
        200,
        post('post-long', [{ platform: 'youtube', status: 'published', platformPostUrl: LONG_URL }])
      ],
      [
        '/posts/post-s1',
        200,
        post('post-s1', [
          {
            platform: 'youtube',
            status: 'published',
            platformPostUrl: 'https://youtube.com/shorts/s1'
          },
          {
            platform: 'tiktok',
            status: 'published',
            platformPostUrl: 'https://www.tiktok.com/@me/video/1'
          }
        ])
      ]
    ]
    const r = run('zernio.mjs', ['check', 'video'], {
      cwd: dir,
      stub: true,
      env: { ZERNIO_API_KEY: 'test-key', FETCH_STUB: JSON.stringify(rules) }
    })
    assert.equal(r.code, 0, r.stderr)
    assert.match(
      r.stdout,
      /\| YouTube Shorts +\| 2030-01-12 18:00 +\| published +\| https:\/\/youtube\.com\/shorts\/s1/
    )
    assert.match(
      r.stdout,
      /\| TikTok +\| .* \| published +\| https:\/\/www\.tiktok\.com\/@me\/video\/1/
    )
    assert.doesNotMatch(r.stdout, /failed/)
    assert.match(r.stdout, /Topic bank row: status `published`/)
    assert.match(r.stdout, /topic bank: status published · youtube_url https:/)
  })
})

/** A video planned with Zernio but not sent yet, in a channel that publishes in `languages`. */
function planned(languages, yt = {}) {
  return {
    'faceless-youtube.config.json': { identity: { language: 'en', languages } },
    'video/style.json': { voice: 'af_heart', language: 'es' },
    'video/out/video.mp4': 'not a real video',
    'video/youtube.json': { title: 'Cómo leen los LLM', description: 'd', language: 'es', ...yt },
    'video/shorts/1-tokens/out/short.mp4': 'not a real video',
    'video/shorts/1-tokens/youtube.json': { title: 'Tokens', description: 'd', language: 'es' },
    'video/publish.json': {
      version: 1,
      via: 'zernio',
      profileId: 'p1',
      timezone: 'Europe/Madrid',
      long: {
        folder: '.',
        mode: 'at',
        date: '2030-01-10',
        time: '18:00',
        visibility: 'public',
        title: 'Cómo leen los LLM',
        thumbnail: null,
        subtitles: null,
        firstComment: false,
        accounts: { youtube: 'yt1' },
        postId: null,
        urls: {}
      },
      shorts: [
        {
          n: 1,
          folder: 'shorts/1-tokens',
          title: 'Tokens',
          days: 2,
          time: null,
          cover: null,
          subtitles: null,
          accounts: { youtube: 'yt1' },
          skipped: [],
          postId: null
        }
      ],
      uploads: {}
    }
  }
}
const youtubeData = (body) => body.platforms.find((p) => p.platform === 'youtube').platformOptions

describe('zernio.mjs: the video language on YouTube', () => {
  test("the long video gets the channel's tag for its language", (t) => {
    const dir = tmpProject(planned(['en-US', 'es-ES']), t)
    const r = run('zernio.mjs', ['long', 'video', '--dry-run'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const psd = youtubeData(r.json())
    assert.equal(psd.defaultLanguage, 'es-ES')
    assert.equal(psd.defaultAudioLanguage, 'es-ES')
  })

  test("youtube.json's own defaultLanguage wins (an English title on a Spanish video)", (t) => {
    const dir = tmpProject(planned(['en', 'es'], { defaultLanguage: 'en' }), t)
    const psd = youtubeData(run('zernio.mjs', ['long', 'video', '--dry-run'], { cwd: dir }).json())
    assert.equal(psd.defaultLanguage, 'en')
    assert.equal(psd.defaultAudioLanguage, 'es')
  })

  test('a Short on YouTube gets it too', (t) => {
    const files = planned(['es-419'])
    Object.assign(files['video/publish.json'].long, {
      postId: 'post-long',
      urls: { youtube: 'https://www.youtube.com/watch?v=x' }
    })
    const dir = tmpProject(files, t)
    const r = run('zernio.mjs', ['shorts', 'video', '--dry-run'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const body = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')))
    assert.equal(youtubeData(body).defaultAudioLanguage, 'es-419')
  })

  test('the summary asks to check the language in Studio', (t) => {
    const files = published()
    files['faceless-youtube.config.json'] = { identity: { languages: ['en-US'] } }
    files['video/youtube.json'].language = 'en'
    const dir = tmpProject(files, t)
    const r = run('zernio.mjs', ['summary', 'video'], { cwd: dir })
    assert.match(
      r.stdout,
      /Studio › Details › Language: video language en-US, title and description language en-US/
    )
  })
})

describe('style.mjs: channel languages', async () => {
  const S = await import('../scripts/style.mjs')
  test('youtubeLanguage: exact tag, then the same language, else the code itself', () => {
    assert.equal(S.youtubeLanguage('es', ['en-US', 'es-ES']), 'es-ES')
    assert.equal(S.youtubeLanguage('es-419', ['es-ES', 'es-419']), 'es-419')
    assert.equal(S.youtubeLanguage('fr', ['en-US']), 'fr')
    assert.equal(S.youtubeLanguage(null, ['en-US', 'es-ES']), 'en-US')
    assert.equal(S.youtubeLanguage(null, []), null)
  })

  test("channelLanguages: the config's identity.languages, else channel.md's row, else identity.language", (t) => {
    const a = tmpProject(
      { 'faceless-youtube.config.json': { identity: { languages: ['en-US', 'es-ES'] } } },
      t
    )
    assert.deepEqual(S.channelLanguages(a), ['en-US', 'es-ES'])
    const b = tmpProject(
      {
        'faceless-youtube.config.json': { identity: { language: 'pt' } },
        'channel/channel.md':
          '| Field | Value |\n| --- | --- |\n| YouTube languages | `pt-BR, en` (note) |\n'
      },
      t
    )
    assert.deepEqual(S.channelLanguages(b), ['pt-BR', 'en'])
    const c = tmpProject({ 'faceless-youtube.config.json': { identity: { language: 'pt' } } }, t)
    assert.deepEqual(S.channelLanguages(c), ['pt'])
  })
})

describe('zernio.mjs on API v2', () => {
  const V1 = 'zernio.com/api/v1'
  const V2 = 'api.zernio.com/v2'
  const calls = (dir) =>
    read(dir, 'fetch.log')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
  /** planned() with a thumbnail, a cover, and the Short on TikTok and Instagram too. */
  function full(t, { subtitles = false } = {}) {
    const files = planned(['en'])
    const pub = files['video/publish.json']
    pub.long.thumbnail = 'thumbs/thumb-A.png'
    files['video/thumbs/thumb-A.png'] = 'png'
    files['video/shorts/1-tokens/cover.png'] = 'png'
    Object.assign(pub.shorts[0], {
      cover: 'cover.png',
      accounts: { youtube: 'yt1', tiktok: 'tt1', instagram: 'ig1' }
    })
    Object.assign(files['video/shorts/1-tokens/youtube.json'], {
      tiktok: { caption: 'TikTok caption', aiLabel: true },
      instagram: { caption: 'Reels caption', aiLabel: true }
    })
    if (subtitles) {
      pub.long.subtitles = { file: 'out/video.srt', language: 'es' }
      files['video/out/video.srt'] = '1\n00:00:00,000 --> 00:00:01,000\nHola\n'
    }
    return tmpProject(files, t)
  }

  test('a long video without subtitles goes as a v2 body: platformOptions with thumbnailUrl, nothing v1', (t) => {
    const dir = full(t)
    const r = run('zernio.mjs', ['long', 'video', '--dry-run'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const body = r.json()
    const yt = body.platforms[0]
    assert.equal(yt.platformSpecificData, undefined)
    assert.equal(yt.platformOptions.thumbnailUrl, '<upload thumb-A.png>')
    assert.equal(yt.platformOptions.title, 'Cómo leen los LLM')
    assert.deepEqual(Object.keys(body.mediaItems[0]).sort(), ['type', 'url'])
    assert.equal(body.scheduledFor, '2030-01-10T18:00:00')
    assert.equal(body.timezone, 'Europe/Madrid')
  })

  test('a Short on TikTok and Instagram: camelCase TikTok options and both covers as thumbnailUrl', (t) => {
    const files = full(t)
    const pub = JSON.parse(read(files, 'video/publish.json'))
    Object.assign(pub.long, { postId: 'post-long', api: 2, urls: { youtube: LONG_URL } })
    write(files, 'video/publish.json', pub)
    const r = run('zernio.mjs', ['shorts', 'video', '--dry-run', '--no-spacing'], { cwd: files })
    assert.equal(r.code, 0, r.stderr)
    const body = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')))
    const by = Object.fromEntries(body.platforms.map((p) => [p.platform, p.platformOptions]))
    assert.deepEqual(by.tiktok, {
      privacyLevel: 'PUBLIC_TO_EVERYONE',
      allowComment: true,
      allowDuet: true,
      allowStitch: true,
      contentPreviewConfirmed: true,
      expressConsentGiven: true,
      videoMadeWithAi: true,
      thumbnailUrl: '<upload cover.png>'
    })
    assert.deepEqual(by.instagram, {
      shareToFeed: true,
      isAiGenerated: true,
      thumbnailUrl: '<upload cover.png>'
    })
    assert.equal(by.youtube.thumbnailUrl, '<upload cover.png>')
  })

  test('a long video with subtitles stays on v1 (v2 has no subtitle track)', (t) => {
    const dir = full(t, { subtitles: true })
    const r = run('zernio.mjs', ['long', 'video', '--dry-run'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const body = r.json()
    assert.ok(body.platforms[0].platformSpecificData)
    assert.equal(body.mediaItems[0].subtitles[0].url, '<upload video.srt>')
  })

  test('long --confirm: v2 upload (start, PUT, complete), then the post with an Idempotency-Key', (t) => {
    const dir = full(t)
    const log = join(dir, 'fetch.log')
    const created = {
      id: 'post-v2',
      status: 'scheduled',
      scheduledFor: '2030-01-10T17:00:00.000Z',
      platforms: [
        {
          id: 'leg1',
          platform: 'youtube',
          status: 'scheduled',
          platformPostId: null,
          platformPostUrl: null,
          error: null
        }
      ]
    }
    const rules = [
      ['/complete', 200, { id: 'up1', url: 'https://cdn.test/file', status: 'completed' }],
      [
        `${V2}/media/uploads`,
        201,
        {
          id: 'up1',
          uploadUrl: 'https://storage.test/put',
          url: 'https://cdn.test/file',
          expiresIn: 600
        }
      ],
      ['storage.test/put', 200, {}],
      [`${V2}/posts`, 201, created]
    ]
    const r = run('zernio.mjs', ['long', 'video', '--confirm', '--wait', '0'], {
      cwd: dir,
      stub: true,
      env: { ZERNIO_API_KEY: 'k', FETCH_STUB: JSON.stringify(rules), FETCH_LOG: log }
    })
    assert.equal(r.code, 0, r.stderr)
    const L = readJson(dir, 'video/publish.json').long
    assert.equal(L.postId, 'post-v2')
    assert.equal(L.api, 2)
    assert.equal(L.status, 'scheduled')
    const log1 = calls(dir)
    assert.ok(
      log1.every((c) => !c.url.includes(V1)),
      'nothing on v1'
    )
    const post = log1.find((c) => c.url.endsWith(`${V2}/posts`))
    assert.match(post.headers['idempotency-key'], /^faceless-[0-9a-f]{40}$/)
    assert.equal(
      log1.filter((c) => c.url.includes('/complete')).length,
      2,
      'video and thumbnail confirmed'
    )
  })

  test('check reads a post made before v2 on v1 and a v2 one on v2; a v2 failure is shown', (t) => {
    const files = published()
    files['video/publish.json'].shorts[0].api = 2
    const dir = tmpProject(files, t)
    const log = join(dir, 'fetch.log')
    const rules = [
      [
        `${V1}/posts/post-long`,
        200,
        {
          post: {
            _id: 'post-long',
            status: 'scheduled',
            platforms: [{ platform: 'youtube', status: 'scheduled', platformPostUrl: LONG_URL }]
          }
        }
      ],
      [
        `${V2}/posts/post-s1`,
        200,
        {
          id: 'post-s1',
          status: 'partial',
          platforms: [
            { platform: 'youtube', status: 'scheduled', platformPostUrl: null, error: null },
            {
              platform: 'tiktok',
              status: 'failed',
              platformPostUrl: null,
              error: { message: 'video too short', category: null, source: null }
            }
          ]
        }
      ]
    ]
    const r = run('zernio.mjs', ['check', 'video'], {
      cwd: dir,
      stub: true,
      env: { ZERNIO_API_KEY: 'k', FETCH_STUB: JSON.stringify(rules), FETCH_LOG: log }
    })
    assert.equal(r.code, 2, 'a failed platform is a problem to report')
    assert.match(r.stderr, /PROBLEM: Short 1 tiktok: video too short/)
    const urls = calls(dir).map((c) => c.url)
    assert.ok(urls.some((u) => u.includes(`${V1}/posts/post-long`)))
    assert.ok(urls.some((u) => u.includes(`${V2}/posts/post-s1`)))
    const s1 = readJson(dir, 'video/publish.json').shorts[0]
    assert.deepEqual(s1.errors, ['tiktok: video too short'])
  })

  test('a v2 duplicate with no post id stops and says where to look', (t) => {
    const dir = full(t)
    const rules = [
      ['/complete', 200, { id: 'up1', url: 'https://cdn.test/file', status: 'completed' }],
      [
        `${V2}/media/uploads`,
        201,
        {
          id: 'up1',
          uploadUrl: 'https://storage.test/put',
          url: 'https://cdn.test/file',
          expiresIn: 600
        }
      ],
      ['storage.test/put', 200, {}],
      [
        `${V2}/posts`,
        409,
        { error: { code: 'duplicate_content', type: 'conflict', message: 'dup' } }
      ]
    ]
    const r = run('zernio.mjs', ['long', 'video', '--confirm', '--wait', '0'], {
      cwd: dir,
      stub: true,
      env: { ZERNIO_API_KEY: 'k', FETCH_STUB: JSON.stringify(rules) }
    })
    assert.equal(r.code, 2)
    assert.match(r.stderr, /duplicate of a post it got in the last 24 hours/)
  })

  test('status: v2 profiles, accounts and the default queue’s next slot', (t) => {
    const dir = tmpProject({ 'faceless-youtube.config.json': {} }, t)
    const rules = [
      [
        '/slots/next',
        200,
        { queueId: 'q2', timezone: 'Europe/Madrid', slot: '2030-01-10T17:00:00.000Z' }
      ],
      [
        '/queues',
        200,
        {
          data: [
            { id: 'q1', isDefault: false, active: true },
            { id: 'q2', isDefault: true, active: true }
          ],
          pagination: { nextCursor: null, hasMore: false }
        }
      ],
      [
        '/profiles',
        200,
        {
          data: [{ id: 'p1', name: 'Main', isDefault: true, timezone: 'Europe/Madrid' }],
          pagination: { nextCursor: null, hasMore: false }
        }
      ],
      [
        '/accounts',
        200,
        {
          data: [
            {
              id: 'yt1',
              platform: 'youtube',
              profileId: 'p1',
              username: 'me',
              displayName: 'Me',
              status: 'connected'
            },
            {
              id: 'tt1',
              platform: 'tiktok',
              profileId: 'p1',
              username: 'me',
              status: 'disconnected'
            }
          ],
          pagination: { nextCursor: null, hasMore: false }
        }
      ]
    ]
    const r = run('zernio.mjs', ['status', '--json'], {
      cwd: dir,
      stub: true,
      env: {
        ZERNIO_API_KEY: 'k',
        FETCH_STUB: JSON.stringify(rules),
        FETCH_LOG: join(dir, 'fetch.log')
      }
    })
    assert.equal(r.code, 0, r.stderr)
    const out = r.json()
    assert.equal(out.profile.id, 'p1')
    assert.equal(out.nextSlot, '2030-01-10T17:00:00.000Z')
    assert.deepEqual(
      out.accounts.map((a) => `${a.platform}:${a.active}`),
      ['youtube:true', 'tiktok:false']
    )
    assert.ok(
      calls(dir).some((c) => c.url.includes('/queues/q2/slots/next')),
      'the default queue'
    )
  })
})

// 0.21.0: the long video goes in the video's own playlist (style.json's `playlist`, setup.mjs) without --playlist
describe('zernio.mjs: the playlist', () => {
  const ID = 'PLnews1234567890'
  const URL = `https://www.youtube.com/playlist?list=${ID}`
  const API = [
    [
      '/profiles',
      200,
      {
        data: [{ id: 'p1', name: 'Main', isDefault: true, timezone: 'Europe/Madrid' }],
        pagination: { nextCursor: null, hasMore: false }
      }
    ],
    [
      '/accounts',
      200,
      {
        data: [
          { id: 'yt1', platform: 'youtube', profileId: 'p1', username: 'me', status: 'connected' }
        ],
        pagination: { nextCursor: null, hasMore: false }
      }
    ]
  ]
  /** A packaged long video, not planned yet, whose style.json puts it in the news playlist. */
  const video = (t, style = {}) =>
    tmpProject(
      {
        'faceless-youtube.config.json': { credit: false },
        'video/style.json': {
          voice: 'af_heart',
          playlist: { key: 'news', id: ID, title: 'Weekly AI news' },
          ...style
        },
        'video/out/video.mp4': 'not a real video',
        'video/youtube.json': {
          title: 'AI news of the week',
          description: `What happened.\n\nMore episodes: ${URL}`,
          language: 'en',
          containsSyntheticMedia: true,
          playlist: { id: ID, title: 'Weekly AI news', url: URL }
        }
      },
      t
    )
  const plan = (dir, extra = []) =>
    run('zernio.mjs', ['plan', 'video', '--at', '2030-01-10 18:00', '--no-spacing', ...extra], {
      cwd: dir,
      stub: true,
      env: { ZERNIO_API_KEY: 'k', FETCH_STUB: JSON.stringify(API) }
    })

  test("plan takes the video's playlist without --playlist, and says where from", (t) => {
    const dir = video(t)
    const r = plan(dir)
    assert.equal(r.code, 0, r.stderr)
    assert.match(
      r.stdout,
      /playlist: "Weekly AI news" PLnews1234567890 \(style\.json: playlist news\)/
    )
    const pub = readJson(dir, 'video/publish.json')
    assert.equal(pub.long.playlistId, ID)
    assert.equal(pub.long.playlistTitle, 'Weekly AI news')
  })

  test('the post carries it as YouTube playlistId', (t) => {
    const dir = video(t)
    assert.equal(plan(dir).code, 0)
    const r = run('zernio.mjs', ['long', 'video', '--dry-run'], { cwd: dir })
    assert.equal(r.code, 0, r.stderr)
    const yt = r.json().platforms[0]
    assert.equal((yt.platformOptions || yt.platformSpecificData).playlistId, ID)
  })

  test('--playlist none leaves it out; another --playlist wins; a bad one stops (exit 2)', (t) => {
    const dir = video(t)
    const none = plan(dir, ['--playlist', 'none'])
    assert.equal(none.code, 0, none.stderr)
    assert.match(none.stdout, /playlist: none \(--playlist none\)/)
    assert.equal(readJson(dir, 'video/publish.json').long.playlistId, null)
    const other = plan(dir, ['--playlist', 'PLother1234567'])
    assert.equal(other.code, 0, other.stderr)
    assert.equal(readJson(dir, 'video/publish.json').long.playlistId, 'PLother1234567')
    const bad = plan(dir, ['--playlist', 'news'])
    assert.equal(bad.code, 2)
    assert.match(bad.stderr, /PROBLEM: --playlist wants a YouTube playlist ID/)
  })

  test("style.json's none keeps youtube.json's playlist out", (t) => {
    const dir = video(t, { playlist: 'none' })
    const r = plan(dir)
    assert.equal(r.code, 0, r.stderr)
    assert.equal(readJson(dir, 'video/publish.json').long.playlistId, null)
  })

  test('the manual checks: the playlist to check, or to add by hand', (t) => {
    const todo = (long) => {
      const files = published()
      Object.assign(files['video/publish.json'].long, {
        playlistId: ID,
        playlistTitle: 'Weekly AI news',
        ...long
      })
      const r = run('zernio.mjs', ['summary', 'video', '--json'], { cwd: tmpProject(files, t) })
      assert.equal(r.code, 0, r.stderr)
      return r.json().todo.join('\n')
    }
    assert.match(
      todo({}),
      /Studio › Content › Playlist: it's in "Weekly AI news" \(https:\/\/www\.youtube\.com\/playlist\?list=PLnews/
    )
    assert.match(
      todo({ errors: ['youtube: playlist not found'] }),
      /the playlist couldn't be set: add it to "Weekly AI news"/
    )
    assert.match(
      todo({ manual: true, postId: null }),
      /\*\*Long video\*\* · Studio › Content › Playlist: add it to "Weekly AI news"/
    )
  })
})
