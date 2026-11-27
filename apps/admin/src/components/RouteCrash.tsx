import { reportError } from '@linksmyevent/monitoring'
import { Crash } from '@linksmyevent/ui'
import { useEffect } from 'react'
import { useRouteError } from 'react-router'

/** A screen crashed: tell Sentry, show the calm crash screen (task 1.24). */
export function RouteCrash() {
  const error = useRouteError()
  useEffect(() => reportError(error), [error])
  return <Crash />
}
