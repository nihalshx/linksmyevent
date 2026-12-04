import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { usePaymentsOn } from '../lib/billing'
import { SITE_URL } from '../lib/site'

/**
 * Every "See plans" link in the account (plan 2026-12-03-payments, Task 5). With payments on it opens Plan and
 * billing; with payments off it goes to the website's pricing page, exactly as before.
 */
export function PlansLink({
  className,
  children = 'See plans',
  plan,
  newTab = false,
}: {
  className?: string
  children?: ReactNode
  /** The plan to show first on Plan and billing. */
  plan?: 'plus' | 'pro'
  /** Payments off only: open the pricing page in a new tab (as the design picker always did). */
  newTab?: boolean
}) {
  const on = usePaymentsOn()
  if (on)
    return (
      <Link className={className} to={plan ? `/more/plan?plan=${plan}` : '/more/plan'}>
        {children}
      </Link>
    )
  if (newTab)
    return (
      <a className={className} href={`${SITE_URL}/pricing`} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  return (
    <a className={className} href="/pricing">
      {children}
    </a>
  )
}
