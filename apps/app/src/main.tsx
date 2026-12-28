import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { reportError, startBrowserMonitoring } from '@linksmyevent/monitoring'
import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider, useLocation } from 'react-router'
import { EditorOnly, RequireAuth, Shell } from './components/Shell'
import { Loading, reloadWhenUpdated, ToastProvider } from '@linksmyevent/ui'
import { RouteCrash } from './components/RouteCrash'
import { API_URL, ApiError } from './lib/api'
import { oldSetupTarget } from './lib/moved'
import Home from './routes/Home'
import SignIn from './routes/SignIn'
import SignInCode from './routes/SignInCode'
import './styles/app.css'

// Screens load when first opened, so the first screen stays small.
// Try first: make a page without an account (plan 2026-12-02-try-first); design first since 4 Dec 2026.
const Make = lazy(() => import('./routes/make/Make'))
const Guests = lazy(() => import('./routes/Guests'))
const AddGuests = lazy(() => import('./routes/AddGuests'))
const Headcount = lazy(() => import('./routes/Headcount'))
const MyPage = lazy(() => import('./routes/MyPage'))
const EditSection = lazy(() => import('./routes/EditSection'))
const Photos = lazy(() => import('./routes/Photos'))
const Share = lazy(() => import('./routes/Share'))
const More = lazy(() => import('./routes/More'))
const PageSettings = lazy(() => import('./routes/PageSettings'))
const SaveTheDate = lazy(() => import('./routes/SaveTheDate'))
const Look = lazy(() => import('./routes/Look'))
const Stats = lazy(() => import('./routes/Stats'))
const Helpers = lazy(() => import('./routes/Helpers'))
const HelpForm = lazy(() => import('./routes/HelpForm'))
const YourData = lazy(() => import('./routes/YourData'))
const Join = lazy(() => import('./routes/Join'))
const Wishes = lazy(() => import('./routes/Wishes'))
const Music = lazy(() => import('./routes/Music'))
const Arrange = lazy(() => import('./routes/Arrange'))
const History = lazy(() => import('./routes/History'))
const BuiltForYou = lazy(() => import('./routes/BuiltForYou'))
const Plan = lazy(() => import('./routes/Plan'))
const LinkName = lazy(() => import('./routes/LinkName'))

const page = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>

// Old links and the paid plans' buttons use /signup (?design=, ?plan=); "Start free" and "Use it" now go
// to /make. Signing in and signing up are the same screen, so send /signup there with the query kept.
function SignUp() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/signin', search }} replace />
}

// The old step-by-step setup is gone (4 Dec 2026): its links and bookmarks go on to the new places.
function SetupMoved() {
  const { pathname, search } = useLocation()
  return <Navigate to={oldSetupTarget(pathname, search)} replace />
}

// One boundary for every screen: a crash shows a calm page and is reported (task 1.24).
const router = createBrowserRouter(
  [
    {
      errorElement: <RouteCrash />,
      children: [
        { path: '/signup', element: <SignUp /> },
        { path: '/signin', element: <SignIn /> },
        { path: '/signin/code', element: <SignInCode /> },
        { path: '/make/*', element: page(<Make />) },
        {
          element: <RequireAuth />,
          children: [
            { path: '/setup/*', element: <SetupMoved /> },
            { path: '/join', element: page(<Join />) },
            {
              element: <Shell />,
              children: [
                { index: true, element: <Home /> },
                { path: '/guests', element: page(<Guests />) },
                { path: '/guests/headcount', element: page(<Headcount />) },
                { path: '/page/stats', element: page(<Stats />) },
                // The same screen from the Guests tab, which stays lit.
                { path: '/guests/stats', element: page(<Stats />) },
                { path: '/share', element: page(<Share />) },
                { path: '/more', element: page(<More />) },
                { path: '/more/helpers', element: page(<Helpers />) },
                { path: '/more/help', element: page(<HelpForm />) },
                { path: '/more/data', element: page(<YourData />) },
                { path: '/wishes', element: page(<Wishes />) },
                { path: '/more/pages', element: <Navigate to="/more" replace /> },
                { path: '/more/built-for-you', element: page(<BuiltForYou />) },
                { path: '/more/plan', element: page(<Plan />) },
                {
                  // Screens that change the page: not for viewers (Part 6).
                  element: <EditorOnly />,
                  children: [
                    { path: '/guests/add', element: page(<AddGuests />) },
                    { path: '/more/link', element: page(<LinkName />) },
                    { path: '/page', element: page(<MyPage />) },
                    // Own domains are gone (owner, 20 Dec 2026): an old link to that screen opens My page.
                    { path: '/page/domain', element: <Navigate to="/page" replace /> },
                    { path: '/page/settings', element: page(<PageSettings />) },
                    { path: '/page/save-the-date', element: page(<SaveTheDate />) },
                    { path: '/page/look', element: page(<Look />) },
                    { path: '/page/music', element: page(<Music />) },
                    { path: '/page/history', element: page(<History />) },
                    { path: '/page/arrange', element: page(<Arrange />) },
                    { path: '/page/:section', element: page(<EditSection />) },
                    { path: '/photos', element: page(<Photos />) },
                    // The photo album is gone (owner, 20 Dec 2026): old links and emails open Photos.
                    { path: '/photos/album/*', element: <Navigate to="/photos" replace /> },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  // Every screen is under linksmyevent.com/account; links inside the app stay relative to it.
  { basename: '/account' },
)

// Errors the API didn't answer with are bugs on our side of the screen: report them. (The API
// reports its own failures.)
const reportUnexpected = (err: unknown) => {
  if (!(err instanceof ApiError)) reportError(err)
}
const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: reportUnexpected }),
  mutationCache: new MutationCache({ onError: reportUnexpected }),
  defaultOptions: {
    queries: {
      retry: (count, err) => !(err instanceof ApiError && err.status > 0 && err.status < 500) && count < 2,
      refetchOnWindowFocus: true,
      staleTime: 15_000,
    },
  },
})

// We published a new version while this was open: load it, instead of "Something went wrong".
reloadWhenUpdated()

startBrowserMonitoring({
  load: () => import('./lib/sentry'),
  dsn: import.meta.env.VITE_SENTRY_DSN as string | undefined,
  tunnel: `${API_URL}/v1/errors`,
  service: 'app',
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
