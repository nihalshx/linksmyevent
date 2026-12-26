import { join } from 'node:path'
import { schema } from '@linksmyevent/db'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { createApp, type AppDeps } from '../src/app'
import type { Email } from '../src/email'
import type { Env } from '../src/env'

export const APP = 'http://localhost:5173'
export const ADMIN = 'http://localhost:5174'
const root = join(import.meta.dirname, '..', '..', '..')

/** A full API against in-memory D1, KV and R2, with Midnight Lace and a premium test design (Deluxe) published. */
export async function testApi({ failEmail, ...deps }: AppDeps & { failEmail?: (m: Email) => boolean } = {}) {
  const t = await createTestD1()
  const outbox: Email[] = []
  const app = createApp({
    sendEmail: async (_e, mail) => {
      if (failEmail?.(mail)) throw new Error('email service down')
      outbox.push(mail)
    },
    ...deps,
  })
  // Both wear the starter kit's files: Deluxe is test-only, so premium rules have a design to work on.
  const starter = buildBundle(join(root, 'packages/template-kit/template'))
  for (const [id, name] of [
    ['deluxe', 'Deluxe'],
    ['midnight-lace', 'Midnight Lace'],
  ] as const) {
    await t.kv.put(
      kvKeys.template(id, '1.0.0'),
      JSON.stringify({ ...starter, manifest: { ...starter.manifest, id, name } }),
    )
    await t.db.insert(schema.templates).values({
      id: `tpl_${id}`,
      slug: id,
      name,
      occasions: id === 'deluxe' ? ['wedding', 'engagement'] : ['wedding', 'engagement', 'anniversary'],
      tier: id === 'deluxe' ? 'premium' : 'free',
      status: 'published',
      currentVersion: '1.0.0',
    })
  }
  await t.db.insert(schema.featureFlags).values({ key: 'beta_unlimited', enabled: true })
  const env: Env = {
    ENVIRONMENT: 'dev',
    APP_ORIGIN: APP,
    API_ORIGIN: 'http://localhost:8787',
    ADMIN_ORIGIN: 'http://localhost:5174',
    RENDER_ORIGIN: 'http://localhost:8788',
    EVENT_URL: 'http://{slug}.localhost:8788/',
    COOKIE_DOMAIN: '',
    DB: t.d1,
    KV: t.kv,
    MEDIA: t.r2,
    BETTER_AUTH_SECRET: 'test-secret-that-is-long-enough-for-better-auth',
  }

  async function signIn(email: string, origin = APP) {
    const send = (path: string, body: unknown) =>
      app.request(
        `http://localhost:8787${path}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin },
          body: JSON.stringify(body),
        },
        env,
      )
    await send('/v1/auth/email-otp/send-verification-otp', { email, type: 'sign-in' })
    const code =
      outbox
        .at(-1)
        ?.text.match(/(\d{3}) (\d{3})/)
        ?.slice(1)
        .join('') ?? ''
    const res = await send('/v1/auth/sign-in/email-otp', { email, otp: code })
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ')
    return client(cookie, origin)
  }

  function client(cookie: string, origin = APP, headers: Record<string, string> = {}) {
    const call = (method: string, path: string, body?: unknown) =>
      app.request(
        `http://localhost:8787${path}`,
        {
          method,
          headers: {
            origin,
            cookie,
            ...headers,
            ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        },
        env,
      )
    return {
      cookie,
      /**
       * Another page for an account that already has one, as accounts from before 26 Dec 2026 may hold (one
       * account, one page since). The other pages step aside while the real route makes it.
       */
      addPage: async (body: unknown) => {
        const me = (await (await call('GET', '/v1/me')).json()) as { user: { id: string } }
        const mine = (await t.db.select().from(schema.workspaces).all()).find(
          (w) => w.ownerUserId === me.user.id,
        )
        if (!mine) return call('POST', '/v1/events', body)
        const workspaceId = mine.id
        await t.db
          .insert(schema.users)
          .values({ id: 'usr_aside', name: 'Aside', email: 'aside@example.com' })
          .onConflictDoNothing()
        await t.db
          .insert(schema.workspaces)
          .values({ id: 'wsp_aside', name: 'Aside', ownerUserId: 'usr_aside' })
          .onConflictDoNothing()
        const move = 'UPDATE events SET workspace_id = ? WHERE workspace_id = ?'
        await t.d1.prepare(move).bind('wsp_aside', workspaceId).run()
        try {
          return await call('POST', '/v1/events', body)
        } finally {
          await t.d1.prepare(move).bind(workspaceId, 'wsp_aside').run()
        }
      },
      get: (p: string) => call('GET', p),
      post: (p: string, b?: unknown) => call('POST', p, b ?? {}),
      put: (p: string, b: unknown) => call('PUT', p, b),
      patch: (p: string, b: unknown) => call('PATCH', p, b),
      del: (p: string) => call('DELETE', p),
      form: (p: string, form: FormData) =>
        app.request(
          `http://localhost:8787${p}`,
          { method: 'POST', headers: { origin, cookie, ...headers }, body: form },
          env,
        ),
      /** The same session with extra headers (e.g. a Cloudflare Access token) or another origin. */
      with: (h: Record<string, string>, o = origin) => client(cookie, o, { ...headers, ...h }),
    }
  }

  return { ...t, app, env, outbox, signIn, client }
}

/** A signed-in staff member who has passed 2-step login (build roadmap Part 2 tests). */
export async function staffClient(
  api: Awaited<ReturnType<typeof testApi>>,
  email: string,
  role: 'super_admin' | 'support' | 'designer' | 'lead_reviewer' | 'moderator' | 'finance',
) {
  const client = await api.signIn(email, ADMIN)
  const user = (await api.db.select().from(schema.users).all()).find((u) => u.email === email)!
  await api.db
    .insert(schema.staff)
    .values({ id: `stf_${role.replace('_', '')}0001`, userId: user.id, role, twoFactorEnabled: true })
  const session = (await api.db.select().from(schema.sessions).all())
    .filter((s) => s.userId === user.id)
    .at(-1)!
  await api.kv.put(`staff2fa:${session.id}`, '1')
  return client
}
