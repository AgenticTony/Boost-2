# Deploying on Vercel

Everything runs on Vercel. Cloudflare is gone: no Workers, no Pages, no
`wrangler`, no `_redirects`.

This is a monorepo with two apps, so it needs **two Vercel projects**. A project
serves exactly one output directory, and the build produces two.

---

Both projects use Root Directory `./`, so both read the **same** root
`vercel.json`. That file therefore holds only what is true for both apps -
the SPA rewrite, asset caching, the renamed-page redirect. Build command and
output directory are per-project and live in the dashboard.

This is not a style choice. `vercel.json` takes precedence over Project
Settings, so a `buildCommand` there would silently override both projects'
dashboard overrides and build the same app twice.

## Project 1 — public site

Settings → Build & Development, with "Override" ticked:

| Setting | Value |
|---|---|
| Framework Preset | Other |
| Root Directory | `./` |
| Build Command | `npm run build:public` |
| Output Directory | `apps/public-site/dist` |
| Node.js Version | 22.x or newer |

### Environment variables

| Name | Purpose |
|---|---|
| `RESEND_API_KEY` | Contact form email. **Not** `VITE_`-prefixed — it must never reach the browser. |
| `RESEND_FROM_EMAIL` | Verified sender on the Resend domain. |
| `RESEND_TO_EMAIL` | Where contact messages land. |
| `VITE_LOCKED_AREA_URL` | Absolute login URL of project 2, e.g. `https://<locked>.vercel.app/login`. Set this once project 2 exists, or the header keeps pointing at the old Cloudflare host. |
| `VITE_HYGRAPH_ENDPOINT` | Optional. Defaults to the baked-in published-content CDN URL. |

`VITE_CONTACT_ENDPOINT` should stay **unset** in production. The form posts to
same-origin `/api/contact`; the variable exists only to point a local dev server
at a deployed function.

## Project 2 — locked area

Settings → Build & Development, with "Override" ticked:

| Setting | Value |
|---|---|
| Framework Preset | Other |
| Root Directory | `./` |
| Build Command | `npm run build:locked` |
| Output Directory | `apps/locked-area/dist` |
| Node.js Version | 22.x or newer |

Environment: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

**Do not set Root Directory to `apps/locked-area`.** Both apps consume
`@boost/ui` through npm workspaces declared in the root `package.json`.
Installing from inside an app cannot resolve the workspace link, and the build
fails on a missing module.

The SPA rewrite comes from the shared root `vercel.json`, so there is nothing
extra to configure here.

---

## The contact form

`api/contact.ts` at the repo root deploys as `/api/contact`. It replaced a
Cloudflare Worker, and two things improved in the move:

- **It is same-origin.** The Worker answered `Access-Control-Allow-Origin: *`,
  so anyone anywhere could POST to it and send mail through the Resend account
  from the Boost domain. Served from the site's own `/api`, that hole closes
  without CORS at all.
- **One place for the secret.** The Resend key lives in Vercel's environment
  rather than a second provider's secret store.

The Worker also lived on `contact-worker.moh17670s.workers.dev` — a personal
Cloudflare account belonging to someone no longer on the project. The contact
form depended on infrastructure nobody here controlled.

## SPA routing

Both apps are client-routed. Without a rewrite only `/` resolves and every deep
link 404s, because no such file exists on disk.

`vercel.json` carries it:

```json
"rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
```

Vercel serves a matching static file *before* applying a rewrite, so this does
not shadow `/assets/*`, `/robots.txt` or `/sitemap.xml`.

The old Cloudflare `public/_redirects` files are deleted. They used Cloudflare
syntax that Vercel ignores entirely, so leaving them would have been a trap: a
file that looks like it configures routing while doing nothing.

## Redirects

`/anmal-dig2` → `/anmal-dig`, permanent. The page was renamed and the old URL is
in the sitemap, so it may be indexed or bookmarked. It is also handled by a
route in `App.tsx`, so it survives a change of hosting.

---

## After the first deploy, check these

The homepage succeeding proves less than it looks. Check:

```bash
# deep link — proves the rewrite works
curl -o /dev/null -w "%{http_code}\n" https://<deployment>/kontakt

# renamed page redirects rather than 404s
curl -o /dev/null -w "%{http_code}\n" https://<deployment>/anmal-dig2

# contact endpoint is reachable and rejects a GET
curl -o /dev/null -w "%{http_code}\n" https://<deployment>/api/contact
```

Expect `200`, `308`, `405`.

Then send one real message through the form and confirm it arrives. Nothing
above proves Resend is configured — only a delivered email does.
