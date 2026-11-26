export interface Env {
  ENVIRONMENT: 'dev' | 'staging' | 'production'
  /** linksmyevent.com in production, localhost in dev. */
  ROOT_DOMAIN: string
  KV: KVNamespace
  MEDIA: R2Bucket
}
