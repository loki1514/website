# OneLocal partner website

partner.onelocal.co: the landing page, the partner sign-up (`/join`), the partner sign-in and dashboard (`/dashboard`) and the legal pages.
Next.js 15, React 19, Tailwind 4. Run it with `npm run dev` (port 3100).

## Sign-in and the dashboard

- `/ol-api/partner-sign-in` checks a code or password with Supabase Auth, server to server, and sets the website's session cookie
  `ol_partner` (the refresh token of the login that passed the check, `HttpOnly`, 30 days). No token is ever returned to page script.
  A code to a mobile number signs in only the login that holds that number, never a business's owner.
- `/ol-api/partner-session` renews that session and gives the framed Partner app a session (`handoff`), or ends it (`signout`). A login
  with a confirmed email gets a separate app session; any other login (no email, or not confirmed yet) hands the app this same session
  once, and the cookie keeps only the marker `app` (the app holds the login from then on).
- `/dashboard` frames the Partner app (`PARTNER_APP_URL`) and passes it the session once in the address fragment. The app reports
  `signed_in` / `signed_out` by `postMessage`. Right after a sign-in it asks `handoff`, like any load.
- `/join`: proving the mobile number with the SMS code (`partner-phone`) signs the browser in as that number's login; the final submit
  keeps it only when that login owns the application, else clears it. The email gets a confirmation link (Supabase's own email, to
  `/auth/confirm`): email sign-in works after it, mobile sign-in at once. Before the code, the form never says whether a number already
  has an application; after it, `partner-phone` says so.
- Every POST under `/ol-api` refuses a foreign `Origin`.

## Settings (server environment)

`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server only), `PUBLIC_SITE_URL`, `PARTNER_APP_URL`,
`NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`. `PARTNER_APP_URL` is also read when the app is built, for the security headers in `next.config.ts`.

Database changes live in the shared `database/` project, not here.
