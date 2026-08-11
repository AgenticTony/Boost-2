# Locked Area — Boost by FC Rosengård

Members-only portal for Boost by FC Rosengård. Contains the exercise library, resources, handbook, and knowledge base. Access requires an admin-approved account.

## Tech Stack

- **React 19** + **TypeScript 6** (strict mode)
- **Vite 8** (build + dev server)
- **Tailwind CSS v4** (CSS-first `@theme`, no JS config)
- **Supabase** (authentication + database, plus one Edge Function)
- **react-router-dom v7** (routing with lazy-loaded pages)
- **react-hook-form** + **zod** (forms and validation)
- **Vitest** + **@testing-library/react** (testing)

## Getting Started

### Prerequisites

- Node.js 20+
- A Supabase project with the profiles table set up (see `sql/` directory)

### Installation

```bash
cd apps/locked-area
npm install
```

### Environment Variables

Copy `.env.example` to `.env` and fill in:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### Database Setup

Run the files in `sql/` **in order** in your Supabase SQL Editor.

`01_profiles_and_rls.sql` creates:
- `profiles` table (extends `auth.users`)
- RLS policies (users read own profile, admins read/update all)
- Auto-trigger to create a profile on signup
- `is_admin()` security definer function

`02_security_hardening.sql` then:
- Pins `search_path` on `is_admin()` and restricts who may execute it
- Adds the `denied` column used by the admin deny flow
- Recreates the policies idempotently, with an explicit `WITH CHECK`
- Narrows `UPDATE` to the `approved` and `denied` columns only

`03_rpc_exposure.sql` then closes two Supabase advisor findings:
- Revokes `EXECUTE` on `handle_new_user()` from `PUBLIC`, `anon` and
  `authenticated` — it is a trigger function and was never meant to be
  reachable at `/rest/v1/rpc/`. It is granted to `supabase_auth_admin`
  first, which is the role that actually fires it on signup.
- Revokes `EXECUTE` on `is_admin()` from `anon`.

`authenticated` deliberately keeps `EXECUTE` on `is_admin()`: the RLS
policies call it inside `USING`/`WITH CHECK`, and Postgres checks that
privilege against the querying role. Supabase's linter still reports it —
that finding is a known false positive here, not something to "fix".

`04_restrict_profiles_grants.sql` then strips the table grants Supabase
applies by default. A new table in `public` gives `authenticated` the full
set — `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE` — so
`profiles` had all of them from the moment 01 created it, regardless of what
01's own `grant` line says. 04 revokes everything and grants back only
`SELECT` plus `UPDATE (approved, denied)`.

Most of those were held shut by RLS rather than by the grant. `TRUNCATE` was
not: it is never subject to row level security, so no policy on this table
could have refused it.

Run them in order. 02, 03 and 04 are safe to re-run; 01 is not idempotent on
its policies, so if it errors on a second run, skip to 02, which
recreates them anyway.

### First Admin

After registering your first user, promote them in the Supabase SQL Editor:

```sql
UPDATE public.profiles SET approved = true, is_admin = true WHERE email = 'your-email@example.com';
```

This is deliberately a SQL Editor operation. After `02`, `is_admin` is not
writable through the public API by anyone — a compromised admin session
cannot mint more admins. The SQL Editor runs as the table owner and is
unaffected by those grants.

**Approval is not the only gate.** Supabase also requires a confirmed email
before the account can sign in, and on a fresh project the confirmation mail
will not arrive: Site URL still points at `localhost`, and the built-in SMTP
sender is rate-limited and frequently filtered as spam. The first account
therefore stalls even after the `UPDATE` above.

Confirm it in the same SQL Editor session:

```sql
UPDATE auth.users SET email_confirmed_at = coalesce(email_confirmed_at, now())
WHERE email = 'your-email@example.com';
```

Do this **for the bootstrap account only**. It is the one account that cannot
be unblocked any other way. Before anyone else registers, fix the cause
instead:

- **Authentication → URL Configuration** — set Site URL and add the deployed
  origin as a Redirect URL, or confirmation and password-reset links resolve
  to `localhost`. `auth-provider.tsx` builds the reset link from
  `window.location.origin`, but Supabase validates it against this list.
- **Authentication → SMTP** — point it at a real provider. The contact form
  already uses Resend, so the credentials exist.

Until both are done, no one but the bootstrap admin can complete a signup.

### Edge Function: `delete-user`

The admin "Neka" action permanently deletes an auth user. That requires the
**service-role key**, which bypasses row-level security completely and must
never reach the browser — which is the entire reason this runs server-side
rather than from the client.

Deploy it:

