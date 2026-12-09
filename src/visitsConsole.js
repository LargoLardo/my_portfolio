// The visit log in the browser console. On the live site, open DevTools and run
// `await visits('your key')`. The key is remembered in this browser, so later page loads read the log
// and list the commands by themselves.
import { KEY_STORE } from './visit.js'

const DAY = 86_400_000
// Views from one network this close together are one occasion: a session, or a few reloads.
const OCCASION_GAP = 30 * 60_000

const HELP = `visit log commands
await visits('key')     load the log with your key (remembered in this browser afterwards)
await visits()          reload the log
visits.summary()        totals, unique visitors and top places
visits.list(n)          the n most recent views, newest first (default 25, 'all' for every one)
visits.since('7d')      views in the past 7 days, or since a date like '2026-11-01'
visits.find('text')     views with any field containing the text
visits.places()         views by location
visits.sources()        views by ?via= tag and referring site
visits.networks()       networks (IP addresses) that came back on separate occasions, 30+ min apart
visits.json()           the raw records as plaintext JSON
visits.records          the records as an array, e.g. visits.records.filter(v => v.country === 'CA')
visits.download()       save the log as a .json file
await visits.delete(id) delete records by id (the 8-character id from the tables is enough)
await visits.clear()    delete every record (downloads a backup first)
visits.forget()         remove the remembered key from this browser (your views count again)
visits.help()           show this list`

let records = []
let key = null

const savedKey = () => {
  try {
    return localStorage.getItem(KEY_STORE)
  } catch {
    return null
  }
}

