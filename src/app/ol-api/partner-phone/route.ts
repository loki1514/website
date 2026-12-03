// The join form proves the partner's mobile number with an SMS code (database 0740), so the login made at the end carries a number the
// partner really owns and phone-code sign-in works. Server to server with Supabase Auth; page script never sees a session or a token.
//   {action: "send", phone, submit_key}             → Supabase texts a 6-digit code (through the POS server's SMS hook and apitxt).
//                                                     A number with no login gets one made for it, holding only the number.
//   {action: "verify", phone, code, submit_key, email} → checks the code, records on the draft which login holds the proven number, and
//                                                     signs this browser in as that login (the website's cookie, see ../_session.ts).
//                                                     Only now is the partner told when the number already has an application.
// Limited per visitor and per number (0733). Nothing is kept here.
import { sameOrigin, setSessionCookie } from "../_session";

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

const say = (detail: string, status = 400) => Response.json({ detail }, { status });
const maskEmail = (e: string) => e.replace(/^(.)[^@]*(@.*)$/, "$1•••$2");

async function rpc<T>(fn: string, body: unknown): Promise<T | null> {
  if (!SERVICE_KEY) return null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return r.ok ? ((await r.json().catch(() => null)) as T) : null;
}

// 0740: the number only gets an SMS when this browser's saved application (the draft from the contact step) is for it.
async function hasDraft(key: string, phone: string): Promise<boolean> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/ol_partner_applications?submit_key=eq.${key}&select=phone,owner_phone&limit=1`, {
      headers: { apikey: SERVICE_KEY!, authorization: `Bearer ${SERVICE_KEY}` },
      cache: "no-store",
    });
    const rows = r.ok ? ((await r.json().catch(() => [])) as { phone?: string; owner_phone?: string | null }[]) : [];
    return (rows[0]?.owner_phone ?? rows[0]?.phone) === phone;
  } catch {
    return false;
  }
}

// The open application that already holds this number, if any (the join form's draft step answers the same for every number).
async function otherApplication(phone: string): Promise<string | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/ol_partner_applications?or=(phone.eq.${phone},owner_phone.eq.${phone})&status=in.(draft,submitted,reviewing)&select=status&limit=1`, {
      headers: { apikey: SERVICE_KEY!, authorization: `Bearer ${SERVICE_KEY}` },
      cache: "no-store",
    });
    const rows = r.ok ? ((await r.json().catch(() => [])) as { status?: string }[]) : [];
    return rows[0]?.status ?? null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return say("Not allowed.", 403);
  if (!SUPABASE_URL || !SUPABASE_KEY || !SERVICE_KEY) return say("Confirming numbers is not available right now. Please try again later.", 503);
  const text = await request.text();
  if (text.length > 2048) return say("Please check your details and try again.");
  let p: { action?: unknown; phone?: unknown; code?: unknown; submit_key?: unknown; email?: unknown };
  try { p = JSON.parse(text); } catch { return say("Please check your details and try again."); }
  const phone = String(p.phone ?? "").replace(/\D/g, "").replace(/^(91|0)(?=[6-9]\d{9}$)/, "");
  const key = String(p.submit_key ?? "");
  if (!/^[6-9]\d{9}$/.test(phone)) return say("Type a 10-digit mobile number.");
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(key)) return say("Please reload the page and try again.");
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const kind = p.action === "verify" ? "verify" : "send";
  const counted = await rpc<boolean>("ol_partner_signin_throttle", { p_kind: kind, p_ip: forwarded, p_login: `+91${phone}` }).catch(() => null);
  if (counted === null) return say("Confirming numbers is not available right now. Please try again in a minute.", 503);
  if (counted === false) {
    return say(kind === "send" ? "Please wait a few minutes before asking for another code." : "Too many tries. Wait a few minutes and ask for a new code.", 429);
  }
  const auth = (path: string, body: unknown) => fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}`, ...(forwarded ? { "x-forwarded-for": forwarded } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  try {
    if (kind === "send") {
      // No draft for it here: the number still gets its code when another application holds it. Otherwise nothing is sent and the
      // answer is the same, so a direct call cannot tell which numbers have an application (the form always saves a draft first).
      if (!(await hasDraft(key, phone)) && !(await otherApplication(phone))) return Response.json({ sent: true });
      const r = await auth("otp", { phone: `+91${phone}`, create_user: true, data: { signup_source: "partner_website" } });
      if (r.ok) return Response.json({ sent: true });
      const j = (await r.json().catch(() => ({}))) as { error_code?: string; msg?: string };
      if (r.status === 429 || String(j.error_code ?? "").includes("rate_limit")) return say("Please wait a minute before asking for another code.", 429);
      return say("We could not send the SMS right now. Please try again in a minute.", 502);
    }

    const code = String(p.code ?? "").replace(/\D/g, "");
    if (!/^\d{6}$/.test(code)) return say("Type the 6-digit code.");
    const r = await auth("verify", { phone: `+91${phone}`, token: code, type: "sms" });
    const j = (await r.json().catch(() => ({}))) as { refresh_token?: string; user?: { id?: string; email?: string } };
    if (!r.ok || !j.user?.id) return say("That code is not right, or it has expired. Check it, or ask for a new one.");
    const marked = await rpc<{ marked?: boolean; reason?: string; login_email?: string | null }>("ol_partner_application_mark_phone", { p_submit_key: key, p_user: j.user.id });
    if (!marked?.marked) {
      // proven now, so the partner may hear that another application holds this number (the draft step could not save one)
      const other = marked?.reason === "no_draft" ? await otherApplication(phone) : null;
      if (other) return say(other === "draft"
        ? "This number already has an application started in the OneLocal Partner app. Continue it there, or use another number."
        : "This number already has a partner application with OneLocal. Sign in to see it, or use another number.", 409);
      return say("Please go back one step, tap Next again, and confirm the number once more.");
    }
    // signed in as the login that passed the code; the final submit keeps this only when that login owns the application
    const headers = j.refresh_token ? { "set-cookie": setSessionCookie(request, j.refresh_token) } : undefined;
    // the number already belongs to a login with another email (the same person in the customer app, say): that login must be used
    const email = String(p.email ?? "").trim().toLowerCase();
    const theirs = (marked.login_email ?? "").toLowerCase();
    if (theirs && email && theirs !== email) {
      return Response.json({ verified: true, other_email: maskEmail(theirs) }, { headers });
    }
    return Response.json({ verified: true }, { headers });
  } catch {
    return say("We couldn't reach OneLocal. Check your connection and try again.", 502);
  }
}
