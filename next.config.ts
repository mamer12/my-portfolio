import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Only reported in the browser's console for now, not enforced. Pages are ready-made files, so their inline scripts
 * cannot carry a one-time code: hence 'unsafe-inline'. The 3D needs WebAssembly, blob: pictures and a worker.
 */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self'",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data: https://api.emailjs.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // enforced: browsers ignore frame-ancestors in a policy that is only reported
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Content-Security-Policy-Report-Only", value: policy },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Pictures are prepared by the scripts, and next/image is not used: no picture service to pay for or to attack.
  images: { unoptimized: true },
  // One page for every wrong address. With a root layout for each language there is no other place for it.
  experimental: { globalNotFound: true },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  // The old résumé address is linked from elsewhere.
  redirects: async () =>
    ["/assets/files/MustafaAmer.pdf", "/assets/files/CV.pdf"].map((source) => ({
      source,
      destination: "/assets/files/Mustafa-Al-Mosuli-CV.pdf",
      permanent: false,
    })),
};

export default nextConfig;
