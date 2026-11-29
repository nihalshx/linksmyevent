/**
 * Prints seed SQL for local and staging databases. Safe to run twice.
 *   pnpm --filter @linksmyevent/db seed:local
 * SEED_ADMIN_EMAIL sets the first super admin (default admin@linksmyevent.com).
 */
import { seedSql } from './seed-sql.ts'

const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@linksmyevent.com'
console.log(seedSql({ adminEmail, now: new Date().toISOString() }).join('\n'))
