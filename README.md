npm i
npm run dev
go http://localhost:5173/

## Visit log

Each page view on the live site is appended to a Redis list (Upstash, connected in Vercel → Storage).
It records the time, approximate city/region/country, path, referring site, `?via=` tag and a random
per-browser id. Records stay until you delete them.

Setup, once: in Vercel → Storage, create an Upstash Redis database, connect it to this project, and
redeploy.

To read it, open the live site's DevTools console and run `await visits('key')`, where the key is the
database's `KV_REST_API_TOKEN` (or a `VISITS_KEY` environment variable, if you set one). The browser
remembers the key, so after that every page load prints the log summary and the commands, and your own
views stop counting.
