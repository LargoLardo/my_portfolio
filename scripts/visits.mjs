// Read and manage the portfolio visit log that api/visit.js writes. It talks to the Upstash Redis
// store directly, using KV_REST_API_URL and KV_REST_API_TOKEN from .env.local.
import { readFile, writeFile } from 'node:fs/promises'
import { argv, env, exit } from 'node:process'

const USAGE = `npm run visits                     totals, unique visitors and top places
npm run visits -- list [n|all]     the most recent views (default 25)
npm run visits -- since <date|7d>  views since a date (2026-11-01) or a number of days ago
npm run visits -- places           views by location
npm run visits -- sources          views by tagged link (?via=name) and referring site
npm run visits -- find <text>      views with any field containing the text
npm run visits -- json             the raw records as JSON
npm run visits -- repl             a Node console with \`visits\` loaded
npm run visits -- delete <id...>   delete records by id (the first 8 characters are enough)
npm run visits -- clear --yes      delete every record (a backup file is written first)

Each run saves the whole log to visits.json. Add --offline to read that file instead of the store.`

const KEY = 'portfolio:visits'
const FILE = new URL('../visits.json', import.meta.url)
const SITE = 'loganzhao.com'
const DAY = 86_400_000

const flags = new Set(argv.slice(2).filter(arg => arg.startsWith('--')))
const [command = 'summary', ...rest] = argv.slice(2).filter(arg => !arg.startsWith('--'))
const offline = flags.has('--offline')
const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN

const fail = message => {
  console.error(message)
  exit(1)
}

async function redis(...args) {
  if (offline) fail(`"${command}" needs the store, so it can't run with --offline.`)
  if (!url || !token) {
    fail('Missing KV_REST_API_URL and KV_REST_API_TOKEN. Copy them into .env.local from Vercel → Storage → your Redis store → .env.local, or add --offline to read visits.json.')
  }
  const response = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(args) })
  const { result, error } = await response.json().catch(() => ({ error: `HTTP ${response.status}` }))
  if (error || !response.ok) fail(`Redis ${args[0]} failed: ${error ?? `HTTP ${response.status}`}`)
  return result
}

const rawVisits = () => redis('LRANGE', KEY, 0, -1)
const save = (visits, file = FILE) => writeFile(file, `${JSON.stringify(visits, null, 2)}\n`)

async function load() {
  if (offline) {
    try {
      return JSON.parse(await readFile(FILE, 'utf8'))
    } catch {
      fail('No visits.json yet. Run once without --offline to download the log.')
    }
  }
  const visits = (await rawVisits()).map(line => JSON.parse(line))
  await save(visits)
  return visits
}

const stamp = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short',
})
const when = visit => stamp.format(new Date(visit.time)).replace(',', '')
const place = visit => [visit.city, visit.region, visit.country].filter(Boolean).join(', ') || 'unknown place'
const device = visit => (/Mobi|Android|iPhone|iPad/.test(visit.agent ?? '') ? 'mobile' : 'desktop')
const site = visit => {
  try {
    const host = new URL(visit.referrer).hostname.replace(/^www\./, '')
    return host === SITE ? null : host
  } catch {
    return null
  }
}
const source = visit => (visit.via ? `via ${visit.via}` : site(visit) ? `from ${site(visit)}` : 'direct')
const line = visit => [visit.id.slice(0, 8), when(visit), place(visit).padEnd(30), (visit.path ?? '/').padEnd(7), device(visit).padEnd(7), source(visit)].join('  ')
const show = list => (list.length ? list.forEach(visit => console.log(line(visit))) : console.log('No matching views.'))

function tally(list, key) {
  const counts = new Map()
  for (const visit of list) counts.set(key(visit), (counts.get(key(visit)) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1])
}
const showTally = rows => rows.forEach(([name, count]) => console.log(`${String(count).padStart(5)}  ${name}`))

function summary(visits) {
  const visitors = new Set(visits.map(visit => visit.visitor ?? visit.id)).size
  const within = days => visits.filter(visit => Date.now() - Date.parse(visit.time) < days * DAY).length
  console.log(`${visits.length} views from ${visitors} visitors`)
  if (!visits.length) return
  console.log(`last view ${when(visits.at(-1))} from ${place(visits.at(-1))}`)
  console.log(`past day ${within(1)} · past week ${within(7)} · past month ${within(30)}`)
  console.log('\ntop places')
  showTally(tally(visits, place).slice(0, 5))
}

function since(visits, value) {
  const days = /^(\d+)d$/.exec(value ?? '')
  const start = days ? Date.now() - Number(days[1]) * DAY : Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value)
  if (Number.isNaN(start)) fail('Give a date like 2026-11-01 or a span like 7d.')
  return visits.filter(visit => Date.parse(visit.time) >= start)
}

async function remove(prefixes) {
  if (!prefixes.length) fail('Give one or more record ids, e.g. npm run visits -- delete 1b2c3d4e')
  const raw = await rawVisits()
  for (const prefix of prefixes) {
    const matches = raw.filter(entry => JSON.parse(entry).id.startsWith(prefix))
    if (prefix.length < 4 || matches.length !== 1) {
      console.log(`skipped ${prefix}: ${matches.length ? 'matches more than one record, use more characters' : 'no record with that id'}`)
      continue
    }
    await redis('LREM', KEY, 1, matches[0])
    console.log(`deleted ${line(JSON.parse(matches[0]))}`)
  }
  await load()
}

async function clear() {
  if (!flags.has('--yes')) fail('This deletes every record. Run npm run visits -- clear --yes to confirm.')
  const visits = (await rawVisits()).map(entry => JSON.parse(entry))
  const backup = new URL(`../visits-cleared-${new Date().toISOString().slice(0, 10)}.json`, import.meta.url)
  await save(visits, backup)
  await redis('DEL', KEY)
  await save([])
  console.log(`Deleted ${visits.length} records. A copy is in ${backup.pathname}`)
}

async function repl(visits) {
  const { start } = await import('node:repl')
  console.log(`${visits.length} views loaded as \`visits\`. Helpers: show(list), places(list), sources(list), since('7d'), find('text').`)
  console.log("e.g. visits.length · show(visits.slice(-5)) · visits.filter(v => v.country === 'CA').length")
  Object.assign(start({ prompt: 'visits> ' }).context, {
    visits,
    show: (list = visits) => show(list),
    places: (list = visits) => tally(list, place),
    sources: (list = visits) => tally(list, source),
    since: value => since(visits, value),
    find: text => visits.filter(visit => JSON.stringify(visit).toLowerCase().includes(text.toLowerCase())),
  })
}

const commands = {
  summary: async () => summary(await load()),
  list: async () => {
    const visits = await load()
    show(rest[0] === 'all' ? visits : visits.slice(-(Number(rest[0]) || 25)))
  },
  since: async () => show(since(await load(), rest[0])),
  places: async () => showTally(tally(await load(), place)),
  sources: async () => showTally(tally(await load(), source)),
  find: async () => {
    if (!rest[0]) fail('Give some text to search for, e.g. npm run visits -- find toronto')
    const text = rest.join(' ').toLowerCase()
    show((await load()).filter(visit => JSON.stringify(visit).toLowerCase().includes(text)))
  },
  json: async () => console.log(JSON.stringify(await load(), null, 2)),
  repl: async () => repl(await load()),
  delete: () => remove(rest),
  clear,
  help: () => console.log(USAGE),
}

if (!commands[command]) fail(`Unknown command "${command}".\n\n${USAGE}`)
await commands[command]()
