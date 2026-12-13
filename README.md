# CV Builder edge frontend

This repository contains the Cloudflare Worker that serves the Django static
assets and proxies application requests to the backend.

## Deploy

1. Connect this repository to Cloudflare Workers, or install Node.js and run
   `npm install`.
2. `wrangler.toml` configures the public Vercel backend URL as `DJANGO_ORIGIN`.
   Override it locally in `.dev.vars` when running the Django server on localhost.

3. Deploy with `npm run deploy`.

Vercel builds the Django backend and runs its static collection independently;
it does not run this script. The Worker repository includes `public/static/` for
standalone Cloudflare deployments. In the local workspace, where `backend/` is
a sibling folder, `npm run deploy` refreshes that bundle from the backend's
collected static files first. Without the sibling backend, the script keeps the
committed bundle.

For local development, set `DJANGO_ORIGIN=http://127.0.0.1:8000` in `.dev.vars`
and run `npm run dev`.
