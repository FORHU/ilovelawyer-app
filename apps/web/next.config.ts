import fs from "node:fs"
import path from "node:path"
import type { NextConfig } from "next"
import { AUTH_PATHS, versioned } from "./lib/api-version"

// next build doesn't auto-load .env.staging (only recognizes standard names), so
// load it explicitly — it's the one file CI writes NEXT_PUBLIC_* into from secrets.
const stagingEnvPath = path.join(import.meta.dirname, ".env.staging")
if (fs.existsSync(stagingEnvPath)) {
  process.loadEnvFile(stagingEnvPath)
}

// Server-to-server proxy target (read at build/runtime in Node, not sent to the
// browser as-is).
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001").replace(/\/$/, "")

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@workspace/ui"],
  // Belt-and-suspenders: strip console.log/info/debug from production builds at the
  // SWC compiler level (next build only, never next dev) so a future stray console.log
  // of sensitive data can't reach the shipped bundle even if a dev-only `if` guard
  // around it is missing or wrong. console.error/warn are kept for prod diagnostics.
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
  allowedDevOrigins: [
    "192.168.1.29",
    "ph.ilovelawyer",
    "uk.ilovelawyer",
    "ph-dev.ilovelawyer",
    "uk-dev.ilovelawyer",
    "ph.ilovelawyer.local",
    "uk.ilovelawyer.local",
    "ph-dev.ilovelawyer.local",
    "uk-dev.ilovelawyer.local",
    "ph-local.ilovelawyer.com",
    "uk-local.ilovelawyer.com",
    "ph.localhost",
    "uk.localhost",
    "kr.ilovelawyer",
    "kr-dev.ilovelawyer",
    "kr.ilovelawyer.local",
    "kr-dev.ilovelawyer.local",
    "kr-local.ilovelawyer.com",
    "kr.localhost",
  ],
  // Pin the workspace root to this pnpm workspace so Turbopack doesn't infer it
  // from the unrelated package-lock.json at the parent forhu-project/ directory.
  turbopack: {
    root: path.join(import.meta.dirname, "..", ".."),
  },
  // Next's default gzip compression buffers the whole response before flushing,
  // which breaks the incremental chat streaming proxied through rewrites() below.
  compress: false,
  // public/ files are served with max-age=0 by default, so every visit re-checked the multi-MB
  // landing videos and images. They change rarely; a day's cache (then a week of background
  // revalidation) keeps repeat visits fast. The names aren't versioned, so a replaced file can
  // take up to a day to reach returning visitors — give a new file a new name if it must show at once.
  async headers() {
    return [
      {
        source: "/landing/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ]
  },
  // Transcription was removed as a feature; old links and bookmarks land on the app home.
  async redirects() {
    return [
      { source: "/homepage/transcription", destination: "/homepage", permanent: false },
      { source: "/homepage/transcription/:path*", destination: "/homepage", permanent: false },
    ]
  },
  async rewrites() {
    const previewPath = versioned("/api/case-lawyer-invites/:token/preview")
    return [
      ...AUTH_PATHS.map((p) => {
        const versionedPath = versioned(p)
        return { source: versionedPath, destination: `${API_URL}${versionedPath}` }
      }),
      // isCookieProxiedPath (lib/api-version.ts) matches this same shape at request time.
      { source: previewPath, destination: `${API_URL}${previewPath}` },
      // File URLs are emitted by the API and opened directly by the browser viewer.
      {
        source: "/api/auth/approved-original/:caseId/:documentId",
        destination: `${API_URL}${versioned("/api/auth/approved-original/:caseId/:documentId")}`,
      },
    ]
  },
}

export default nextConfig
