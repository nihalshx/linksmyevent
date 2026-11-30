import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api } from './api'

/** Signs out, forgets everything loaded for this account, and opens the sign-in screen. */
export function useSignOut() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  return async () => {
    await api('/v1/auth/sign-out', { method: 'POST', json: {} }).catch(() => {})
    qc.clear()
    navigate('/signin', { replace: true })
  }
}
