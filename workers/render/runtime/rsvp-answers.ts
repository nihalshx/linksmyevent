/**
 * "Coming / Can't come" for each function (the new designs). Each function has two radios,
 * name="fn-<id>" with value "coming" or "no" and data-fn="<id>". The API still takes one answer
 * (attending) plus the functions a guest is coming to, so we work those out here.
 */
export interface FunctionChoice {
  fn: string
  value: string
  checked: boolean
}

export function rsvpAnswers(choices: FunctionChoice[]): {
  attending: 'yes' | 'no'
  functions: string[]
  missing: string[]
} {
  const order: string[] = []
  const answer = new Map<string, string>()
  for (const c of choices) {
    if (!order.includes(c.fn)) order.push(c.fn)
    if (c.checked) answer.set(c.fn, c.value)
  }
  const functions = order.filter((fn) => answer.get(fn) === 'coming')
  return {
    attending: functions.length > 0 ? 'yes' : 'no',
    functions,
    missing: order.filter((fn) => !answer.has(fn)),
  }
}
