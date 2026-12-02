import type { EventContent } from '@linksmyevent/content'
import {
  createDb,
  designVersions,
  getDesignLook,
  getTemplateBySlug,
  isFlagOn,
  saveDesignLook,
  saveDesignVersion,
} from '@linksmyevent/db'
import {
  LOOK_FONTS,
  LookSchema,
  PART_ID,
  kvKeys,
  readLook,
  renderEventPage,
  type Look,
  type TemplateBundle,
} from '@linksmyevent/renderer'
import {
  SERVER_SAMPLES,
  checkUpload,
  uploadProblem,
  type CheckResult,
  type DesignFiles,
} from '@linksmyevent/template-kit/server'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { eventUrl } from '../routes/events'
import { BROWSER_CHECKS } from './designer-report'
import type { Audit } from './website'

/**
 * The studio's visual editor (build roadmap Part 8, board StudioEditor). A look is saved as a draft on the
 * design's live version and checked with the same server checks as an upload; the browser checks (7, 9, 10)
 * come from the live version's stored report. "Send for review" saves the next version in review, which the
 * existing Publish makes live.
 */
type C = Context<AppEnv>
type LookGuard = (action: 'templates.look') => (c: C) => Response | null

const ANIMATIONS_FLAG = 'studio_animations'
const STALE = 'The design changed since this look was made. Open the editor again to carry your changes over.'
const CHECK_NAMES: Record<number, string> = {
  7: 'Lighthouse mobile',
  9: 'Works with reduced motion',
  10: 'No sideways scroll on phones',
}

type Report = {
  passed: boolean
  generatedAt: string
  weightKb?: number
  checks: CheckResult[]
  sentAs?: string
}

const encode = (s: string) => new TextEncoder().encode(s)
const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))

/** The design package of `bundle` at `version`, with this look. */
function filesFor(bundle: TemplateBundle, version: string, look: Look): DesignFiles {
  const files: DesignFiles = {}
  for (const [path, text] of Object.entries(bundle.files))
    if (path !== 'template.json' && path !== 'look.json') files[path] = encode(text)
  for (const [path, a] of Object.entries(bundle.assets)) files[path] = fromBase64(a.base64)
  files['template.json'] = encode(JSON.stringify({ ...bundle.manifest, version }))
  files['look.json'] = encode(JSON.stringify(look))
  return files
}

/** The next patch after every version the design has had: 1.2.0 → 1.2.1. */
export function nextPatch(versions: string[]): string {
  const parsed = versions
    .map((v) => v.split('.').map(Number))
    .filter((p) => p.length === 3 && p.every(Number.isInteger))
    .sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!)
  const [x, y, z] = parsed.at(-1) ?? [1, 0, 0]
  return `${x}.${y}.${z! + 1}`
}

/** Checks 1–6 and 8 now; 7, 9 and 10 carried from the live version's stored report. */
async function check(files: DesignFiles, base: { version: string; report: unknown }) {
  const server = await checkUpload(files)
  const stored = (base.report as { checks?: Partial<CheckResult>[] } | null)?.checks ?? null
  const carried: CheckResult[] = BROWSER_CHECKS.map((id) => {
    const found = stored?.find((c) => c.id === id)
    return found && (found.status === 'pass' || found.status === 'warn')
      ? {
          id,
          name: String(found.name ?? CHECK_NAMES[id]),
          status: found.status,
          messages: [`From version ${base.version}`],
        }
      : { id, name: CHECK_NAMES[id]!, status: 'fail', messages: [`Not on file for version ${base.version}`] }
  })
  const checks = [...server.checks, ...carried]
    .sort((a, b) => a.id - b.id)
    .map((ch) => ({ ...ch, messages: ch.messages.slice(0, 10) }))
  const report: Report = {
    passed: checks.every((ch) => ch.status !== 'fail'),
    generatedAt: new Date().toISOString(),
    ...(server.weightKb !== undefined ? { weightKb: server.weightKb } : {}),
    checks,
  }
  return { report, bundle: server.bundle }
}

