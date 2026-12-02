import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV !== 'production'

// why: API_ORIGIN is server-only. next.config is evaluated at build time for `next start`,
// so it must be set when running `npm run build`, not only when starting the server.
const apiOrigin = process.env.API_ORIGIN ?? 'http://127.0.0.1:4000'

// why: Next injects inline bootstrap scripts, so 'unsafe-inline' is required until nonces are wired in;
// 'unsafe-eval' and ws: are needed by the dev server (React refresh, HMR) only.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiOrigin}/api/:path*` }]
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
