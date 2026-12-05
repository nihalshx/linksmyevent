import { reportError, startBrowserMonitoring } from '@linksmyevent/monitoring'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Loading, reloadWhenUpdated, ToastProvider } from '@linksmyevent/ui'
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { RouteCrash } from './components/RouteCrash'
import { RequireStaff } from './components/Shell'
import { ApiError } from './lib/api'
import NotFound from './routes/NotFound'
import Overview from './routes/Overview'
import SignIn from './routes/SignIn'
import TwoStep from './routes/TwoStep'
import Join from './routes/Join'
import './styles/admin.css'

const People = lazy(() => import('./routes/People'))
const Pages = lazy(() => import('./routes/Pages'))
const Reports = lazy(() => import('./routes/Reports'))
const Designs = lazy(() => import('./routes/Designs'))
const DesignUpload = lazy(() => import('./routes/DesignUpload'))
const DesignReview = lazy(() => import('./routes/DesignReview'))
const StudioEditor = lazy(() => import('./routes/StudioEditor'))
const Audit = lazy(() => import('./routes/Audit'))
const Website = lazy(() => import('./routes/Website'))
const Media = lazy(() => import('./routes/Media'))
const Offers = lazy(() => import('./routes/Offers'))
const Payments = lazy(() => import('./routes/Payments'))
const Coupons = lazy(() => import('./routes/Coupons'))
const Feedback = lazy(() => import('./routes/Feedback'))
const Domains = lazy(() => import('./routes/Domains'))
const Blog = lazy(() => import('./routes/Blog'))
const Support = lazy(() => import('./routes/Support'))
const Builds = lazy(() => import('./routes/Builds'))
const Team = lazy(() => import('./routes/Team'))

const page = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>

// One boundary for every screen: a crash shows a calm page and is reported (task 1.24).
const router = createBrowserRouter([
  {
    errorElement: <RouteCrash />,
    children: [
      { path: '/signin', element: <SignIn /> },
      { path: '/two-step', element: <TwoStep /> },
      { path: '/join', element: <Join /> },
      {
        element: <RequireStaff />,
        children: [
          { index: true, element: <Overview /> },
          { path: '/people', element: page(<People />) },
          { path: '/pages', element: page(<Pages />) },
          { path: '/reports', element: page(<Reports />) },
          { path: '/designs', element: page(<Designs />) },
          { path: '/designs/upload', element: page(<DesignUpload />) },
          { path: '/designs/:slug/review', element: page(<DesignReview />) },
          { path: '/designs/:slug/look', element: page(<StudioEditor />) },
          { path: '/feedback', element: page(<Feedback />) },
          { path: '/domains', element: page(<Domains />) },
          { path: '/blog', element: page(<Blog />) },
          { path: '/support', element: page(<Support />) },
          { path: '/builds', element: page(<Builds />) },
          { path: '/team', element: page(<Team />) },
          { path: '/audit', element: page(<Audit />) },
          { path: '/website', element: page(<Website />) },
          { path: '/media', element: page(<Media />) },
          { path: '/offers', element: page(<Offers />) },
          { path: '/payments', element: page(<Payments />) },
          { path: '/coupons', element: page(<Coupons />) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])

const queryClient = new QueryClient({
  // Signed out, or the 12-hour 2-step check ran out: ask "who am I?" again, and the guard sends
  // staff to sign in or to the code screen (components/Shell.tsx).
  queryCache: new QueryCache({
    onError: (err, query) => {
      if (!(err instanceof ApiError)) return reportError(err)
      if (query.queryKey[0] === 'me') return
      if (err.status === 401 || err.code === 'two_step_required')
        void queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  }),
  mutationCache: new MutationCache({ onError: (err) => void (err instanceof ApiError || reportError(err)) }),
  defaultOptions: {
    queries: {
      retry: (count, err) => !(err instanceof ApiError && err.status > 0 && err.status < 500) && count < 2,
      staleTime: 10_000,
    },
  },
})

// We published a new version while this was open: load it, instead of "Something went wrong".
reloadWhenUpdated()

startBrowserMonitoring({
  load: () => import('./lib/sentry'),
  dsn: import.meta.env.VITE_SENTRY_DSN as string | undefined,
  tunnel: '/api/v1/errors',
  service: 'admin',
  environment: import.meta.env.MODE,
  release: import.meta.env.VITE_RELEASE as string | undefined,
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
