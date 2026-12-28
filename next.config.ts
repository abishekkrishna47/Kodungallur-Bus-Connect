import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // English lives at "/" and Malayalam at "/ml". Both use the pages in app/[locale].
  async redirects() {
    return [
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/:path*", destination: "/:path*", permanent: true },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/en" },
        // Everything except Malayalam pages, API routes, Next.js files and files with an extension.
        {
          source: "/:path((?!ml(?:/|$)|en(?:/|$)|_next/|api/|.*\\.[a-z0-9]+$).+)",
          destination: "/en/:path",
        },
      ],
      afterFiles: [],
      // Unknown addresses get the translated "page not found" screen. A catch-all folder would do
      // the same, but its name contains "..." and GitHub's upload page refuses it.
      fallback: [{ source: "/:locale(en|ml)/:path*", destination: "/:locale/missing" }],
    };
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
