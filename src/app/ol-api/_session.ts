// What the ol-api routes share: the website's own session and the same-origin check.
// The session is a cookie named ol_partner whose value is the Supabase refresh token of the website's own login. It is HttpOnly, so page
// script never sees it. The framed Partner app gets a different session, minted for the same user (partner-session, "handoff").
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

const COOKIE = "ol_partner";
const THIRTY_DAYS = 30 * 24 * 60 * 60;

// A POST that carries an Origin header must come from this site's own pages (the cookie rides along on every request to it).
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === request.headers.get("host"); } catch { return false; }
}

export function sessionCookie(request: Request): string | null {
  const m = request.headers.get("cookie")?.match(/(?:^|;\s*)ol_partner=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

// The Set-Cookie header value that stores the refresh token, or clears the cookie when token is null. Secure everywhere except localhost.
export function setSessionCookie(request: Request, token: string | null): string {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname);
  const flags = `HttpOnly; SameSite=Lax; Path=/${local ? "" : "; Secure"}`;
  return token ? `${COOKIE}=${encodeURIComponent(token)}; ${flags}; Max-Age=${THIRTY_DAYS}` : `${COOKIE}=; ${flags}; Max-Age=0`;
}

// Spends the refresh token. Supabase rotates it: the new one is what the cookie must hold from now on.
export async function refreshSession(token: string): Promise<{ refresh: string; access: string; user: { id: string; email?: string; phone?: string; confirmed: boolean } } | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` },
      body: JSON.stringify({ refresh_token: token }),
      cache: "no-store",
    });
    const j = r.ok ? ((await r.json().catch(() => ({}))) as { refresh_token?: string; access_token?: string; user?: { id?: string; email?: string; phone?: string; email_confirmed_at?: string | null } }) : {};
    return j.refresh_token && j.access_token && j.user?.id
      ? { refresh: j.refresh_token, access: j.access_token, user: { id: j.user.id, email: j.user.email, phone: j.user.phone, confirmed: !!j.user.email && !!j.user.email_confirmed_at } } : null;
  } catch {
    return null;
  }
}

// A fresh session from the number and password the person just set (the password grant). Never logs or returns the password.
export async function passwordSession(phone10: string, password: string): Promise<{ refresh: string; user: { id: string } } | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` },
      body: JSON.stringify({ phone: `+91${phone10}`, password }),
      cache: "no-store",
    });
    const j = r.ok ? ((await r.json().catch(() => ({}))) as { refresh_token?: string; user?: { id?: string } }) : {};
    return j.refresh_token && j.user?.id ? { refresh: j.refresh_token, user: { id: j.user.id } } : null;
  } catch {
    return null;
  }
}

// A session for [userId], made on the server (Auth admin: a one-time sign-in link, spent at once; no email goes out).
// Only for a CONFIRMED email: the link signs in as whoever owns the email and would confirm an unproven one as a side effect.
export async function sessionFor(userId: string): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY || !SERVICE_KEY) return null;
  const admin = { "content-type": "application/json", apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` };
  try {
    const u = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(userId)}`, { headers: admin, cache: "no-store" });
    const user = u.ok ? ((await u.json().catch(() => ({}))) as { email?: string; email_confirmed_at?: string | null }) : {};
    const email = user.email_confirmed_at ? user.email : undefined;
    if (!email) return null;
    const g = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, { method: "POST", headers: admin, body: JSON.stringify({ type: "magiclink", email }), cache: "no-store" });
    const link = g.ok ? ((await g.json().catch(() => ({}))) as { hashed_token?: string; properties?: { hashed_token?: string } }) : {};
    const hash = link.properties?.hashed_token ?? link.hashed_token;
    if (!hash) return null;
    const v = await fetch(`${SUPABASE_URL}/auth/v1/verify`, { method: "POST", headers: { "content-type": "application/json", apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` }, body: JSON.stringify({ type: "magiclink", token_hash: hash }), cache: "no-store" });
    const j = v.ok ? ((await v.json().catch(() => ({}))) as { refresh_token?: string }) : {};
    return j.refresh_token ?? null;
  } catch {
    return null;
  }
}
