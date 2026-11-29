export type Status = 'pass' | 'fail' | 'warn' | 'skip'

export interface CheckResult {
  id: number
  name: string
  status: Status
  messages: string[]
}

export interface CheckReport {
  template: { id: string; version: string } | null
  passed: boolean
  checks: CheckResult[]
  generatedAt: string
  /** The heaviest page with the sample files, in KB (check 6); admin keeps designs over 1 MB premium. */
  weightKb?: number
}

export const result = (
  id: number,
  name: string,
  messages: string[],
  warnings: string[] = [],
): CheckResult => ({
  id,
  name,
  status: messages.length ? 'fail' : warnings.length ? 'warn' : 'pass',
  messages: [...messages, ...warnings],
})
