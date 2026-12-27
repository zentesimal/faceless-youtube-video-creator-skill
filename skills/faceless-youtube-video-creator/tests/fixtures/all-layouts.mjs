import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const PNGS = {
  'assets/photo.png':
    'iVBORw0KGgoAAAANSUhEUgAAAGAAAAA2CAIAAAC3LQuFAAAACXBIWXMAAAABAAAAAQBPJcTWAAABoUlEQVR4nO2bQXLDIAxFpRnv0964vWGv0Bs0J6DG6qJJwF8GxzGa/4ZFxkMEfiMMJkHFQUIVNKWkOI6jingCueIsleaOrdVxxJkcdQDrnXgtSbWze72CzmzH6HTUJej8doweRzsMsdi0CxolfYzmJGoUNJYdo81Ri6AR7RgNjvgMAmwWNG76GFuTiBkE2CZo9PQxNiURMwiwQVCM9DH8ScQMAlAQwCso0vgy5lEmjptiBgEoCOASFG98GctUBm4tbAZp3t6+uflZh/j2of8TVlD+GUF1/YqHsIL2goIAFASgIEBYQY/P44YntAQWxFnsICgIQEEACgKEFfT4IspZ7Ibs5m4Wa4oTVtBeUBDAJaj/j2znBO6WCTMIQkEAr6B4owxvRy9MudKbq6RvzR8u8iOF8pHK16/ibmApKpVAtXItB/qsNHDJ/cnfTPrlaYBDDEBBAAoCUBCAggAUBJjyC6/NaHXu1gvvpQXEnsehbEJ2xyl2v9afZTX318CzjkONu2g86J/2MqajQ89qyGiOeBzqWXQJGiWJXnbiUEZw1Nm9X6vYvoT2nDZ2AAAAAElFTkSuQmCC',
  'assets/screen.png':
    'iVBORw0KGgoAAAANSUhEUgAABQAAAALQCAIAAABAH0oBAAAACXBIWXMAAAABAAAAAQBPJcTWAAAQAElEQVR4nO3XMQ3CUAAAUUjw0qkJEyKQhAAkVQQTCRMOSJhwgIYy8AP3noJbb/t4vjYAAADw73ajAwAAAOAbDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEA7zC8XQfnQBpy3kanQAAwA8zwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAV1jO0+gEAAAAPmSAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDPAKt+tldAIAAFHz/jA6AX6eAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAO8wrw/jE4AAADgQwYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBese0jAAAAN1JREFUBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAASDDAAAAAJBhgAAIAEAwwAAECCAQYAACDBAAMAAJBggAEAAEgwwAAAACQYYAAAABIMMAAAAAkGGAAAgAQDDAAAQIIBBgAAIMEAAwAAkGCAAQAASDDAAAAAJBhgAAAAEgwwAAAACQYYAACABAMMAABAggEGAAAgwQADAACQYIABAABIMMAAAAAkGGAAAAAS3piRFfjppD7CAAAAAElFTkSuQmCC',
  'assets/backdrop.png':
    'iVBORw0KGgoAAAANSUhEUgAAAGAAAAA2CAIAAAC3LQuFAAAACXBIWXMAAAABAAAAAQBPJcTWAAAAiklEQVR4nO3QQQ3AIADAQEhQNE+YRdUULH2yx52CpvPZZ/Bt3Q74O4OCQcGgYFAwKBgUDAoGBYOCQcGgYFAwKBgUDAoGBYOCQcGgYFAwKBgUDAoGBYOCQcGgYFAwKBgUDAoGBYOCQcGgYFAwKBgUDAoGBYOCQcGgYFAwKBgUDAoGBYOCQcGgYFB4AcoHAjdlhZKlAAAAAElFTkSuQmCC',
  'assets/cutout.png':
    'iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAACXBIWXMAAAABAAAAAQBPJcTWAAAAIUlEQVR4nGP8s5KBKoCFOsaMGjRq0KhBowaNGjRqECUAAIgeAgMBWWgLAAAAAElFTkSuQmCC'
}

export function writePictures(videoDir) {
  for (const [rel, b64] of Object.entries(PNGS)) {
    const p = join(videoDir, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, Buffer.from(b64, 'base64'))
  }
}

const MOCK = {
  layout: 'mock',
  app: 'Acme Desk',
  title: 'Where you switch it on',
  page: {
    url: 'app.example.com/workflows/refunds/settings',
    app: 'Acme Desk',
    nav: ['Workflows', 'Inbox', 'Reports'],
    active: 'Workflows',
    crumbs: ['Workflows', 'Refund requests', 'Settings'],
    heading: 'Refund requests',
    tabs: ['Overview', 'Rules', 'Settings'],
    tab: 'Settings',
    blocks: [
      {
        card: 'Issue refund',
        chip: 'Active',
        rows: [
          {
            text: 'Requires human approval',
            sub: 'Sends it to a person before it runs',
            toggle: false,
            id: 'approval'
          }
        ]
      }
    ]
  },
  states: {
    on: {
      blocks: [
        {
          card: 'Issue refund',
          chip: 'Active',
          rows: [
            {
              text: 'Requires human approval',
              sub: 'Sends it to a person before it runs',
              toggle: true,
              id: 'approval'
            }
          ]
        }
      ],
      toast: 'Saved'
    }
  },
  move: { zoom: 'approval', cursor: 'approval-toggle', click: true, then: 'on', keep: true }
}

