# OneLocal Partner Website — Development Journal

## 2026-12-02 — Two account-takeover paths closed (owner decisions 1, 2, 3)

**A partner's email is confirmed only by its own link, and an SMS code signs in only the login that holds that number.**

- **Why:** registration created the login with its email already confirmed, and the website minted sessions by email, so anyone could
  register someone else's email; and a code to a shop's business mobile (never proven to be the owner's) signed in as the shop's owner.
- **What changed:** logins are made with the email unconfirmed and Supabase's confirmation email is sent (link to `/auth/confirm`);
  `sessionFor` mints only for a confirmed email; other logins hand their own session to the app once (marker cookie). The owner swap in
  `partner-sign-in` is gone, and a code is sent only to an existing login. `partner-sign-in` never returns a token. `partner-phone`
  verify sets the cookie, the submit keeps it only for the application's own login. The draft step answers the same for every number;
  the "already has an application" message comes after the SMS code. The submit no longer says whether the email had a login, and no
  longer moves the proven number onto an existing email login.
- **Needs database 0881 live first:** it lets the login that passed the SMS code on the owner number get its store (Pending) without a
  confirmed email, also when that login is older than one hour.
- **Still open:** a sign-up whose login is not the one holding the proven number (the email was taken, or that login has another email)
  gets no store until the team sets it up, and the last step points that person at the email sign-in; the draft step still shows the
  database's own "already registered" text for a number or email that an existing business holds, before any SMS code (needs SQL).

## 2026-12-02 — One sign-in for the website and the framed app (audit W3-W9, W14-W19, W21)

**The website now keeps its own session in a cookie, so the Partner app inside `/dashboard` opens signed in on every visit.**

- **Why:** the dashboard only remembered "signed in" in the browser, kept a long-lived token in page script and in the frame's address,
  and finishing registration signed nobody in.
- **What changed:** cookie `ol_partner` (refresh token, `HttpOnly`) set by `partner-sign-in` and at the end of `/join`; new
  `/ol-api/partner-session` (`handoff` gives the app a separate session, `signout` ends it); the dashboard asks for it on load and listens
  for the app's `signed_in` / `signed_out` messages. Registration signs in only a login made in that request or the one holding the
  SMS-proven number, never a login matched by email. All `ol-api` POSTs refuse a foreign `Origin`.
- **Hardening:** try-limits fail closed (503) for sign-in codes and passwords, sign-up saves and number checks; an SMS goes out only for
  a number with a saved draft; security headers in `next.config.ts`; link addresses no longer come from the request; the unconfirmed-email
  answer is the same as a wrong password; the old `supabase/remote_*.sql` stopgap scripts are deleted.
- **Still open:** the app side of the same contract (ticket `app-auth`); a login with no email gets its one session passed to the app at sign-in and a marker
  cookie; on later visits the app uses its own saved login; decisions W1, W2 (see the audit).

## 2026-10-14 — OneLocal Partner Website: partner sign-up broken, confirmation link off-brand

**Partner sign-ups failed with "permission denied"; the website now uses its own server key and its own confirmation page.**

- **Why:** Every partner who pressed Continue saw "permission denied for function submit_partner_application", so no
  application could be saved. On the live Supabase project, the right for the public website role to run that
  function had been removed (the function now only allows the database owner and the service role). The most likely
  cause is the Supabase Security Advisor fix that removes public access to powerful functions. Separately, the
  confirmation email sent partners to a supabase.co address instead of a OneLocal page.
- **Why it was not caught:** the earlier checks ran before the permission was removed, and nothing re-tests the live
  sign-up after database or dashboard changes. There is no automated end-to-end check against the live project.
- **Structural decisions:** The website server now calls the sign-up function with a server-only secret key, so the
  public role never needs access and the Security Advisor stays clean. The alternative, giving the public role access
  back, is kept only as a stopgap script (`remote_regrant_submit.sql`, since deleted) because the advisor will flag it
  again and someone may remove it again. Email confirmation now lands on `/auth/confirm` on the website, which spends
  the token server-to-server, so partners never see supabase.co. Confirmation needs a button tap so that email link
  scanners cannot use up the link before the partner opens it.
- **Follow-up the same day:** the founder asked that partners never see a Supabase email or page. When the
  server-only key is set, the website now creates the partner's login already confirmed (Supabase Auth admin API),
  so no confirmation email is sent and the success screen says the login is ready. The Latur team's verification
  call replaces the email check. Without the key, the old email-confirmation path remains as a fallback.
- **What works now:** Once the secret key is set, sign-ups save again. Confirmation emails (after the template change
  below) open a OneLocal-branded page that confirms the email and tells the partner to sign in to VINII Partner.
- **Left undone (needs the founder, outside the code):**
  1. Add `SUPABASE_SECRET_KEY` (Supabase → Project Settings → API keys → secret key) to the website server's
     environment and restart it. Until then sign-ups stay broken, unless the stopgap SQL is run.
  2. Add `PUBLIC_SITE_URL` (the branded domain) to the same environment.
  3. Supabase → Authentication → URL Configuration: set Site URL to the branded domain and add
     `<domain>/auth/confirm` to Redirect URLs.
  4. Supabase → Authentication → Email Templates → Confirm signup: link to
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
  5. Supabase → Authentication → SMTP: use a OneLocal sender. The built-in sender shows a Supabase address and
     allows only a few emails per hour.
- **Open questions for the founder:** What is the branded domain? Who changed the live function permission, and
  should Security Advisor fixes go through a checklist that includes a live sign-up test?
