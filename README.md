# OneLocal partner website

partner.onelocal.co: the landing page, the partner sign-up (`/join`), the partner sign-in and dashboard (`/dashboard`) and the legal pages.
Next.js 15, React 19, Tailwind 4. Run it with `npm run dev` (port 3100).

## Sign-in and the dashboard

- `/ol-api/partner-sign-in` checks a code or password with Supabase Auth, server to server, and sets the website's session cookie
  `ol_partner` (the refresh token, `HttpOnly`, 30 days). No token is returned to page script, except once for a login with no email (the
  app's session cannot be made separately for it, so the cookie only marks "the app holds the login").
- `/ol-api/partner-session` renews that session and gives the framed Partner app its own session (`handoff`), or ends it (`signout`).
- `/dashboard` frames the Partner app (`PARTNER_APP_URL`) and passes it the session once in the address fragment. The app reports
  `signed_in` / `signed_out` by `postMessage`. Finishing `/join` signs the new partner in when this request made the login or it
  is the login that holds the SMS-proven number.
- Every POST under `/ol-api` refuses a foreign `Origin`.

## Settings (server environment)

`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server only), `PUBLIC_SITE_URL`, `PARTNER_APP_URL`,
`NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`. `PARTNER_APP_URL` is also read when the app is built, for the security headers in `next.config.ts`.

Database changes live in the shared `database/` project, not here.
