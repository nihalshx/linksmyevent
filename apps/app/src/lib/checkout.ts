/**
 * Razorpay's own checkout window (plan 2026-12-03-payments, Task 5). Its script is added only when the couple
 * taps Pay, never before. We never see card or UPI details: the window gives back ids and a signature, which
 * the server checks.
 */

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'
/** The primary colour of the new look. */
const BRAND = '#C2410C'

export interface CheckoutOptions {
  keyId: string
  /** A yearly plan or Built for you: an order. */
  orderId?: string
  /** A monthly plan: a subscription. */
  subscriptionId?: string
  amountPaise: number
  name: string
  description: string
  prefill: { email: string }
}

export interface CheckoutAnswer {
  razorpayPaymentId: string
  razorpaySignature: string
}

interface RazorpayAnswer {
  razorpay_payment_id?: string
  razorpay_signature?: string
}
interface RazorpayWindow {
  open(): void
  on(event: 'payment.failed', handler: () => void): void
}
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayWindow

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor
  }
}

let loading: Promise<RazorpayConstructor> | null = null

function loadScript(): Promise<RazorpayConstructor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  loading ??= new Promise<RazorpayConstructor>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () =>
      window.Razorpay ? resolve(window.Razorpay) : reject(new Error('checkout did not load'))
    script.onerror = () => reject(new Error('checkout did not load'))
    document.head.append(script)
  }).catch((error: unknown) => {
    // Let the next tap try again.
    loading = null
    throw error
  })
  return loading
}

/**
 * Opens the payment window. Gives back Razorpay's payment id and signature once the couple has paid, or null
 * when they close the window without paying. Throws when the window could not be loaded.
 */
export async function openCheckout(options: CheckoutOptions): Promise<CheckoutAnswer | null> {
  const Razorpay = await loadScript()
  return new Promise<CheckoutAnswer | null>((resolve) => {
    const rzp = new Razorpay({
      key: options.keyId,
      ...(options.subscriptionId
        ? { subscription_id: options.subscriptionId }
        : { order_id: options.orderId, amount: options.amountPaise, currency: 'INR' }),
      name: options.name,
      description: options.description,
      prefill: options.prefill,
      theme: { color: BRAND },
      handler: (answer: RazorpayAnswer) =>
        resolve(
          answer.razorpay_payment_id && answer.razorpay_signature
            ? { razorpayPaymentId: answer.razorpay_payment_id, razorpaySignature: answer.razorpay_signature }
            : null,
        ),
      modal: { ondismiss: () => resolve(null) },
    })
    rzp.open()
  })
}
