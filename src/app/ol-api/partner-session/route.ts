// The website's session, for the dashboard (see _session.ts).
//   {action: "handoff"} → renews the cookie session and answers a session for the framed Partner app: {signedIn: true, login: <masked mobile
//                         or email>, session}. A login with a confirmed email gets a separate, app-only session. Any other login (no email, or
//                         one not confirmed yet) gets this same session, once, and the cookie keeps only the marker "app"; later loads answer
//                         {signedIn: true, login: null, session: null} and the app keeps its own login. No cookie, or it no longer works: the
//                         cookie is cleared and the answer is {signedIn: false}.
//   {action: "signout"} → ends the cookie session at Supabase, clears the cookie: {ok: true}.
import { refreshSession, sameOrigin, sessionCookie, sessionFor, setSessionCookie } from "../_session";

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;

const say = (detail: string, status = 400) => Response.json({ detail }, { status });
const mask = (u: { email?: string; phone?: string }) => u.email ? u.email.replace(/^(.)[^@]*(@.*)$/, "$1•••$2") : `+91 ${(u.phone ?? "").replace(/^91/, "").slice(0, 2)}xxxxxx${(u.phone ?? "").slice(-2)}`;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return say("Not allowed.", 403);
  if (!SUPABASE_URL || !SUPABASE_KEY) return say("Sign-in is not available right now. Please try again later.", 503);
  const p = (await request.json().catch(() => ({}))) as { action?: unknown };
  if (p.action !== "handoff" && p.action !== "signout") return say("Please check your details and try again.");
  const token = sessionCookie(request);
  // marker cookie (below): the app keeps its own login, nothing to renew
  if (token === "app") {
    return Response.json(p.action === "signout" ? { ok: true } : { signedIn: true, login: null, session: null },
      { headers: { "cache-control": "no-store", "set-cookie": setSessionCookie(request, p.action === "signout" ? null : "app") } });
  }
  const s = token ? await refreshSession(token) : null;
  const reply = (body: object, cookie: string | null) => Response.json(body, { headers: { "cache-control": "no-store", "set-cookie": setSessionCookie(request, cookie) } });

  if (p.action === "signout") {
    // only this session: the person's phone stays signed in
    if (s) await fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${s.access}` }, cache: "no-store" }).catch(() => null);
    return reply({ ok: true }, null);
  }
  if (!s) return reply({ signedIn: false }, null);
  // a second session is minted by email, so only for a confirmed one; any other login hands the app this session and keeps the marker
  if (!s.user.confirmed) return reply({ signedIn: true, login: mask(s.user), session: s.refresh }, "app");
  const session = await sessionFor(s.user.id);
  return reply(session ? { signedIn: true, login: mask(s.user), session } : { signedIn: false }, s.refresh);
}
