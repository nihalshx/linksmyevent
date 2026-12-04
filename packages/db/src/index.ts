import { drizzle } from 'drizzle-orm/d1'
import * as schema from './schema'

export * from './queries'
export * from './app-queries'
export * from './admin-queries'
export * from './team-queries'
export * from './blog-queries'
export * from './support-queries'
export * from './data-queries'
export * from './wish-queries'
export * from './reply-queries'
export * from './version-queries'
export * from './build-queries'
export * from './album-queries'
export * from './staff-queries'
export * from './billing-queries'
export { schema }

export function createDb(d1: D1Database) {
  return drizzle(d1, { schema })
}
export * from './backup'
export * from './site'
