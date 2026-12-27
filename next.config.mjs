export default {
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
          { key:"X-Content-Type-Options", value:"nosniff" },
          { key:"X-Frame-Options", value:"DENY" },
          { key:"Content-Security-Policy", value:"frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key:"Permissions-Policy", value:"camera=(), microphone=(), geolocation=()" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};
