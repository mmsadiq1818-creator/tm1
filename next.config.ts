import type { NextConfig } from "next";

const securityHeaders = [
  // -------------------------------------------------------------------
  // Content Security Policy (CSP)
  // -------------------------------------------------------------------
  // Prevents XSS, data injection, clickjacking. Restricts resource
  // loading to trusted sources.
  // -------------------------------------------------------------------
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'", // unsafe-inline needed for Next.js inline scripts; unsafe-eval removed
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https: blob:",
      "media-src 'self' blob:",
      "connect-src 'self' wss: https:", // wss only (no insecure ws)
      "frame-ancestors 'none'", // prevent clickjacking (no iframes)
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'", // no Flash/Java
      "upgrade-insecure-requests", // force HTTPS
    ].join("; "),
  },

  // -------------------------------------------------------------------
  // X-Content-Type-Options — prevent MIME type sniffing
  // -------------------------------------------------------------------
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },

  // -------------------------------------------------------------------
  // X-Frame-Options — prevent clickjacking (legacy, CSP frame-ancestors is modern)
  // -------------------------------------------------------------------
  {
    key: "X-Frame-Options",
    value: "DENY",
  },

  // -------------------------------------------------------------------
  // Referrer-Policy — control what referrer info is leaked
  // -------------------------------------------------------------------
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },

  // -------------------------------------------------------------------
  // Permissions-Policy — disable browser features we don't use
  // -------------------------------------------------------------------
  {
    key: "Permissions-Policy",
    value: [
      "camera=()",
      "microphone=()",
      "geolocation=()",
      "payment=()", // we use our own payment flow
      "usb=()",
      "bluetooth=()",
      "nfc=()",
      "magnetometer=()",
      "gyroscope=()",
      "accelerometer=()",
    ].join(", "),
  },

  // -------------------------------------------------------------------
  // X-DNS-Prefetch-Control — disable DNS prefetching (privacy)
  // -------------------------------------------------------------------
  {
    key: "X-DNS-Prefetch-Control",
    value: "off",
  },

  // -------------------------------------------------------------------
  // X-Download-Options — prevent IE from downloading HTML files
  // -------------------------------------------------------------------
  {
    key: "X-Download-Options",
    value: "noopen",
  },

  // -------------------------------------------------------------------
  // Strict-Transport-Security (HSTS) — force HTTPS
  // -------------------------------------------------------------------
  // Only set in production (would break dev over HTTP)
  ...(process.env.NODE_ENV === "production"
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload", // 2 years
        },
      ]
    : []),

  // -------------------------------------------------------------------
  // X-XSS-Protection — legacy IE XSS filter (modern browsers use CSP)
  // -------------------------------------------------------------------
  {
    key: "X-XSS-Protection",
    value: "1; mode=block",
  },

  // -------------------------------------------------------------------
  // Cross-Origin policies — prevent cross-origin resource sharing abuse
  // -------------------------------------------------------------------
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Cross-Origin-Resource-Policy",
    value: "same-origin",
  },
  {
    key: "Cross-Origin-Embedder-Policy",
    value: "require-corp",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: false,
  },
  reactStrictMode: true,
  // Allow the Z.ai live preview origin to load /_next/* resources.
  // Without this, Next.js blocks cross-origin dev requests from the
  // preview iframe and the live preview appears blank/broken.
  allowedDevOrigins: [
    "*.space-z.ai",
    "preview-*.space-z.ai",
    "preview-chat-*.space-z.ai",
  ],
  // Security headers — applied to ALL responses
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