export function registerLookRoutes(app: Hono<AppEnv>, { guard, audit }: { guard: LookGuard; audit: Audit }) {
  /** The design, its live version's bundle and stored report; or an error response. */
  async function live(c: C) {
    const denied = guard('templates.look')(c)
    if (denied) return { res: denied }
    const db = createDb(c.env.DB)
    const slug = c.req.param('slug') ?? ''
    const template = await getTemplateBySlug(db, slug)
    const version = template?.status === 'published' ? template.currentVersion : null
    const bundle = version ? await c.env.KV.get<TemplateBundle>(kvKeys.template(slug, version), 'json') : null
    if (!template || !version || !bundle)
      return {
        res: apiError(c, 404, 'not_found', 'The studio edits live designs. Publish this design first.'),
      }
    const report = (await designVersions(db, template.id)).find((v) => v.version === version)?.report ?? null
    return { db, slug, template, version, bundle, report }
  }

  /** A valid look for this design, or an error response. */
  async function readBody(c: C, bundle: TemplateBundle, db: ReturnType<typeof createDb>) {
    const raw = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>
    const parsed = LookSchema.safeParse(raw.look)
    if (!parsed.success) return { res: apiError(c, 400, 'invalid', 'Please check the look and try again.') }
    const parts = new Set(bundle.manifest.parts.map((p) => p.id))
    const unknown = Object.keys(parsed.data.parts).find((id) => !parts.has(id))
    if (unknown) return { res: apiError(c, 400, 'invalid', `This design has no part called “${unknown}”.`) }
    const animated = Object.values(parsed.data.parts).some((p) => p.anim)
    if (animated && !(await isFlagOn(db, ANIMATIONS_FLAG)))
      return { res: apiError(c, 400, 'animations_off', 'Animations aren’t switched on yet.') }
    return { look: parsed.data, raw }
  }

  app.get('/v1/admin/templates/:slug/look', async (c) => {
    const l = await live(c)
    if ('res' in l) return l.res
    const draft = await getDesignLook(l.db, l.template.id)
    let look: Look = readLook(l.bundle) ?? { v: 1, parts: {} }
    let dropped: string[] = []
    if (draft) {
      const saved = LookSchema.safeParse(draft.look)
      if (saved.success) {
        // A draft made on an older version carries over, without the parts this version no longer has.
        const parts = new Set(l.bundle.manifest.parts.map((p) => p.id))
        dropped = Object.keys(saved.data.parts).filter((id) => !parts.has(id))
        look = {
          v: 1,
          parts: Object.fromEntries(Object.entries(saved.data.parts).filter(([id]) => parts.has(id))),
        }
      }
    }
    return c.json({
      design: { slug: l.slug, name: l.template.name, version: l.version },
      parts: l.bundle.manifest.parts,
      palettes: l.bundle.manifest.palettes.map(({ id, name }) => ({ id, name })),
      fonts: LOOK_FONTS.map(({ id, name }) => ({ id, name })),
      animations: await isFlagOn(l.db, ANIMATIONS_FLAG),
      look,
      report: draft && draft.baseVersion === l.version ? draft.report : null,
      dropped,
    })
  })

  app.put('/v1/admin/templates/:slug/look', async (c) => {
    const l = await live(c)
    if ('res' in l) return l.res
    const body = await readBody(c, l.bundle, l.db)
    if ('res' in body) return body.res
    const { report } = await check(filesFor(l.bundle, l.version, body.look), l)
    await saveDesignLook(l.db, {
      templateId: l.template.id,
      baseVersion: l.version,
      look: body.look,
      report,
      updatedBy: c.get('staff').id,
    })
    await audit(c, 'template.look_save', 'template', l.slug, { version: l.version })
    return c.json({ look: body.look, report })
  })

  app.post('/v1/admin/templates/:slug/look/preview', async (c) => {
    const l = await live(c)
    if ('res' in l) return l.res
    const body = await readBody(c, l.bundle, l.db)
    if ('res' in body) return body.res
    const content: EventContent = structuredClone(SERVER_SAMPLES['wedding-5-functions.json']!)
    const palette = typeof body.raw.palette === 'string' ? body.raw.palette : ''
    content.look = {
      ...content.look,
      templateId: l.slug,
      palette: palette || l.bundle.manifest.palettes[0]!.id,
    }
    const render = c.env.RENDER_ORIGIN
    let html = renderEventPage({
      bundle: { ...l.bundle, files: { ...l.bundle.files, 'look.json': JSON.stringify(body.look) } },
      content,
      runtime: {
        eventId: 'evt_studiopreview',
        pageUrl: eventUrl(c.env, 'anu-rahul'),
        rsvpUrl: '#',
        showBadge: false,
        now: new Date(),
        assetBase: `${render}/_t/${l.slug}@${l.version}`,
        runtimeBase: `${render}/_lme`,
        icsBase: '#',
        reportUrl: '#',
        mediaUrl: () => '',
        preview: true,
      },
    })
    // The chosen part, outlined so the designer sees what they are changing.
    const highlight = typeof body.raw.highlight === 'string' ? body.raw.highlight : ''
    if (PART_ID.test(highlight) && l.bundle.manifest.parts.some((p) => p.id === highlight))
      html = html.replace(
        '</head>',
        `<style>[data-part="${highlight}"]{outline:2px dashed #C2410C;outline-offset:4px}</style></head>`,
      )
    return c.html(html, 200, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })
  })

  app.post('/v1/admin/templates/:slug/look/submit', async (c) => {
    const l = await live(c)
    if ('res' in l) return l.res
    const draft = await getDesignLook(l.db, l.template.id)
    if (!draft) return apiError(c, 409, 'no_draft', 'Save and check the look first.')
    if (draft.baseVersion !== l.version) return apiError(c, 409, 'stale', STALE)
    const sent = (draft.report as Report).sentAs
    if (sent) return apiError(c, 409, 'already_sent', `This look is already in review as version ${sent}.`)
    const look = LookSchema.safeParse(draft.look)
    if (!look.success) return apiError(c, 409, 'no_draft', 'Save and check the look first.')
    const version = nextPatch([
      l.version,
      ...(await designVersions(l.db, l.template.id)).map((v) => v.version),
    ])
    const { report, bundle } = await check(filesFor(l.bundle, version, look.data), l)
    if (!report.passed || !bundle)
      return c.json(
        {
          error: {
            code: 'checks_failed',
            message: 'Some checks didn’t pass. Fix them, then save and check again.',
          },
          report,
        },
        409,
      )
    const problem = uploadProblem(
      bundle,
      { status: l.template.status, current_version: l.template.currentVersion, tier: l.template.tier },
      report,
    )
    if (problem) return c.json({ error: { code: 'cannot_send', message: problem }, report }, 409)
    await c.env.KV.put(kvKeys.template(l.slug, version), JSON.stringify(bundle))
    const saved = await saveDesignVersion(l.db, bundle.manifest, report, { by: c.get('staff').id })
    // The draft stays, so the editor keeps showing the work; it can't be sent twice.
    await saveDesignLook(l.db, {
      templateId: l.template.id,
      baseVersion: l.version,
      look: look.data,
      report: { ...(draft.report as Report), sentAs: version },
      updatedBy: c.get('staff').id,
    })
    await audit(c, 'template.look_submit', 'template', l.slug, { version })
    return c.json({ design: { id: l.slug, version, status: saved.status } })
  })
}
