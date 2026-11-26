import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { RequireAuth, Shell } from './components/Shell'
import { Loading } from './components/States'
import { ToastProvider } from './components/Toast'
import { ApiError } from './lib/api'
import Home from './routes/Home'
import SignIn from './routes/SignIn'
import SignInCode from './routes/SignInCode'
import './styles/app.css'

// Screens load when first opened, so the first screen stays small.
const Setup = lazy(() => import('./routes/setup/Setup'))
const Guests = lazy(() => import('./routes/Guests'))
const MyPage = lazy(() => import('./routes/MyPage'))
const EditSection = lazy(() => import('./routes/EditSection'))
const Photos = lazy(() => import('./routes/Photos'))
const Share = lazy(() => import('./routes/Share'))
const More = lazy(() => import('./routes/More'))

const page = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>

const router = createBrowserRouter([
  { path: '/signin', element: <SignIn /> },
  { path: '/signin/code', element: <SignInCode /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/setup/*', element: page(<Setup />) },
      {
        element: <Shell />,
        children: [
          { index: true, element: <Home /> },
          { path: '/guests', element: page(<Guests />) },
          { path: '/page', element: page(<MyPage />) },
          { path: '/page/:section', element: page(<EditSection />) },
          { path: '/photos', element: page(<Photos />) },
          { path: '/share', element: page(<Share />) },
          { path: '/more', element: page(<More />) },
        ],
      },
    ],
  },
])

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, err) => !(err instanceof ApiError && err.status > 0 && err.status < 500) && count < 2,
      refetchOnWindowFocus: true,
      staleTime: 15_000,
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
