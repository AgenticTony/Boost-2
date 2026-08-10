# Deploying on Vercel

This is a monorepo with **two** apps, so it needs **two Vercel projects**. A
Vercel project serves exactly one output directory, and the build here produces
two: `apps/public-site/dist` and `apps/locked-area/dist`.

That is what the first failure was. Both apps compiled fine:

```
✓ built in 1.10s     (public-site)
✓ built in 801ms     (locked-area)
Error: No Output Directory named "public" found after the Build completed.
```

Nothing was broken. With no `vercel.json`, Vercel looked for `public/` at the
repo root, which does not exist.

---

## Project 1 — public site

Configured by `vercel.json` at the repo root. No dashboard changes needed.

| Setting | Value |
|---|---|
| Root Directory | *(repo root — leave empty)* |
| Build Command | `npm run build:public` (from `vercel.json`) |
| Output Directory | `apps/public-site/dist` (from `vercel.json`) |

## Project 2 — locked area

`vercel.json` at the root would point this project at the public site too, so
set these **in the dashboard** under Settings → Build & Development, with
"Override" ticked:

| Setting | Value |
|---|---|
| Root Directory | *(repo root — leave empty)* |
| Build Command | `npm run build:locked` |
| Output Directory | `apps/locked-area/dist` |

**Do not set Root Directory to `apps/locked-area`.** The apps consume
`@boost/ui` through npm workspaces, which are declared in the root
`package.json`. Installing from inside `apps/locked-area` cannot resolve the
workspace link and the build fails on a missing module.

The locked area also needs the SPA rewrite. Add `apps/locked-area/vercel.json`
if you prefer config over dashboard settings, but note a project reading from
the repo root uses the **root** `vercel.json`, not a nested one.

---

## Why the rewrite matters

Both apps are client-routed single-page apps. Without a rewrite, only `/`
resolves — every deep link (`/kontakt`, `/vem-vi-ar`) returns 404, because no
such file exists on disk.

Both apps still carry `public/_redirects`:

```
/*    /index.html   200
```

That is **Cloudflare Pages syntax and Vercel ignores it entirely.** The
equivalent lives in `vercel.json`:

```json
"rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
```

Vercel serves a matching static file before applying a rewrite, so this does
not shadow `/assets/*`, `/robots.txt` or `/sitemap.xml`.

Keep `_redirects` only while Cloudflare is still serving traffic. Once DNS is
on Vercel, delete both files so nobody has to guess which host is authoritative.

## After the first successful deploy

Check a deep link, not just the homepage:

```
curl -o /dev/null -w "%{http_code}\n" https://<deployment>/kontakt
```

`200` means the rewrite is working. `404` means it is not, and the homepage
alone would not have told you.
