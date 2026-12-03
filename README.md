# OneLocal partner website

partner.onelocal.co: the landing page, the partner dashboard (`/dashboard`), the legal pages, delete-account and the email confirm page.
Next.js 15, React 19, Tailwind 4. Run it with `npm run dev` (port 3100).

## Sign-up, sign-in and the dashboard

This site has no sign-up form, no sign-in and no session of its own. `/dashboard` frames the Partner app (`PARTNER_APP_URL`) full screen,
as `${PARTNER_APP_URL}/?lang=<lang>`; the app does the sign-up and sign-in itself. "Become a partner" links go to
`/dashboard?start=signup`, which adds `&start=signup` so the app opens on its Create account flow. "Sign in" links go to `/dashboard`.
`/join` (old links, QR codes) redirects permanently to `/dashboard?start=signup` (`next.config.ts`).

## Settings (server environment)

`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (the email confirm page), `PARTNER_APP_URL` (also read when the app is built, for the
security headers in `next.config.ts`).

Database changes live in the shared `database/` project, not here.
