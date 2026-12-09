// Appends one page view to the visit log (lib/visitStore.js). Read it from the browser console with
// `await visits('your VISITS_KEY')` on the live site.
import { randomUUID } from 'node:crypto'
import { env } from 'node:process'
import { LOG, redis, storeReady } from '../lib/visitStore.js'

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit/i

const clip = (value, length) => (typeof value === 'string' && value ? value.slice(0, length) : null)

// Vercel overwrites these with the visitor's real address, so a client can't spoof them.
const address = request => clip(request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim(), 45)

// Vercel adds approximate location headers from the visitor's IP.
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
  const agent = request.headers.get('user-agent') ?? ''
  // Only the live site counts; preview deployments, crawlers and a missing store are skipped quietly.
  if (env.VERCEL_ENV !== 'production' || !storeReady || BOT.test(agent)) return new Response(null, { status: 204 })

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
    ip: address(request),
    referrer: clip(body.referrer, 300),
    city: geo(request, 'city'),
    region: geo(request, 'country-region'),
    country: geo(request, 'country'),
    timezone: geo(request, 'timezone'),
    agent: clip(agent, 300),
  }

  try {
    await redis('RPUSH', LOG, JSON.stringify(visit))
    return new Response(null, { status: 204 })
  } catch {
    return new Response(null, { status: 502 })
  }
}
