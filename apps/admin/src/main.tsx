import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Loading, ToastProvider } from '@linksmyevent/ui'
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { RequireStaff } from './components/Shell'
import { ApiError } from './lib/api'
import Overview from './routes/Overview'
import SignIn from './routes/SignIn'
import TwoStep from './routes/TwoStep'
import './styles/admin.css'

const People = lazy(() => import('./routes/People'))
const Pages = lazy(() => import('./routes/Pages'))
const Reports = lazy(() => import('./routes/Reports'))
const Designs = lazy(() => import('./routes/Designs'))
const Audit = lazy(() => import('./routes/Audit'))

const page = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>

const router = createBrowserRouter([
  { path: '/signin', element: <SignIn /> },
  { path: '/two-step', element: <TwoStep /> },
  {
    element: <RequireStaff />,
    children: [
      { index: true, element: <Overview /> },
      { path: '/people', element: page(<People />) },
      { path: '/pages', element: page(<Pages />) },
      { path: '/reports', element: page(<Reports />) },
      { path: '/designs', element: page(<Designs />) },
      { path: '/audit', element: page(<Audit />) },
      { path: '*', element: <Overview /> },
    ],
  },
])

const queryClient = new QueryClient({
  // Signed out, or the 12-hour 2-step check ran out: ask "who am I?" again, and the guard sends
  // staff to sign in or to the code screen (components/Shell.tsx).
  queryCache: new QueryCache({
    onError: (err, query) => {
      if (query.queryKey[0] === 'me' || !(err instanceof ApiError)) return
      if (err.status === 401 || err.code === 'two_step_required')
        void queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  }),
  defaultOptions: {
    queries: {
      retry: (count, err) => !(err instanceof ApiError && err.status > 0 && err.status < 500) && count < 2,
      staleTime: 10_000,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
)
