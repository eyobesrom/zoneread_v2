/** @type {import('next').NextConfig} */

/* Security headers. This app holds families' contracts — the sensitive thing here
   isn't a password, it's the deal itself. These are the cheap, high-value defaults.
   CSP is deliberately NOT set here: it needs tuning against Stripe/Supabase origins
   and a wrong CSP breaks checkout silently. Add it with a real test pass before launch. */
const securityHeaders = [
  // Don't let the site be framed — clickjacking a "Delete my account" button is trivial otherwise.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // We ask for none of these. Say so.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  // HSTS: only meaningful over HTTPS in production.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // don't advertise the stack
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Never cache anything behind auth — a shared/proxy cache holding a Deal File is a leak.
      {
        source: "/account/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" }],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
