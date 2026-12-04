import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { usePaymentsOn } from './billing'

/**
 * "Choose Plus" / "Choose Pro" on the website's pricing page arrive as /signup?plan=plus. The plan is kept for
 * this tab through sign-in. With payments on, the account then opens Plan and billing on that plan; with
 * payments off nothing happens, as before.
 */
const KEY = 'lme.plan'

export function rememberPlan(plan: string | null) {
  if (plan !== 'plus' && plan !== 'pro') return
  try {
    sessionStorage.setItem(KEY, plan)
  } catch {
    /* storage blocked: the account simply opens as usual */
  }
}

function takePlan(): string | null {
  try {
    const plan = sessionStorage.getItem(KEY)
    if (plan) sessionStorage.removeItem(KEY)
    return plan
  } catch {
    return null
  }
}

/** Inside the signed-in account: go to Plan and billing once, when a plan was picked on the website. */
export function usePickedPlan() {
  const on = usePaymentsOn()
  const navigate = useNavigate()
  useEffect(() => {
    if (!on) return
    const plan = takePlan()
    if (plan) void navigate(`/more/plan?plan=${plan}&period=yearly`, { replace: true })
  }, [on, navigate])
}
