# CV Builder edge frontend

This repository contains the Cloudflare Worker that serves the Django static
assets and proxies application requests to the backend.

## Deploy

1. Connect this repository to Cloudflare Workers, or install Node.js and run
   `npm install`.
2. `wrangler.toml` configures the public Vercel backend URL as `DJANGO_ORIGIN`.
   Override it locally in `.dev.vars` when running the Django server on localhost.

3. Deploy with `npm run deploy`.

The `public/static/` assets are bundled for standalone deployments. When this
Worker is inside the backend workspace, `npm run deploy` refreshes them from
the backend's collected static files first.

For local development, set `DJANGO_ORIGIN=http://127.0.0.1:8000` in `.dev.vars`
and run `npm run dev`.
