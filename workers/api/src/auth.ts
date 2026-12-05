import { newId, type IdPrefix } from '@linksmyevent/content'
import { createDb, ensurePersonalWorkspace, isSuspended, schema, touchLastLogin } from '@linksmyevent/db'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { captcha } from 'better-auth/plugins/captcha'
import { emailOTP } from 'better-auth/plugins/email-otp'
import { sendWithResend, signInCodeEmail, type SendEmail } from './email'
import type { Env } from './env'

export const AUTH_BASE_PATH = '/v1/auth'

const ID_PREFIX: Record<string, IdPrefix> = {
  user: 'usr',
  session: 'ses',
  account: 'acc',
  verification: 'ver',
}

/**
 * The name the session cookie starts with. Production's cookie is set for `.linksmyevent.com`, so browsers
 * send it to `api.staging.linksmyevent.com` too; staging needs its own name or the older production cookie
 * hides the fresh staging one and nobody can sign in there.
 */
export function cookiePrefix(environment: Env['ENVIRONMENT']): string {
  return environment === 'staging' ? 'lme-stg' : 'lme'
}

/**
 * Sign-in (phase 1 task 1.4): Google, or a 6-digit email code (10 minutes, 5 tries).
 * Created per request because Worker bindings only exist inside a request.
 */
export function createAuth(env: Env, send: SendEmail = sendWithResend) {
  const db = createDb(env.DB)
  const secure = env.ENVIRONMENT !== 'dev'

  return betterAuth({
    appName: 'Linksmyevent',
    baseURL: env.API_ORIGIN,
    basePath: AUTH_BASE_PATH,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.APP_ORIGIN, env.ADMIN_ORIGIN].filter(Boolean),
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    user: {
      modelName: 'users',
      fields: { image: 'avatarUrl' },
      additionalFields: {
        lastLoginAt: { type: 'date', required: false, input: false },
        deletedAt: { type: 'date', required: false, input: false },
        // Read with the session, so each request needs no second look-up to turn away a suspended person.
        suspendedAt: { type: 'date', required: false, input: false },
      },
    },
    session: {
      modelName: 'sessions',
      expiresIn: 60 * 60 * 24 * 30, // 30 days: couples come back over months
      updateAge: 60 * 60 * 24,
    },
    account: { modelName: 'accounts' },
    verification: { modelName: 'verifications' },
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
              prompt: 'select_account',
            },
          }
        : {},
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 5,
        storeOTP: 'hashed',
        sendVerificationOTP: async ({ email, otp }) => send(env, signInCodeEmail(email, otp)),
      }),
      ...(env.TURNSTILE_SECRET_KEY
        ? [
            captcha({
              provider: 'cloudflare-turnstile',
              secretKey: env.TURNSTILE_SECRET_KEY,
              endpoints: ['/email-otp/send-verification-otp'],
            }),
          ]
        : []),
    ],
    advanced: {
      cookiePrefix: cookiePrefix(env.ENVIRONMENT),
      useSecureCookies: secure,
      defaultCookieAttributes: { sameSite: 'lax', httpOnly: true, secure },
      crossSubDomainCookies: env.COOKIE_DOMAIN
        ? { enabled: true, domain: env.COOKIE_DOMAIN }
        : { enabled: false },
      database: { generateId: ({ model }) => newId(ID_PREFIX[model] ?? 'usr') },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await ensurePersonalWorkspace(db, { id: user.id, name: user.name })
          },
        },
      },
      session: {
        create: {
          // Suspended people can't sign in (admin "Suspend").
          before: async (session) => {
            if (await isSuspended(db, session.userId)) return false
          },
          after: async (session) => {
            await touchLastLogin(db, session.userId)
          },
        },
      },
    },
  })
}

export type Auth = ReturnType<typeof createAuth>
