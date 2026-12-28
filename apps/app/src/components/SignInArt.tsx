import type { ReactNode } from 'react'
import { Logo } from '@linksmyevent/ui'
import { asset, SITE_URL } from '../lib/site'

/** 1×1 transparent GIF: phones never download the computer-only phone picture. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

function Laurel({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="26"
      height="44"
      viewBox="0 0 30 50"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d="M22 48C10 40 5 26 11 3" fill="none" stroke="#3A2A24" strokeWidth="1.6" strokeLinecap="round" />
      <g fill="#3A2A24">
        <ellipse cx="13" cy="41" rx="2.5" ry="5.6" transform="rotate(-58 13 41)" />
        <ellipse cx="7.5" cy="32" rx="2.5" ry="5.6" transform="rotate(-36 7.5 32)" />
        <ellipse cx="5" cy="22.5" rx="2.5" ry="5.6" transform="rotate(-14 5 22.5)" />
        <ellipse cx="6" cy="13" rx="2.4" ry="5.2" transform="rotate(8 6 13)" />
        <ellipse cx="10" cy="5" rx="2.2" ry="4.6" transform="rotate(26 10 5)" />
        <ellipse cx="18.5" cy="36" rx="2.2" ry="5" transform="rotate(48 18.5 36)" />
        <ellipse cx="14.5" cy="26" rx="2.2" ry="5" transform="rotate(34 14.5 26)" />
        <ellipse cx="13.5" cy="16" rx="2.1" ry="4.8" transform="rotate(30 13.5 16)" />
      </g>
    </svg>
  )
}

/**
 * The sign-in screen's picture side (board docs/design/canvas/SignIn.dc.html): on a computer, a soft colour
 * panel with "Your first page is free", two real phones and the dotted hand; on a phone only the hand
 * (top right) and the three numbers at the bottom.
 */
export function SignInArt() {
  return (
    <section className="signin-art" aria-label="What you get">
      <div className="art-glow" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="art-hand" aria-hidden="true">
        <img src={asset('signin/hand-dots.svg')} alt="" width="1324" height="667" decoding="async" />
      </div>
      <div className="art-head">
        <p className="art-title">
          <Laurel />
          Your first page is free
          <Laurel flip />
        </p>
        <p className="art-sub">Upgrade only when you need more</p>
      </div>
      <picture className="art-phones">
        <source media="(min-width: 1024px)" srcSet={asset('signin/phones.webp')} />
        <img
          src={BLANK}
          alt="Two of our wedding designs, Céleste and Thirumanam, on two phones"
          width="615"
          height="596"
          decoding="async"
        />
      </picture>
      <ul className="art-stats">
        <li>
          <strong>5 min</strong> to set up
        </li>
        <li>
          <strong>1 link</strong> for every function
        </li>
        <li>
          <strong>0 apps</strong> for guests
        </li>
      </ul>
    </section>
  )
}

/** The whole sign-in screen around one step (start, email or code). */
export function SignInFrame({ children }: { children: ReactNode }) {
  return (
    <main className="signin">
      <div className="signin-frame">
        <div className="signin-glow" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <section className="signin-side" aria-label="Sign in or sign up">
          <div className="signin-form">
            <a className="signin-logo" href={SITE_URL} aria-label="Linksmyevent home">
              <Logo size={42} />
            </a>
            {children}
          </div>
          <p className="signin-help">
            Need help? <a href="mailto:hello@linksmyevent.com">hello@linksmyevent.com</a>
          </p>
        </section>
        <SignInArt />
      </div>
    </main>
  )
}
