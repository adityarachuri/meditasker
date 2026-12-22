# Maintenance mode

Every production deployment of this app can show a maintenance page with **one
step in production** — no code change required.

## Behavior contract

- **ON**: the app renders a full-screen, self-contained maintenance overlay
  (inline styles, no external assets) instead of the normal UI. The guard
  checks the flag on boot and re-checks on any HTTP **503** response, so a
  host/CDN/edge layer that returns 503 is also covered. The standalone page
  `public/maintenance.html` is always reachable at `/maintenance.html` and the
  raw flag at `/maintenance.json`.
- **OFF** (the default, committed state): zero behavior change.
- **Build-time override**: `MAINTENANCE_MODE=true` at build time bakes
  maintenance ON into the bundle (useful when the JSON flag cannot be flipped
  without a redeploy of code). `MAINTENANCE_MESSAGE` sets the displayed
  message. Precedence: runtime flag (`maintenance.json`, when reachable) >
  build-time env.
- **Server-side contract** (when a backend/edge layer exists, e.g. Netlify
  Functions/Edge): every route except `GET /__maintenance`,
  `POST /__maintenance/on|off`, and health endpoints returns **503** with
  the maintenance HTML page, or `{"error":"maintenance",...}` when the request
  `Accept`s JSON. `GET /__maintenance` returns
  `{"enabled":bool,"since":iso|null,"message":string|null}`.
  `POST /__maintenance/on|off` toggles with
  `Authorization: Bearer $MAINTENANCE_ADMIN_TOKEN` (constant-time compare,
  token never logged). Env/secret names: `MAINTENANCE_MODE`,
  `MAINTENANCE_MESSAGE`, `MAINTENANCE_ADMIN_TOKEN` (values live only in env
  vars / GitHub secrets — see `.env.example` for names).

## One-step enable in production (Netlify)

```bash
# 1. Flip the runtime flag (the only edit needed):
#    public/maintenance.json ->
#    { "enabled": true, "since": "2025-01-02T03:04:05.000Z",
#      "message": "Deploying an update — back in ~10 minutes." }

# 2. Redeploy via the existing Netlify path — either push to main (CI builds
#    and Netlify deploys), or deploy the built folder directly:
git push origin main                 # CI path (lint, type-check, test:coverage, build)
# or, without a push:
npm run build && netlify deploy --prod --dir=dist
```

One step without touching the repo, using the build-time env override:

```bash
MAINTENANCE_MODE=true MAINTENANCE_MESSAGE="Back soon" npm run build \
  && netlify deploy --prod --dir=dist
```

Disable again with the same flip (`"enabled": false`) plus a redeploy, or
rebuild without `MAINTENANCE_MODE`.

Status while ON: `https://<site>/maintenance.json` (raw flag),
`https://<site>/maintenance.html` (standalone page — served with
`Cache-Control: no-store` rules in `public/_headers` so the flag is never
cached).

## How it works (static SPA pattern)

- `public/maintenance.json` — runtime flag, flipped + redeployed.
- `public/maintenance.html` — self-contained page (inline CSS/JS); polls
  `maintenance.json` every 15s and flips to "Maintenance has ended" when the
  flag turns off.
- `src/lib/maintenance.ts` — flag parsing, `maintenance.json` fetch
  (`cache: 'no-store'`), 503 fetch guard, build-time env override.
- `src/components/Maintenance/MaintenanceGate.tsx` — wraps the app in
  `src/main.tsx`; renders the overlay when enabled.
- `vite.config.ts` — `envPrefix: ['VITE_', 'MAINTENANCE_']` so
  `MAINTENANCE_MODE` / `MAINTENANCE_MESSAGE` are visible to the client at
  build time.

Tests: `src/lib/__tests__/maintenance.test.ts` and
`src/components/Maintenance/__tests__/MaintenanceGate.test.tsx` (100%
coverage, enforced by the global jest `coverageThreshold`).
