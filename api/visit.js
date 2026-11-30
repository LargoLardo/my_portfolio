// Appends one page view to the visit log, a Redis list in the Upstash store connected to this
// project through Vercel Storage. Nothing here ever trims or expires the list; records only go
// away through `npm run visits -- delete` or `clear`. Read the log with `npm run visits`.
import { randomUUID } from 'node:crypto'
import { env } from 'node:process'

const VISITS_KEY = 'portfolio:visits'
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit/i

const clip = (value, length) => (typeof value === 'string' && value ? value.slice(0, length) : null)

// Vercel adds approximate location headers from the visitor's IP; the IP itself is not stored.
const geo = (request, name) => {
  const value = request.headers.get(`x-vercel-ip-${name}`)
  if (!value) return null
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export async function POST(request) {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  const agent = request.headers.get('user-agent') ?? ''
  // Only the live site counts; preview deployments, crawlers and a missing store are skipped quietly.
  if (env.VERCEL_ENV !== 'production' || !url || !token || BOT.test(agent)) return new Response(null, { status: 204 })

  let body = {}
  try {
    body = JSON.parse(await request.text()) ?? {}
  } catch {
    // A malformed beacon still counts as a view.
  }

  const visit = {
    id: randomUUID(),
    time: new Date().toISOString(),
    visitor: clip(body.visitor, 40),
    path: clip(body.path, 200) ?? '/',
    via: clip(body.via, 80),
    referrer: clip(body.referrer, 300),
    city: geo(request, 'city'),
    region: geo(request, 'country-region'),
    country: geo(request, 'country'),
    timezone: geo(request, 'timezone'),
    agent: clip(agent, 300),
  }

  const saved = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(['RPUSH', VISITS_KEY, JSON.stringify(visit)]),
  })
  return new Response(null, { status: saved.ok ? 204 : 502 })
}
