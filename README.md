npm i
npm run dev
go http://localhost:5173/

## Visit log

Each page view on the live site is appended to a Redis list (Upstash, connected in Vercel → Storage).
It records the time, approximate city/region/country, path, referring site, `?via=` tag and a random
per-browser id. Records stay until you delete them.

Setup, once: in Vercel → Storage, create an Upstash Redis database, connect it to this project, and
redeploy. Then copy `KV_REST_API_URL` and `KV_REST_API_TOKEN` from the store's `.env.local` tab into
a local `.env.local`.

    npm run visits -- help
