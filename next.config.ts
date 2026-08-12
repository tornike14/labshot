import type { NextConfig } from "next";

// A reader who brings their own key is trusting that it goes to Anthropic and
// nowhere else. connect-src is what turns that from a promise into something
// the browser enforces: even a compromised dependency cannot post the key to
// an origin that is not on this list. The two allowed hosts are the vision API
// and PubChem, which is the only other thing this app talks to.
const CONNECT = [
  "'self'",
  "https://api.anthropic.com",
  "https://pubchem.ncbi.nlm.nih.gov",
];

// next dev serves HMR over a websocket and evaluates bundles with eval
const dev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `connect-src ${CONNECT.join(" ")}${dev ? " ws: http://localhost:*" : ""}`,
  // photos are data: URLs and previews are blob:
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  // 3Dmol builds its viewer in a worker
  "worker-src 'self' blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
