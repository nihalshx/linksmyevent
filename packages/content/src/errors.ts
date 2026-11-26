import type { z } from 'zod'

export interface FriendlyIssue {
  /** Dotted path, e.g. "functions.1.venueName" (what forms use to place the message). */
  path: string
  message: string
}

/**
 * Turn Zod issues into plain messages the app can show next to a field. Messages written in the
 * schema are already friendly; anything else falls back to a gentle generic line.
 */
export function friendlyIssues(error: z.ZodError): FriendlyIssue[] {
  return error.issues.map((issue) => {
    const path = issue.path.map(String).join('.')
    const generic = issue.code === 'invalid_type' && issue.input === undefined
    return {
      path,
      message: generic
        ? 'This is needed.'
        : issue.message.startsWith('Invalid')
          ? 'Please check this.'
          : issue.message,
    }
  })
}
