import { describe, expect, it } from 'vitest'
import { pageLiveEmail, signInCodeEmail } from '../src/email'

// The owner wants our logo on every email from hello@ (6 Dec 2026). The picture is the website's own
// logo file; its size is fixed so the layout holds while it loads, and the name stays as real text beside it.
describe('every email starts with our logo', () => {
  const logo =
    '<img src="https://linksmyevent.com/logo-512.png" width="40" height="40" alt="" style="display:block;border:0;border-radius:10px">'
  const emails = [
    signInCodeEmail('a@example.com', '123456'),
    pageLiveEmail(
      'a@example.com',
      'Our wedding',
      'https://x.linksmyevent.com',
      'https://linksmyevent.com/account',
    ),
  ]
  it.each(emails)('"$subject" shows the logo once, with the name in words', (email) => {
    expect(email.html.split(logo)).toHaveLength(2)
    expect(email.html).toContain('links<i style="color:#E04500">my</i>event')
  })
})