export const LAYOUT_SLIDES = [
  [
    '[HOOK]',
    [
      [
        { layout: 'statement', text: 'Every slide, once', highlight: 'once' },
        'Here is every slide this video can draw.'
      ],
      [{ layout: 'word', text: 'Ready?' }, 'Ready?']
    ]
  ],
  [
    '[INTRO]',
    [
      [
        { layout: 'number', from: '8%', value: '62%', label: 'kept the habit' },
        'Most people quit, but some keep going.'
      ],
      [
        {
          layout: 'meter',
          title: 'Credits',
          meters: [{ label: 'Used', value: 40, max: 100 }]
        },
        'Here is how much is left.'
      ]
    ]
  ],
  [
    '[IDEA 1] Lists and text',
    [
      [
        { layout: 'points', title: 'The plan', points: ['One', 'Two', 'Three'], current: 1 },
        'Three steps make the plan.'
      ],
      [
        { layout: 'points', title: 'Two in turn', points: ['Alpha', 'Beta'], reveal: 'one' },
        'First comes alpha.\nThen comes beta.'
      ],
      [
        {
          layout: 'table',
          title: 'The sheet',
          columns: ['Title', 'Status'],
          rows: [
            ['Invite teammates', '[published]'],
            ['Export a report', 'draft']
          ]
        },
        'The sheet keeps every row.'
      ],
      [
        {
          layout: 'doc',
          title: 'The prompt',
          file: 'prompt.md',
          lines: ['You are a careful assistant.', 'Answer in one line.'],
          on: [1]
        },
        'The second line does the work.'
      ],
      [
        {
          layout: 'fields',
          title: 'The record',
          fields: [
            { k: 'Title', v: 'Small steps win', n: '15 chars ✓' },
            { k: 'Slug', v: 'small-steps', bad: true }
          ]
        },
        'Each field has a job.'
      ],
      [
        {
          layout: 'chat',
          title: 'Ask this',
          bubbles: [
            { role: 'user', text: 'Plan my week.' },
            { role: 'ai', text: 'Here is a plan for your week.' }
          ]
        },
        'Copy this prompt.'
      ],
      [
        { layout: 'quote', text: 'I finally kept it going', by: 'A reader' },
        'A reader wrote this.'
      ],
      [
        { layout: 'point', n: 1, of: 2, title: 'The test', text: 'Twelve weeks, forty people' },
        'The test ran for twelve weeks.'
      ],
      [
        { layout: 'doodle', draw: 'bulb', text: 'One idea', highlight: 'idea' },
        'It starts with one idea.'
      ]
    ]
  ],
  [
    '[IDEA 2] Pictures',
    [
      [
        {
          layout: 'image',
          src: 'assets/photo.png',
          title: 'A real picture',
          caption: 'Taken on Monday'
        },
        'This picture is real.'
      ],
      [
        {
          layout: 'screen',
          src: 'assets/screen.png',
          own: true,
          boxes: { approval: [100, 100, 300, 80] }
        },
        'Here is the settings page.'
      ],
      [{ layout: 'screen', move: { zoom: 'approval', spot: 'approval' } }, 'Look at this switch.'],
      [MOCK, 'Switch it on here.'],
      [{ layout: 'illustration', src: 'assets/photo.png' }, 'A picture says it best.'],
      [
        {
          layout: 'illustration',
          layers: [
            { src: 'assets/backdrop.png' },
            { src: 'assets/cutout.png', x: 960, y: 600, scale: 0.5 }
          ]
        },
        'Layers give it depth.'
      ],
      [
        { layout: 'illustration', prompt: 'a desk covered in sticky notes' },
        'This picture is not made yet.'
      ],
      [
        { layout: 'scene', bg: { src: 'assets/backdrop.png' }, cast: ['robot:think'] },
        'The robot thinks it over.'
      ],
      [
        {
          layout: 'scene',
          bg: 'office',
          cast: [{ who: 'person', pose: 'shrug', say: 'Why?' }, 'robot:think'],
          props: ['server']
        },
        'Nobody knows why.'
      ],
      [
        {
          layout: 'grid',
          title: 'Tools',
          cards: ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'],
          focus: [1, 3],
          counter: '6 tools'
        },
        'Six tools, two matter.'
      ],
      [
        {
          layout: 'versus',
          a: { label: 'Before', demo: 'ball', ease: 'linear' },
          b: { label: 'After', demo: 'ball', ease: 'bounce' },
          win: 'b'
        },
        'After wins every time.'
      ],
      [
        {
          layout: 'flow',
          title: 'Picking a topic',
          nodes: ['Your list', 'Search queries', { text: 'Top 3', tone: 'accent' }],
          links: [
            ['0', '1'],
            ['1', '2']
          ]
        },
        'The list becomes three topics.'
      ]
    ]
  ],
  [
    '[MID HOOK]',
    [[{ layout: 'subscribe', text: 'More tests like this' }, 'Subscribe for more tests.']]
  ],
  [
    '[SUMMARY]',
    [
      [
        { layout: 'statement', text: 'Every slide works', highlight: 'works' },
        'That was all of them.'
      ]
    ]
  ],
  ['[OUTRO]', [[{ layout: 'end', text: 'Watch next' }, 'See you next time.']]]
]

export function allLayoutsScript() {
  const out = []
  for (const [heading, slides] of LAYOUT_SLIDES) {
    out.push(`## ${heading}`, '')
    for (const [spec, say] of slides) out.push('> SLIDE ' + JSON.stringify(spec), say, '')
  }
  return out.join('\n')
}
