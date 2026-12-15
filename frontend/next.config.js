const path = require("path");

// Security headers applied to all responses.
// CSP uses unsafe-inline/unsafe-eval because TipTap, Pyodide, and dynamic
// visualisations require them. Tighten per-route once nonces are introduced.
const securityHeaders = [
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    // camera/microphone are opened by yq-data's video and audio receivers
    // (face tracking, rPPG, voice emotion) during a data-source session. An
    // empty allowlist disables getUserMedia site-wide, so those must be
    // self. Third parties in iframes still get nothing.
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=(), interest-cohort=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Scripts: self + Google OAuth + inline/eval needed by TipTap & Pyodide
      // cdn.plot.ly: Plotly charting library
      // cdn.jsdelivr.net: Pyodide WASM runtime
      // challenges.cloudflare.com: Turnstile bot protection (signup)
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://apis.google.com https://cdn.plot.ly https://cdn.jsdelivr.net https://challenges.cloudflare.com",
      // Styles: self + inline (Emotion/Styled-Components) + Google Fonts
      // cdnjs.cloudflare.com: Semantic UI CSS
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
      // Fonts: Google Fonts + Semantic UI ships woff/woff2 from cdnjs
      "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com data:",
      // Images: self + data URIs + any HTTPS (Cloudinary, profile images, etc.)
      "img-src 'self' http://localhost:4444 data: blob: https:",
      // Media (video/audio): self + Keystone backend (Connect Opportunity uploads)
      // + any HTTPS (covers external direct video URLs and future CDN-served files).
      "media-src 'self' http://localhost:4444 https: data: blob:",
      // Fetch/XHR: self + MindHive backends + Google auth
      // cdn.jsdelivr.net: Pyodide fetches .wasm and package files at runtime;
      // also yq-data's MediaPipe FaceLandmarker fetches its wasm runtime from here
      // pypi.org: Pyodide micropip queries PyPI to resolve Python package metadata
      // files.pythonhosted.org: Pyodide micropip downloads wheel files from here
      // ws://localhost:4444: dev collaborative-editing WebSocket (Hocuspocus);
      // production uses wss://*.mindhive.science (already covered above).
      // sheets.googleapis.com: Block Documentation admin tool reads Google Sheets metadata + values
      // challenges.cloudflare.com: Turnstile challenge API
      // wss://localhost:6868: EMOTIV Cortex API, always local to whoever's headset is
      // connecting (researcher or participant machine) — never a MindHive-hosted origin,
      // so this is the same in dev and production builds.
      // storage.googleapis.com: yq-data's face_landmark receiver downloads its
      // FaceLandmarker .task model from Google's hosted MediaPipe model bucket
      "connect-src 'self' http://localhost:4444 ws://localhost:4444 ws://localhost:4445 https://*.mindhive.science https://accounts.google.com https://apis.google.com wss://*.mindhive.science wss://localhost:6868 https://cdn.jsdelivr.net https://storage.googleapis.com https://pypi.org https://files.pythonhosted.org https://api.cloudinary.com https://sheets.googleapis.com https://challenges.cloudflare.com",
      // iframes for Google OAuth popup + supported Connect Opportunity video embeds
      // challenges.cloudflare.com: Turnstile challenge iframe
      "frame-src 'self' https://accounts.google.com https://docs.google.com https://drive.google.com https://calendar.google.com https://www.google.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.loom.com https://challenges.cloudflare.com",
      // Workers needed by Pyodide (blob: for inline workers, cdn.jsdelivr.net for Pyodide worker scripts)
      "worker-src 'self' blob: https://cdn.jsdelivr.net",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      // Clickjacking: restrict who may embed this site in a frame
      "frame-ancestors 'self'",
    ].join("; "),
  },
  {
    // Google OAuth uses a popup that posts back via window.opener.
    // 'same-origin' would sever that channel; 'same-origin-allow-popups' keeps
    // OAuth working while blocking external pages from adopting our opener.
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin-allow-popups",
  },
  {
    // Frontend (mindhive.science) and backend (backend.mindhive.science) share
    // the same registrable domain, so 'same-site' permits cross-subdomain
    // fetches while blocking cross-origin spectre-style reads.
    key: "Cross-Origin-Resource-Policy",
    value: "same-site",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The deploy script builds into a side directory (NEXT_DIST_DIR) so the
  // live server keeps serving .next, then swaps it in just before restart.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Replaces the deleted .babelrc (next/babel + babel-plugin-styled-components):
  // SWC's styled-components transform provides the same ssr/displayName behavior.
  compiler: {
    styledComponents: true,
  },
  // The old "next/babel" entry in .eslintrc.json failed to load, so builds have
  // never actually enforced lint; keep that behavior now that the config loads.
  // Run `npm run lint` manually.
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Deprecated Connect Opportunities UI now lives under Sponsor Connect.
  // Full page loads (bookmarks, emails, Update.window.open) still hit this.
  async redirects() {
    return [
      {
        source: "/dashboard/connect/opportunities",
        destination: "/dashboard/sponsor-connect/opportunities",
        permanent: true,
      },
    ];
  },
  // Non-production: browser Apollo uses same-origin /api/graphql (see config.js). Proxy to Keystone.
  // `npm run dev` runs `node server` without NODE_ENV=development; rewrites must still apply.
  // Omit when NODE_ENV=production — client uses https://backend.mindhive.science via withData.js.
  async rewrites() {
    if (process.env.NODE_ENV === "production") {
      return [];
    }
    const keystoneOrigin =
      process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4444";
    return [
      {
        source: "/api/graphql",
        destination: `${keystoneOrigin}/api/graphql`,
      },
      // Connect Opportunity media is stored on the Keystone host's local
      // filesystem. The storage adapter returns relative URLs (e.g.
      // /opportunity-covers/2026/06/abc.jpg) — proxy them through so the
      // browser doesn't try to fetch from the Next.js origin.
      {
        source: "/opportunity-covers/:path*",
        destination: `${keystoneOrigin}/opportunity-covers/:path*`,
      },
      {
        source: "/opportunity-videos/:path*",
        destination: `${keystoneOrigin}/opportunity-videos/:path*`,
      },
      {
        source: "/profile-videos/:path*",
        destination: `${keystoneOrigin}/profile-videos/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        // Task documents (jsPsych and p5) and the pinned jsPsych and p5 files
        // are loaded by a sandboxed frame with a null origin. They set their
        // own headers (pages/api/runtime/*): the app's CSP
        // would cut tasks off the network, and its same-site CORP would block
        // the frame from loading them at all.
        source: "/((?!api/runtime/(?:task|visual|jspsych|p5)/).*)",
        headers: securityHeaders,
      },
    ];
  },
  webpack(config) {
    // Plotly imports maplibre-gl global CSS from inside node_modules; Next rejects any CSS
    // in that dependency graph. Resolve the CSS request to a no-op JS module instead.
    config.resolve.alias = {
      ...config.resolve.alias,
      "maplibre-gl/dist/maplibre-gl.css": path.resolve(
        __dirname,
        "lib/maplibreGlPlotlyCssNoop.js",
      ),
    };
    // face-api (pulled in by yq-data) has a Node-only `require` branch webpack
    // can't analyse; harmless in the browser, but it's logged on every compile.
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      { module: /@vladmandic\/face-api/ },
    ];
    // Without this, face-api fails to load in production builds.
    config.module.rules.push({
      test: /@vladmandic[\\/]face-api[\\/]dist[\\/]face-api\.esm\.js$/,
      loader: path.resolve(__dirname, "lib/faceApiSwcFixLoader.js"),
    });
    return config;
  },
  i18n: {
    locales: [
      "en-us",
      "es-es",
      "es-la",
      "zh-cn",
      "fr-fr",
      "ar-ae",
      "hi-in",
      "hi-ma",
      "ru-ru",
      "nl-nl",
      "pt-br",
    ],
    defaultLocale: "en-us",
    localeDetection: true,
  },
};

const nextTranslate = require("next-translate-plugin");

// module.exports = nextConfig
module.exports = nextTranslate(nextConfig);
