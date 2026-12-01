// Owner-only access to the visit log for the browser console reader (src/visitsConsole.js).
// GET returns every record; DELETE takes { ids: [...] } or { all: true }.
import { LOG, isOwner, redis, storeReady } from '../lib/visitStore.js'

const deny = () => Response.json({ error: 'Unauthorized' }, { status: 401 })
const missingStore = () => Response.json({ error: 'No Redis store is connected to this project.' }, { status: 503 })
const noStore = { 'cache-control': 'no-store' }

export async function GET(request) {
  if (!isOwner(request)) return deny()
  if (!storeReady) return missingStore()
  const records = (await redis('LRANGE', LOG, 0, -1)).map(entry => JSON.parse(entry))
  return Response.json(records, { headers: noStore })
}

export async function DELETE(request) {
  if (!isOwner(request)) return deny()
  if (!storeReady) return missingStore()
  const { ids, all } = await request.json().catch(() => ({}))

  if (all === true) {
    const deleted = await redis('LLEN', LOG)
    await redis('DEL', LOG)
    return Response.json({ deleted }, { headers: noStore })
  }
  if (!Array.isArray(ids) || !ids.length) return Response.json({ error: 'Send { ids: [...] } or { all: true }.' }, { status: 400 })

  // LREM needs the exact stored string, so find each record's entry first.
  const wanted = new Set(ids)
  let deleted = 0
  for (const entry of await redis('LRANGE', LOG, 0, -1)) {
    if (wanted.has(JSON.parse(entry).id)) deleted += await redis('LREM', LOG, 1, entry)
  }
  return Response.json({ deleted }, { headers: noStore })
}
