// Messages typed into the home page's terminal prompt, kept as a Redis list ('portfolio:messages') in
// the Upstash store connected through Vercel Storage, the same store as the visit log. Each record is
// just { id, time, text }; nothing about the sender is kept. Read them in the store's data browser.
import { env } from 'node:process'

const LIST = 'portfolio:messages'
const MAX_LENGTH = 500
// Only the newest messages are kept, so a flood of junk can't grow the list without end.
const KEEP = 1000
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit/i

const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN

const reply = (status, body) => Response.json(body, { status })

export async function POST(request) {
  if (!url || !token) return reply(503, { error: 'No Redis store is connected to this project.' })
  if (BOT.test(request.headers.get('user-agent') ?? '')) return reply(403, { error: 'No bots, sorry.' })

  const text = (await request.json().catch(() => null))?.text
  const message = typeof text === 'string' ? text.trim().slice(0, MAX_LENGTH) : ''
  if (!message) return reply(400, { error: 'Send { "text": "..." }.' })

  const record = { id: crypto.randomUUID(), time: new Date().toISOString(), text: message }
  // One round trip: append the message, then trim the list to the newest KEEP.
  const response = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify([['RPUSH', LIST, JSON.stringify(record)], ['LTRIM', LIST, -KEEP, -1]]),
  }).catch(() => null)
  const results = await response?.json().catch(() => null)
  if (!response?.ok || !Array.isArray(results) || results.some(result => result.error)) {
    return reply(502, { error: 'The message could not be saved.' })
  }
  return reply(201, { ok: true })
}
