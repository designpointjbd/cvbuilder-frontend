# CV Builder edge frontend

This repository contains the Cloudflare Worker that serves the Django static
assets and proxies application requests to the backend.

## Deploy

1. Connect this repository to Cloudflare Workers, or install Node.js and run
   `npm install`.
2. Set the backend URL as a Worker secret:

   ```powershell
   npx wrangler secret put DJANGO_ORIGIN
   ```

3. Deploy with `npm run deploy`.

The `public/static/` assets are bundled for standalone deployments. When this
Worker is inside the backend workspace, `npm run deploy` refreshes them from
the backend's collected static files first.

For local development, set `DJANGO_ORIGIN` in `.dev.vars` to
`http://127.0.0.1:8000` and run `npm run dev`.
