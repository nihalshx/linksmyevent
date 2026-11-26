export interface Env {
  ENVIRONMENT: 'dev' | 'staging' | 'production'
  /** The couple app origin allowed to make signed-in writes. */
  APP_ORIGIN: string
  DB: D1Database
  KV: KVNamespace
  MEDIA: R2Bucket
}
