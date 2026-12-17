/** The six things a couple does to finish their page, in the order they do them (Home's "Your next step"). */
export interface Step {
  id: 'functions' | 'live' | 'story' | 'photos' | 'guests' | 'share'
  done: boolean
  /** What to do, in plain words. */
  title: string
  /** Why it is worth doing: one short line. */
  why: string
  /** The button. */
  cta: string
  to: string
}

export interface StepFacts {
  functions: number
  live: boolean
  story: boolean
  photos: boolean
  invited: number
  replies: number
}

export function pageSteps(f: StepFacts): Step[] {
  return [
    {
      id: 'functions',
      done: f.functions > 0,
      title: 'Add your functions',
      why: 'Haldi, wedding, reception: each with its day, time and place.',
      cta: 'Add a function',
      to: '/page/functions',
    },
    {
      id: 'live',
      done: f.live,
      title: 'Make your page live',
      why: 'Guests can open your link only when your page is live.',
      cta: 'Go to my page',
      to: '/page',
    },
    {
      id: 'story',
      done: f.story,
      title: 'Write a few lines about you',
      why: 'How you met, in two or three lines. Guests love to read it.',
      cta: 'Write our story',
      to: '/page/story',
    },
    {
      id: 'photos',
      done: f.photos,
      title: 'Add photos',
      why: 'Your design has a place for each photo.',
      cta: 'Add photos',
      to: '/photos',
    },
    {
      id: 'guests',
      done: f.invited > 0,
      title: 'Add your guest list',
      why: 'See who has replied, and remind the rest on WhatsApp with one tap.',
      cta: 'Add guests',
      to: '/guests',
    },
    {
      id: 'share',
      done: f.replies > 0,
      title: 'Share your link',
      why: 'Send it on WhatsApp. Replies show up here.',
      cta: 'Share my page',
      to: '/share',
    },
  ]
}

/** The first step still to do; null when the page is finished. */
export const nextStep = (steps: Step[]): Step | null => steps.find((s) => !s.done) ?? null

/** Home's big line for the page's owner: the days left, in words. */
export function homeTitle(days: number, word: string): string {
  if (days > 1) return `${days} days to your ${word}`
  if (days === 1) return `Your ${word} is tomorrow`
  if (days === 0) return `Today is your ${word}`
  return `Your ${word} page`
}
