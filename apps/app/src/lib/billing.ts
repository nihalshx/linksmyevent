import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import { useCurrentEventId, useEvent } from './queries'

/** Plan and billing as the server gives it (GET /v1/billing). Every price is worked out on the server. */
export type PaidPlan = 'plus' | 'pro'
export type Period = 'yearly' | 'monthly'

export interface BillingView {
  /** Payments are open: the switch is on and the keys are set. Off: the account behaves as before payments. */
  on: boolean
  plan: 'free' | PaidPlan
  period: Period | 'gift' | null
  status: 'active' | 'past_due' | 'cancelled' | null
  renewsOn?: string
  endsOn?: string
  graceUntil?: string
  cancelAtEnd: boolean
  /** Only the account's owner pays. */
  canPay: boolean
  /** Monthly plans are offered. */
  monthly: boolean
  /** Pro is offered. False while admin has closed it (owner, 14 Dec 2026). */
  pro: boolean
  prices: {
    plus: { monthly: number; yearly: number; yearlyNow: number }
    pro: { monthly: number; yearly: number; yearlyNow: number }
    build: { list: number; now: number }
  }
  offer: { name: string; endsAt: string } | null
  invoices: {
    id: string
    number: string
    date: string
    line: string
    amountPaise: number
    refunded: boolean
  }[]
  /** The plan ended: the page stays as a memory. */
  memory: boolean
}

export interface Quote {
  listPaise: number
  payPaise: number
  offPaise: number
  creditPaise: number
  from: 'offer' | 'coupon' | null
  couponError?: { code: string; message: string }
}

/** Nothing to pay (the unused days of Plus cover Pro): the server has already started the plan. */
export interface CheckoutDone {
  paymentId: string
  amountPaise: 0
  plan: PaidPlan
}

export interface CheckoutStart {
  paymentId: string
  keyId: string
  orderId?: string
  subscriptionId?: string
  /** A monthly plan picked again: its first payment is on this day, when the paid month ends. */
  startsOn?: string
  amountPaise: number
  name: string
  description: string
  prefill: { email: string }
}

/** The account the open page belongs to (a helper sees the plan of the couple they help). */
export function useBillingWorkspace(): string | undefined {
  const { id } = useCurrentEventId()
  return useEvent(id).data?.workspaceId
}

export const billingKey = (workspace: string | undefined) => ['billing', workspace ?? 'own'] as const

export function useBilling() {
  const workspace = useBillingWorkspace()
  return useQuery({
    queryKey: billingKey(workspace),
    queryFn: () => api<BillingView>(`/v1/billing${workspace ? `?workspace=${workspace}` : ''}`),
    staleTime: 60_000,
  })
}

/** Payments are open for this account. False while loading or on an error: everything stays as before. */
export const usePaymentsOn = () => useBilling().data?.on === true

/**
 * The photo album is part of Pro. While admin has closed Pro (owner, 14 Dec 2026) the account does not show
 * the way in to it, except to an account that is on Pro. True while the plan is loading: nothing flickers.
 */
export const albumOffered = (view: Pick<BillingView, 'plan' | 'pro'> | undefined) =>
  !view || view.pro !== false || view.plan === 'pro'
export const useAlbumOffered = () => albumOffered(useBilling().data)