```bash
supabase functions deploy delete-user --project-ref <your-project-ref>
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are
injected into Edge Functions automatically — you do **not** need to set them,
and you must not add the service-role key to `.env`, to `.env.example`, or to
anything carrying a `VITE_` prefix.

Optionally restrict CORS to your deployed origin:

```bash
supabase secrets set ALLOWED_ORIGIN=https://your-locked-area-domain
```

**How it decides.** The function identifies the caller from their JWT, then
re-reads that caller's `is_admin` **from the database**. It never trusts
`is_admin` from the request body or a token claim — a client that can name a
target can just as easily claim to be an admin. It then refuses:

- callers who are not signed in, or not admins
- deleting yourself
- deleting another admin

Those rules live in `supabase/functions/_shared/authorize-deletion.ts`, kept
import-free so the same code is unit-tested by the Vite suite
(`src/test/authorize-deletion.test.ts`). The function is Deno and cannot run
under vitest, so the decision worth testing is deliberately separated from the
plumbing around it.

Removing the auth user also removes the profile row: `profiles.id` references
`auth.users` with `on delete cascade`.

### Edge Function: `hygraph-exercises`

The exercise library is members-only, and Hygraph reads need a token.
`public-site` queries Hygraph straight from the browser, which is right there
because that content is public. Doing the same here would ship the endpoint and
token in the JS bundle, so anyone could read the locked material without ever
signing in. The token stays server-side and every read passes through this
function, behind the same approval check as the rest of the app.

```bash
supabase functions deploy hygraph-exercises --project-ref <your-project-ref>
supabase secrets set HYGRAPH_ENDPOINT="<Content API endpoint>" HYGRAPH_TOKEN="<BoostApp_Local token>"
```

**The secret names differ from `.env`.** The values live in
`apps/locked-area/.env` as `HYGRAPH_URL` and `HYGRAPH_TOKEN_LOCKED`, commented
out and deliberately off the `VITE_` prefix — anything prefixed `VITE_` is
inlined verbatim into the browser bundle, which is exactly how the token would
leak. The function reads `HYGRAPH_ENDPOINT` and `HYGRAPH_TOKEN`. Setting them
under the `.env` names looks correct and does nothing.

Unlike the Vite variables, Edge Function secrets take effect immediately — no
redeploy.

**Reading the failure.** The function returns a distinct code and Swedish
message per state, but the library page only branches on one of them —
`adapter.ts` exposes `isNotConfigured` (`code === "not_configured"`) and
nothing else, so every other code renders the same red message. When
diagnosing, read the response, not the screen:

| Response | Cause | What the page shows |
|---|---|---|
| `503 not_configured` | `HYGRAPH_ENDPOINT`/`HYGRAPH_TOKEN` unset | "Inga övningar publicerade ännu" (neutral) |
| `401 unauthenticated` | no valid session reached the function | "Kunde inte ladda övningar" (red) |
| `403 not_approved` | signed in, but `approved` is false | "Kunde inte ladda övningar" (red) |
| `502 upstream_error` | Hygraph rejected the query | "Kunde inte ladda övningar" (red) |

Three different causes, one message. `403` in particular is a normal state for
a pending member, not a fault, and it currently reads as a system error.

Check it directly rather than guessing:

```bash
curl -s -X POST "https://<project-ref>.supabase.co/functions/v1/hygraph-exercises" \
  -H "Content-Type: application/json" -d '{"query":"listExercises"}'
```

An empty list with no error means the query worked and returned nothing —
`exercise-queries.ts` asks for `stage: PUBLISHED`, so drafts are invisible.

**`verify_jwt` must be off** on both functions. Browsers send the CORS preflight
`OPTIONS` with no `Authorization` header, so platform-level JWT verification
rejects it and the real request is never sent — surfacing as the opaque
"Failed to send a request to the Edge Function". Authentication happens inside
each function instead, reading `approved`/`is_admin` from the database rather
than trusting any claim, which is the stronger check anyway.

### Development

```bash
npm run dev      # Start dev server on port 5174
```

### Build

```bash
npm run build    # Type-check + production build
```

### Test

```bash
npm run test           # Run all tests
npm run test:watch     # Watch mode
npm run test:coverage  # With coverage report
```

### Lint

```bash
npm run lint
```

## Architecture

```
src/
  auth/           AuthContext + useAuth hook (Supabase-backed)
  components/     Reusable UI components
  hooks/          Data hooks (useExercises)
  lib/            Supabase client, cn() utility, auth error translations
  pages/          Route components (lazy-loaded)
  test/           Test setup + helpers
```

### Authentication Flow

1. User registers -> Supabase creates account + profile (via trigger)
2. User verifies email (Supabase sends confirmation link)
3. Admin approves user (`approved: true` in profiles table)
4. User can now log in and access content

### Design System

Shares the **same Tailwind v4 design tokens** as the public-site app:
- Colors: `brand-navy`, `brand-red`, `brand-gold`, `surface`, `text`, `text-muted`
- Fonts: Montserrat (self-hosted woff2)
- Radii: `rounded-card`, `rounded-input`, `rounded-pill`, `rounded-cta`
- Container: `container-page` (max-width 1280px)

Both apps use identical `@theme` blocks so they look like one website.
