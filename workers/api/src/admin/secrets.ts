/** AES-GCM for small secrets kept in D1 (staff authenticator secrets). */
const enc = new TextEncoder()

async function key(secret: string) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`staff-totp:${secret}`))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const unb64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

export async function seal(secret: string, plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(secret), enc.encode(plain)),
  )
  return `${b64(iv)}.${b64(data)}`
}

export async function open(secret: string, sealed: string): Promise<string | null> {
  const [iv, data] = sealed.split('.')
  if (!iv || !data) return null
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(iv) },
      await key(secret),
      unb64(data),
    )
    return new TextDecoder().decode(plain)
  } catch {
    return null
  }
}
