const IDEAS = [
  'Write the plan down',
  'Make the first step tiny',
  'Pick one fixed time',
  'Track the streak',
  'Plan the restart'
]
const OPENERS = [
  'Here is the part most people skip:',
  'Think about it this way:',
  'This is where it gets easier:',
  'Now look at what happens next:',
  'A simple test shows it:',
  'Most plans fail right here:',
  'Try this for one week:',
  'The numbers back it up:'
]
const DETAILS = [
  'you stop guessing what comes next',
  'the first minute decides the rest of the day',
  'a short list beats a long wish',
  'small wins pile up faster than you expect',
  'the calendar remembers when you forget',
  'one missed day is a pause, not the end',
  'friction is the real enemy, not laziness',
  'you can see the progress on a single page',
  'the habit grows once the start feels easy',
  'a clear cue makes the choice for you',
  'people who track it keep it twice as long',
  'the plan survives a busy week',
  'the next step is always obvious',
  'motivation follows action, not the other way round',
  'you only need to beat yesterday',
  'a reset on Sunday keeps the week on track'
]
const TAILS = [
  'Write that on a sticky note.',
  'It takes less than a minute.',
  'You will feel it by Friday.',
  'Nobody else has to notice.',
  'Keep it that simple.'
]
const HEADLINES = [
  'Small steps win',
  'Start before you feel ready',
  'Make it obvious',
  'Make it easy',
  'Never miss twice',
  'Show up first',
  'Progress over perfect',
  'One page is enough'
]
const IDEA_LAYOUTS = [
  'statement',
  'point',
  'number',
  'word',
  'statement',
  'points',
  'quote',
  'statement',
  'point',
  'number',
  'statement',
  'word',
  'points',
  'statement',
  'quote',
  'statement'
]

const cue = (spec) => '> SLIDE ' + JSON.stringify(spec)

function spoken(idea, j) {
  const line = `${OPENERS[(idea * 3 + j) % OPENERS.length]} ${DETAILS[(idea * 5 + j) % DETAILS.length]}.`
  return j % 4 === 0 ? `${line} ${TAILS[(idea + j) % TAILS.length]}` : line
}

function visual(layout, idea, j, title) {
  const head = HEADLINES[(idea + j) % HEADLINES.length]
  if (layout === 'statement') return { layout, text: head, highlight: head.split(' ')[0] }
  if (layout === 'point')
    return { layout, n: (j % 4) + 1, of: 4, title, text: DETAILS[(idea + j) % DETAILS.length] }
  if (layout === 'number')
    return {
      layout,
      from: `${10 + idea * 3}%`,
      value: `${40 + j * 2}%`,
      label: 'still going after a month'
    }
  if (layout === 'word') return { layout, text: head.split(' ').slice(0, 2).join(' ') }
  if (layout === 'points')
    return {
      layout,
      title,
      points: ['Write it', 'Shrink it', 'Schedule it', 'Track it', 'Restart it'],
      current: j % 5
    }
  return { layout: 'quote', text: DETAILS[(idea * 2 + j) % DETAILS.length], by: 'A reader' }
}

export function longScript({ text = false, voice = false, add = false } = {}) {
  const out = ['# Habits that stick', '']
  const slide = (spec, line) => out.push(cue(spec), line, '')
  out.push('## [HOOK]', '')
  slide(
    { layout: 'statement', text: 'Most habits die in week two', highlight: 'week two' },
    'Most new habits are gone by the second week, and it is rarely about willpower.'
  )
  slide(
    { layout: 'number', from: '8%', value: '62%', label: 'kept the habit' },
    'One small change took the people in our test from eight to sixty two percent.'
  )
  slide(
    { layout: 'word', text: 'Five rules' },
    'Five plain rules made the difference, and you can start all of them today.'
  )
  out.push('## [INTRO]', '')
  slide(
    { layout: 'statement', text: 'For busy people', highlight: 'busy' },
    'This is for anyone who keeps starting over with the same good intention every month.'
  )
  slide(
    { layout: 'points', title: 'The plan', points: IDEAS, current: 0 },
    'We will write the plan down, shrink the first step, and pick a time for it.'
  )
  slide(
    { layout: 'statement', text: 'Then track it', highlight: 'track' },
    'Then we track the streak and plan the restart for the day it breaks.'
  )
  slide(
    { layout: 'quote', text: 'I finally kept it going', by: 'A reader' },
    'A reader put it simply: for the first time, the habit kept going on its own.'
  )
  slide(
    { layout: 'point', n: 1, of: 1, title: 'The test', text: 'Twelve weeks, forty people' },
    'We tested every rule for twelve weeks with forty people who wanted the same thing.'
  )
  IDEAS.forEach((title, idea) => {
    out.push(`## [IDEA ${idea + 1}] ${title}`, '')
    IDEA_LAYOUTS.forEach((layout, j) => {
      let spec = visual(layout, idea, j, title)
      let line = spoken(idea, j)
      if (text && idea === 2 && j === 7) {
        spec = { layout: 'statement', text: 'Write the first line tonight', highlight: 'tonight' }
        line = 'Write the very first line of the plan tonight, before you close this video.'
      }
      if (voice && idea === 3 && j === 4)
        line = 'Keep the streak visible on the fridge, where you will see it every single morning.'
      slide(spec, line)
      if (add && idea === 4 && j === 9)
        slide(
          { layout: 'statement', text: 'Restart within a day', highlight: 'a day' },
          'Restart within one day, and the habit barely notices the break.'
        )
    })
    if (idea === 1) {
      out.push('## [MID HOOK]', '')
      slide(
        { layout: 'statement', text: 'Two rules down', highlight: 'Two' },
        'That is two rules down, and the next one is the one most people get wrong.'
      )
      slide(
        { layout: 'subscribe', text: 'More tests like this' },
        'If you want more tests like this one, subscribe so the next one finds you.'
      )
      slide(
        { layout: 'statement', text: 'Now the hard one', highlight: 'hard' },
        'Now for the rule that sounds easy and quietly breaks most plans.'
      )
    }
  })
  out.push('## [SUMMARY]', '')
  IDEAS.forEach((title, i) =>
    slide(
      { layout: 'points', title: 'The five rules', points: IDEAS, current: i, done: i },
      `Rule ${i + 1}: ${title.toLowerCase()}, ${DETAILS[i * 3]}.`
    )
  )
  out.push('## [OUTRO]', '')
  slide(
    { layout: 'statement', text: 'Pick one rule today', highlight: 'today' },
    'Pick one of the five rules and try it today, not on Monday.'
  )
  slide(
    { layout: 'statement', text: 'Tell me how it went', highlight: 'how it went' },
    'Tell me in the comments which rule you picked and how the first week went.'
  )
  slide(
    { layout: 'word', text: 'See you' },
    'The next video tests the same rules on sleep, and it is on screen now.'
  )
  out.push(cue({ layout: 'end', text: 'Watch next' }), '')
  return out.join('\n')
}
