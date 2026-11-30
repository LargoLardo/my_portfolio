npm i
npm run dev
go http://localhost:5173/

## Visit log

Each page view on the live site is appended to a Redis list (Upstash, connected in Vercel → Storage).
It records the time, approximate city/region/country, path, referring site, `?via=` tag and a random
per-browser id. Records stay until you delete them.

Setup, once: in Vercel → Storage, create an Upstash Redis database and connect it to this project.
Add a `VISITS_KEY` environment variable (any long random string) and redeploy.

To read it, open the live site's DevTools console and run `await visits('your VISITS_KEY')`, then
`visits.help()` for the commands.
