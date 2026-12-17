import { describe, expect, it } from 'vitest'
import { homeTitle, nextStep, pageSteps } from '../src/lib/steps'

const fresh = { functions: 0, live: false, story: false, photos: false, invited: 0, replies: 0 }

describe('pageSteps', () => {
  it('lists the six steps in the order a couple does them', () => {
    expect(pageSteps(fresh).map((s) => s.id)).toEqual([
      'functions',
      'live',
      'story',
      'photos',
      'guests',
      'share',
    ])
  })

  it('marks what is already done', () => {
    const steps = pageSteps({ ...fresh, functions: 2, live: true, replies: 1 })
    expect(steps.filter((s) => s.done).map((s) => s.id)).toEqual(['functions', 'live', 'share'])
  })
})

describe('nextStep', () => {
  it('is the first step not done yet, with a button that says what to do', () => {
    const next = nextStep(pageSteps({ ...fresh, functions: 1, live: true }))
    expect(next?.id).toBe('story')
    expect(next?.to).toBe('/page/story')
    expect(next?.cta).toBe('Write our story')
  })

  it('skips ahead past steps done out of order', () => {
    const next = nextStep(pageSteps({ ...fresh, functions: 1, live: true, story: true, photos: true }))
    expect(next?.id).toBe('guests')
    expect(next?.title).toBe('Add your guest list')
  })

  it('is nothing when every step is done', () => {
    const all = { functions: 1, live: true, story: true, photos: true, invited: 3, replies: 2 }
    expect(nextStep(pageSteps(all))).toBeNull()
  })
})

describe('homeTitle', () => {
  it('counts the days while the day is ahead', () => {
    expect(homeTitle(177, 'wedding')).toBe('177 days to your wedding')
    expect(homeTitle(1, 'wedding')).toBe('Your wedding is tomorrow')
    expect(homeTitle(0, 'birthday')).toBe('Today is your birthday')
  })

  it('goes back to the plain title after the day', () => {
    expect(homeTitle(-3, 'wedding')).toBe('Your wedding page')
  })
})
