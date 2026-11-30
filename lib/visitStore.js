// The visit log: a Redis list in the Upstash store connected to this project through Vercel Storage.
// Nothing trims or expires it; records only go away through visits.delete() or visits.clear().
import { createHash, timingSafeEqual } from 'node:crypto'
import { env } from 'node:process'

export const LOG = 'portfolio:visits'

const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
export const storeReady = Boolean(url && token)

export async function redis(...command) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
  })
  const { result, error } = await response.json().catch(() => ({ error: `HTTP ${response.status}` }))
  if (!response.ok || error) throw new Error(`Redis ${command[0]} failed: ${error ?? response.status}`)
  return result
}

// Reading or deleting the log needs a bearer key: the store's own KV_REST_API_TOKEN (shown on the
// database's page in Vercel), or a VISITS_KEY environment variable if one is set.
export function isOwner(request) {
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!given) return false
  const digest = value => createHash('sha256').update(value).digest()
  return [token, env.VISITS_KEY].filter(Boolean).some(key => timingSafeEqual(digest(given), digest(key)))
}
