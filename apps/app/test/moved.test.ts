import { describe, expect, it } from 'vitest'
import { oldSetupTarget } from '../src/lib/moved'

/** The old step-by-step setup (/setup) is gone; its links and bookmarks go on to the new places. */
describe('old /setup addresses', () => {
  it('send everyone to Home, which opens the steps for someone without a page', () => {
    expect(oldSetupTarget('/setup', '')).toBe('/')
    expect(oldSetupTarget('/setup/', '?o=birthday')).toBe('/')
    expect(oldSetupTarget('/setup/names', '?o=wedding')).toBe('/')
    expect(oldSetupTarget('/setup/anything/else', '')).toBe('/')
  })

  it('open the page they were working on', () => {
    expect(oldSetupTarget('/setup/names', '?e=evt_abc123')).toBe('/?open=evt_abc123')
    expect(oldSetupTarget('/setup/functions', '?e=evt_abc123')).toBe('/?open=evt_abc123')
    expect(oldSetupTarget('/setup/design', '?e=evt_abc123')).toBe('/?open=evt_abc123')
  })

  it('keep the ready screen and the link screen', () => {
    expect(oldSetupTarget('/setup/ready', '?e=evt_abc123')).toBe('/make/ready?e=evt_abc123')
    expect(oldSetupTarget('/setup/link', '?e=evt_abc123')).toBe('/more/link?open=evt_abc123')
    expect(oldSetupTarget('/setup/link', '')).toBe('/more/link')
    expect(oldSetupTarget('/setup/ready', '')).toBe('/')
  })

  it('carry nothing but a page id', () => {
    expect(oldSetupTarget('/setup/ready', '?e=../../x')).toBe('/')
    expect(oldSetupTarget('/setup/link', '?e=evt_1&next=https://example.com')).toBe('/more/link?open=evt_1')
  })
})
