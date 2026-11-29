/**
 * `lme-template upload <dir> --env staging|production` (phase 1: the design team's way in until
 * the studio, task 2.14). docs/03-template-spec.md: the checker must pass, the files go to KV at
 * tpl:<id>@<version>, and the design waits for review; a staff member publishes it in admin.
 *
 * A version that is live is never replaced: pages using it keep exactly what they had. Change the
 * version in template.json for every change.
 */
import { kvKeys, type TemplateBundle } from '@linksmyevent/renderer'
import { newId } from '@linksmyevent/content'
import { sqlValue } from '@linksmyevent/db/cli'
import type { CheckReport } from './check/types'

export interface Existing {
  status: string
  current_version: string | null
  /** Free or premium, as chosen in admin (uploads keep that choice). */
  tier?: string
}

/** Why this upload can't go ahead, or null. */
export function uploadProblem(
  bundle: TemplateBundle,
  existing: Existing | undefined,
  report: CheckReport,
): string | null {
  const { id, version } = bundle.manifest
  if (!report.passed) return `${id} ${version} didn't pass the checker. Fix what it says, then upload again.`
  if (existing?.status === 'published' && existing.current_version === version) {
    return `${id} ${version} is live on couples' pages and can't be replaced. Change "version" in template.json (for example to the next number) and upload again.`
  }
  // The checker uses template.json's tier; admin's choice is what couples get, so check that too.
  if (existing?.tier === 'free' && report.weightKb !== undefined && report.weightKb > 1024) {
    return `${id} ${version} weighs about ${(report.weightKb / 1024).toFixed(1)} MB, but ${id} is Free in admin and free designs must stay under 1 MB. Make the pictures smaller, or make it Premium in admin first.`
  }
  return null
}

/** The rows for one upload: the design (new, or back to review unless it's live) and this version. */
export function uploadSql(bundle: TemplateBundle, report: CheckReport, now = new Date()): string {
  const m = bundle.manifest
  const at = sqlValue(now.toISOString())
  const summary = {
    passed: report.passed,
    generatedAt: report.generatedAt,
    ...(report.weightKb !== undefined ? { weightKb: report.weightKb } : {}),
    checks: report.checks.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      messages: c.messages.slice(0, 5),
    })),
  }
  return [
    `INSERT INTO templates (id, slug, name, occasions, tags, tier, status, current_version, created_at)
VALUES (${sqlValue(`tpl_${m.id.replace(/-/g, '')}`.slice(0, 24))}, ${sqlValue(m.id)}, ${sqlValue(m.name)}, ${sqlValue(JSON.stringify(m.occasions))}, ${sqlValue(JSON.stringify(m.tags ?? []))}, ${sqlValue(m.tier ?? 'free')}, 'in_review', ${sqlValue(m.version)}, ${at})
ON CONFLICT(slug) DO UPDATE SET
  name = excluded.name, occasions = excluded.occasions, tags = excluded.tags,
  status = CASE WHEN templates.status = 'published' THEN 'published' ELSE 'in_review' END,
  current_version = CASE WHEN templates.status = 'published' THEN templates.current_version ELSE excluded.current_version END;`,
    `INSERT INTO template_versions (id, template_id, version, r2_key, manifest, check_report, created_at)
SELECT ${sqlValue(newId('tpv'))}, id, ${sqlValue(m.version)}, ${sqlValue(`kv:${kvKeys.template(m.id, m.version)}`)}, ${sqlValue(JSON.stringify(m))}, ${sqlValue(JSON.stringify(summary))}, ${at}
FROM templates WHERE slug = ${sqlValue(m.id)}
ON CONFLICT(template_id, version) DO UPDATE SET manifest = excluded.manifest, check_report = excluded.check_report, created_at = excluded.created_at;`,
  ].join('\n')
}

export async function upload(dir: string, argv: string[]) {
  const { d1Query, d1Run, kvPut, targetFrom } = await import('@linksmyevent/db/cli')
  const { buildBundle } = await import('./bundle')
  const { checkTemplate, printReport } = await import('./check/index')
  const target = targetFrom(argv)
  const bundle = buildBundle(dir)
  const { id, version, name } = bundle.manifest
  console.log(`Checking ${name} (${id} ${version})…`)
  const report = await checkTemplate(dir, { lighthouse: !argv.includes('--no-lighthouse') })
  printReport(report)
  const [existing] = d1Query<Existing>(
    target,
    `SELECT status, current_version, tier FROM templates WHERE slug = ${sqlValue(id)}`,
  )
  const problem = uploadProblem(bundle, existing, report)
  if (problem) throw new Error(problem)
  console.log(`Uploading ${id} ${version} to ${target}…`)
  kvPut(target, kvKeys.template(id, version), JSON.stringify(bundle))
  d1Run(target, uploadSql(bundle, report))
  console.log(
    existing?.status === 'published'
      ? `Done. ${name} ${version} is uploaded; couples still get ${existing.current_version} until someone publishes ${version} in admin → Designs.`
      : `Done. ${name} ${version} is waiting for review: publish it in admin → Designs.`,
  )
}
