import { Icon } from '@linksmyevent/ui'
import type { Ops } from '../lib/types'
import { ago, when } from '../lib/words'

const HOUR = 3_600_000
const size = (bytes: number) =>
  bytes > 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

type Tone = 'ok' | 'warn' | 'bad'

function Line({ tone, title, detail }: { tone: Tone; title: string; detail: string }) {
  return (
    <li className="ops-line" data-tone={tone}>
      <Icon name={tone === 'ok' ? 'check' : 'alert'} size={18} />
      <span>
        <strong>{title}</strong>
        <span className="muted small">{detail}</span>
      </span>
    </li>
  )
}

/** Is the platform looking after itself? Nightly backup and the 10-minute event page check (task 1.24). */
export function OpsStatus({ ops, now = Date.now() }: { ops: Ops; now?: number }) {
  const b = ops.backup
  const p = ops.pages
  const backup: [Tone, string, string] = !b
    ? ['warn', 'No backup yet', 'The first one runs tonight at 1:47 am.']
    : !b.ok
      ? [
          'bad',
          `Backup failed ${ago(b.at, now)}`,
          `${b.error}${b.lastGood?.ok ? ` Last good backup: ${ago(b.lastGood.at, now)}.` : ''}`,
        ]
      : now - Date.parse(b.at) > 36 * HOUR
        ? [
            'warn',
            `Last backup ${ago(b.at, now)}`,
            'Backups should run every night. Check the API worker’s logs.',
          ]
        : [
            'ok',
            `Backed up ${ago(b.at, now)}`,
            `${size(b.bytes)} · ${b.rows.toLocaleString('en-IN')} rows · kept 30 days`,
          ]
  const pages: [Tone, string, string] = !p
    ? ['warn', 'Event pages not checked yet', 'A check runs every 10 minutes once deployed.']
    : !p.ok
      ? ['bad', `Event pages failing since ${ago(p.failingSince ?? p.at, now)}`, p.error ?? 'Check Sentry.']
      : now - Date.parse(p.at) > HOUR
        ? [
            'warn',
            `Event pages last checked ${ago(p.at, now)}`,
            'The 10-minute check has stopped. Check the render worker.',
          ]
        : ['ok', `Event pages working`, `Checked ${ago(p.at, now)} · ${p.ms} ms · ${when(p.at)}`]
  return (
    <ul className="ops" aria-label="Platform health">
      <Line tone={backup[0]} title={backup[1]} detail={backup[2]} />
      <Line tone={pages[0]} title={pages[1]} detail={pages[2]} />
    </ul>
  )
}
