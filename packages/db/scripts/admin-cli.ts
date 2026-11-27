/**
 * Team and settings from the command line, for the first production setup (task 1.25) and until
 * admin has screens for them (phase 2, task 2.15). Local dev data unless --env is given.
 *
 *   pnpm staff add you@example.com super_admin --env production
 *   pnpm staff remove someone@example.com --env production
 *   pnpm staff reset-2step someone@example.com --env production   (lost phone, or start again)
 *   pnpm staff list --env production
 *   pnpm flag set beta_unlimited on --env production
 *   pnpm flag list --env production
 */
import { newId } from '@linksmyevent/content'
import { d1Query, d1Run, plainArgs, sqlValue, targetFrom } from '../src/cli'
import { STAFF_ROLES } from '../src/schema'

const argv = process.argv.slice(2)
const target = targetFrom(argv)
const [area, command, ...rest] = plainArgs(argv)
const where = target === 'local' ? 'local dev' : target
const fail = (message: string) => {
  console.error(message)
  process.exit(1)
}

if (area === 'staff' && command === 'add') {
  const [email, role] = rest
  if (!email || !role || !(STAFF_ROLES as readonly string[]).includes(role))
    fail(`Usage: pnpm staff add <email> <${STAFF_ROLES.join('|')}> [--env production]`)
  d1Run(
    target,
    `INSERT INTO staff (id, user_id, role, two_factor_enabled, created_at)
SELECT ${sqlValue(newId('stf'))}, id, ${sqlValue(role)}, 0, ${sqlValue(new Date().toISOString())} FROM users WHERE lower(email) = lower(${sqlValue(email)})
ON CONFLICT(user_id) DO UPDATE SET role = excluded.role;`,
  )
  const [row] = d1Query<{ role: string }>(
    target,
    `SELECT s.role FROM staff s JOIN users u ON u.id = s.user_id WHERE lower(u.email) = lower(${sqlValue(email)})`,
  )
  if (!row)
    fail(
      `Nobody has signed in as ${email} on ${where} yet. Open the admin panel, sign in once with the email code, then run this again.`,
    )
  console.log(
    `${email} is ${row!.role} on ${where}. They set up 2-step login the first time they open admin.`,
  )
} else if (area === 'staff' && command === 'remove') {
  const [email] = rest
  if (!email) fail('Usage: pnpm staff remove <email> [--env production]')
  d1Run(
    target,
    `DELETE FROM staff WHERE user_id IN (SELECT id FROM users WHERE lower(email) = lower(${sqlValue(email)}));`,
  )
  console.log(`${email} is no longer on the team on ${where}.`)
} else if (area === 'staff' && command === 'reset-2step') {
  // A lost phone, or starting again: the next time they open admin it shows a new QR code.
  const [email] = rest
  if (!email) fail('Usage: pnpm staff reset-2step <email> [--env production]')
  const [row] = d1Query<{ id: string }>(
    target,
    `SELECT s.id FROM staff s JOIN users u ON u.id = s.user_id WHERE lower(u.email) = lower(${sqlValue(email)})`,
  )
  if (!row) fail(`${email} isn't on the team on ${where}.`)
  d1Run(
    target,
    `UPDATE staff SET two_factor_enabled = 0, totp_secret = NULL, totp_last_step = NULL WHERE id = ${sqlValue(row!.id)};`,
  )
  console.log(
    `2-step login is reset for ${email} on ${where}. They delete the old entry in their authenticator app, open admin and scan the new QR code.`,
  )
} else if (area === 'staff' && command === 'list') {
  const rows = d1Query<{ email: string; role: string; two_step: number }>(
    target,
    'SELECT u.email, s.role, s.two_factor_enabled AS two_step FROM staff s JOIN users u ON u.id = s.user_id ORDER BY s.role, u.email',
  )
  console.log(
    rows.length
      ? rows
          .map((r) => `${r.role.padEnd(12)} ${r.email}${r.two_step ? '' : '  (2-step not set up yet)'}`)
          .join('\n')
      : 'No staff yet.',
  )
} else if (area === 'flag' && command === 'set') {
  const [key, value] = rest
  if (!key || (value !== 'on' && value !== 'off'))
    fail('Usage: pnpm flag set <key> on|off [--env production]')
  d1Run(
    target,
    `INSERT INTO feature_flags (key, enabled, rules) VALUES (${sqlValue(key)}, ${value === 'on' ? 1 : 0}, '{}')
ON CONFLICT(key) DO UPDATE SET enabled = excluded.enabled;`,
  )
  console.log(`${key} is ${value} on ${where}.`)
} else if (area === 'flag' && command === 'list') {
  const rows = d1Query<{ key: string; enabled: number }>(
    target,
    'SELECT key, enabled FROM feature_flags ORDER BY key',
  )
  console.log(
    rows.length ? rows.map((r) => `${r.enabled ? 'on ' : 'off'} ${r.key}`).join('\n') : 'No flags yet.',
  )
} else {
  fail(
    'Use: pnpm staff add|remove|reset-2step|list …, or pnpm flag set|list … (add --env staging or --env production).',
  )
}