const dropKey = () => {
  key = null
  try {
    localStorage.removeItem(KEY_STORE)
  } catch {
    // Nothing was remembered.
  }
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

async function request(method, body) {
  const response = await fetch('/api/visits', {
    method,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${key}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  if (response.status === 401) {
    dropKey()
    throw new Error("That key isn't accepted. Run await visits('your key') again.")
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error ?? `The visit log request failed with HTTP ${response.status}.`)
  return data
}

const stamp = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short',
})
const when = visit => stamp.format(new Date(visit.time)).replace(',', '')
const place = visit => [visit.city, visit.region, visit.country].filter(Boolean).join(', ') || 'unknown'
const device = visit => (/Mobi|Android|iPhone|iPad/.test(visit.agent ?? '') ? 'mobile' : 'desktop')
const site = visit => {
  try {
    const host = new URL(visit.referrer).hostname.replace(/^www\./, '')
    return host === location.hostname.replace(/^www\./, '') ? null : host
  } catch {
    return null
  }
}
const source = visit => (visit.via ? `via ${visit.via}` : site(visit) ? `from ${site(visit)}` : 'direct')
// An IPv4 address is its own network. Phones and many home routers rotate the second half of an
// IPv6 address, often daily, so there the network is the first half, the /64.
const network = (ip) => {
  if (!ip?.includes(':')) return ip ?? null
  const [head, tail] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups = tail === undefined ? left : [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
  return `${groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, '')).join(':')}::/64`
}

const table = list => {
  if (!list.length) return console.log('No matching views.')
  console.table(Object.fromEntries([...list].reverse().map(visit => [
    visit.id.slice(0, 8),
    { time: when(visit), ip: visit.ip ?? '', place: place(visit), page: visit.path, device: device(visit), source: source(visit) },
  ])))
}

const tally = (list, label) => {
  const counts = new Map()
  for (const visit of list) counts.set(label(visit), (counts.get(label(visit)) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])
}
const tallyTable = rows => console.table(Object.fromEntries(rows.map(([name, views]) => [name, { views }])))

const sinceDate = value => {
  const days = /^(\d+)d$/.exec(value ?? '')
  const start = days ? Date.now() - Number(days[1]) * DAY : Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value)
  if (Number.isNaN(start)) throw new Error("Give a span like '7d' or a date like '2026-11-01'.")
  return records.filter(visit => Date.parse(visit.time) >= start)
}

const today = () => new Date().toISOString().slice(0, 10)

const commands = {
  summary() {
    const visitors = new Set(records.map(visit => visit.visitor ?? visit.id)).size
    const within = days => records.filter(visit => Date.now() - Date.parse(visit.time) < days * DAY).length
    console.log(`${plural(records.length, 'view')} from ${plural(visitors, 'visitor')}`)
    if (!records.length) return
    const last = records.at(-1)
    console.log(`last view ${when(last)} from ${place(last)}\npast day ${within(1)} · past week ${within(7)} · past month ${within(30)}`)
    console.log('top places')
    tallyTable(tally(records, place).slice(0, 5))
  },
  list(count = 25) {
    table(count === 'all' ? records : records.slice(-Number(count)))
  },
  since(value) {
    table(sinceDate(value))
  },
  find(text) {
    const needle = String(text).toLowerCase()
    table(records.filter(visit => JSON.stringify(visit).toLowerCase().includes(needle)))
  },
  places() {
    tallyTable(tally(records, place))
  },
  networks() {
    const seen = new Map()
    for (const visit of records) {
      const key = network(visit.ip)
      if (!key) continue
      const entry = seen.get(key) ?? { occasions: 0, views: 0, ips: new Set(), last: null }
      if (!entry.last || Date.parse(visit.time) - Date.parse(entry.last.time) > OCCASION_GAP) entry.occasions += 1
      entry.views += 1
      entry.ips.add(visit.ip)
      entry.first ??= visit
      entry.last = visit
      seen.set(key, entry)
    }
    const back = [...seen].filter(([, entry]) => entry.occasions > 1).sort((a, b) => b[1].occasions - a[1].occasions)
    if (!back.length) return console.log('No network has come back on a separate occasion yet.')
    console.table(Object.fromEntries(back.map(([key, entry]) => [key, {
      occasions: entry.occasions, views: entry.views, first: when(entry.first), last: when(entry.last), place: place(entry.last),
      ...(entry.ips.size > 1 && { addresses: entry.ips.size }),
    }])))
    console.log("visits.find('address') lists every view from one of them.")
  },
  sources() {
    tallyTable(tally(records, source))
  },
  json() {
    console.log(JSON.stringify(records, null, 2))
  },
  download(name = `visits-${today()}.json`) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([`${JSON.stringify(records, null, 2)}\n`], { type: 'application/json' }))
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    console.log(`Saved ${records.length} records as ${name}.`)
  },
  async delete(...prefixes) {
    const ids = []
    for (const prefix of prefixes.map(String)) {
      const matches = records.filter(visit => visit.id.startsWith(prefix))
      if (prefix.length >= 4 && matches.length === 1) ids.push(matches[0].id)
      else console.log(`Skipped ${prefix}: ${matches.length > 1 ? 'it matches more than one record, use more characters' : 'no record has that id'}.`)
    }
    if (!ids.length) return
    const { deleted } = await request('DELETE', { ids })
    records = await request('GET')
    console.log(`Deleted ${plural(deleted, 'record')}. ${records.length} left.`)
  },
  async clear() {
    if (!confirm(`Delete all ${records.length} visit records? A backup .json downloads first.`)) return
    commands.download(`visits-backup-${today()}.json`)
    const { deleted } = await request('DELETE', { all: true })
    records = []
    console.log(`Deleted ${plural(deleted, 'record')}.`)
  },
  forget() {
    dropKey()
    console.log('The visits key is no longer remembered in this browser.')
  },
  help() {
    console.log(HELP)
  },
}

// Called on page load in a browser that remembers the key.
export async function resume() {
  try {
    await open()
  } catch (error) {
    console.warn(`Visit log: ${error.message}`)
  }
}

export async function open(nextKey) {
  key = nextKey ?? key ?? savedKey()
  if (!key) throw new Error("Pass your key the first time: await visits('your key')")
  records = await request('GET')
  try {
    localStorage.setItem(KEY_STORE, key)
  } catch {
    // The key just won't be remembered next time.
  }
  Object.assign(window.visits, commands)
  Object.defineProperty(window.visits, 'records', { get: () => records, configurable: true })
  commands.summary()
  console.log(`\n${HELP}`)
}
