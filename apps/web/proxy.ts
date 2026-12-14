import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { PUBLIC_FOOTER_PATHS } from "@/config/public-footer-pages"
import { resolveTenantCodeFromHost } from "@/lib/tenant-code/resolve-host"

// Next.js 16 renamed middleware.ts -> proxy.ts (see node_modules/next/dist/docs/.../proxy.md) —
// this repo had neither file before, so proxy.ts is the correct convention for this version.
//
// This resolves the Tenant code from the request hostname only — it is presentation/routing
// context for unauthenticated pages (signup badge, initial UI), never the authority for an
// authenticated organization's Tenant (that's Organization.tenantId, resolved server-side on
// the API — see app/(protected)/layout.tsx for the mismatch-redirect that keeps these two
// concepts separate).
export function proxy(request: NextRequest) {
  const tenantCode = resolveTenantCodeFromHost(request.headers.get("host"))
  const { pathname } = request.nextUrl

  if (request.method === "POST" && (pathname === "/api/trial/start" || pathname === "/api/v1/trial/start")) {
    if (tenantCode === "UK") {
      return NextResponse.json({ message: "The UK lawyer workspace pilot is invitation only." }, { status: 403 })
    }
    // Only a host offering a guest trial can forward a start request to the API.
    if (!tenantCode || !getTenantCodeConfig(tenantCode).trial) {
      return NextResponse.json({ message: "The trial is not available here" }, { status: 404 })
    }
  }

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-tenant-code", tenantCode ?? "")

  const requestOverrides = { request: { headers: requestHeaders } }
  // Match an unregistered route before streaming so other tenants retain an HTTP 404.
  const response = tenantCode === null && PUBLIC_FOOTER_PATHS.includes(pathname)
    ? NextResponse.rewrite(new URL("/_not-found", request.url), requestOverrides)
    : NextResponse.next(requestOverrides)

  // Test sites (ph-dev., uk-dev., kr-dev.) stay crawlable so search engines can read this and drop them.
  if (/^[a-z]+-dev\./i.test(request.headers.get("host") ?? "")) {
    response.headers.set("X-Robots-Tag", "noindex")
  }

  // Non-httpOnly, presentation-only hint so client components can read the current hostname's
  // Tenant code without a hydration flash. Never treated as a trust boundary.
  if (tenantCode) {
    response.cookies.set("tenant-code-hint", tenantCode, { httpOnly: false, sameSite: "lax", path: "/" })
  } else {
    response.cookies.delete("tenant-code-hint")
  }

  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
