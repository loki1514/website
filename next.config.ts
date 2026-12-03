import type { NextConfig } from "next";

// Pages may be framed by no one; this site frames only the Partner app (the dashboard).
const appOrigin = (() => { try { return new URL(process.env.PARTNER_APP_URL ?? "").origin; } catch { return ""; } })();
const securityHeaders = [
  { key: "Content-Security-Policy", value: `frame-ancestors 'none'; frame-src ${["'self'", appOrigin].filter(Boolean).join(" ")}` },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  // the framed app asks for the phone's location; camera and microphone stay as they were (this site and the frame it delegates to)
  { key: "Permissions-Policy", value: `geolocation=(${["self", appOrigin && `"${appOrigin}"`].filter(Boolean).join(" ")})` },
];

const nextConfig: NextConfig = {
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  // Old links and QR codes to the sign-up form open the Partner app on its Create account flow.
  redirects: async () => [{ source: "/join", destination: "/dashboard?start=signup", permanent: true }],
  // The public build (Cloudflare link) builds into its own folder, so building it never breaks a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Development only: let phones and other devices on the same Wi-Fi load the dev server's assets
  // (http://<this Mac's address>:3100). Private network ranges only.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*", "*.local"],
};

export default nextConfig;
