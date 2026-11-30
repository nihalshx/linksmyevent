/** Where the e2e scripts find the account (linksmyevent.com/account; Vite serves it at /account/ locally). */
export const APP = (process.env.APP_URL ?? 'http://localhost:5173/account').replace(/\/$/, '')
