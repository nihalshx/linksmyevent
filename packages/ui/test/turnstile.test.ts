import { describe, expect, it, vi } from 'vitest'
import { turnstileErrors } from '../src/turnstile'

describe('turnstileErrors', () => {
  it('lets Turnstile retry quietly, then tells the person once', () => {
    const giveUp = vi.fn()
    const onError = turnstileErrors(giveUp)
    // Falsy: Turnstile only logs a console warning and keeps retrying (no uncaught error).
    expect(onError('600010')).toBe(false)
    expect(onError('600010')).toBe(false)
    expect(giveUp).not.toHaveBeenCalled()
    // Third failure in a row: show the message, and say we handled it.
    expect(onError('600010')).toBe(true)
    expect(giveUp).toHaveBeenCalledTimes(1)
    expect(giveUp).toHaveBeenCalledWith('600010')
    // Retries can fire the callback again for the same problem: no repeat message.
    expect(onError('600010')).toBe(true)
    expect(giveUp).toHaveBeenCalledTimes(1)
  })

  it('starts counting again after a check passes', () => {
    const giveUp = vi.fn()
    const onError = turnstileErrors(giveUp)
    onError('600010')
    onError('600010')
    onError.passed()
    expect(onError('600010')).toBe(false)
    expect(giveUp).not.toHaveBeenCalled()
  })

  it('gives up at once on a setup problem that a retry can’t fix', () => {
    const giveUp = vi.fn()
    const onError = turnstileErrors(giveUp)
    // 110200: this address isn't allowed for the site key. 400020: wrong site key.
    expect(onError('110200')).toBe(true)
    expect(giveUp).toHaveBeenCalledWith('110200')
  })
})
