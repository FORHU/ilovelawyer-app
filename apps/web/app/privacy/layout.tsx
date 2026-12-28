import type { Metadata } from "next"
import type { ReactNode } from "react"
import { shareImages } from "@/config/share-images"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"

// The page is a client component, so its title, description and indexing live here.
const COPY: Record<TenantCode, { title: string; description: string }> = {
  UK: {
    title: "Privacy Policy | ilovelawyer UK",
    description: "Read how ilovelawyer handles personal information when solicitors use the legal research and case management platform in the UK.",
  },
  PH: {
    title: "Privacy Policy | ilovelawyer Philippines",
    description: "Read how ilovelawyer handles personal information when lawyers use the legal research and case management platform in the Philippines.",
  },
  KR: {
    title: "개인정보 처리방침 | ilovelawyer 한국",
    description: "변호사가 한국에서 법률 리서치·사건 관리 플랫폼 ilovelawyer를 이용할 때 개인정보를 어떻게 처리하는지 확인하세요.",
  },
}

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getTenantCodeHint()
  if (tenant === null) return {}
  const { title, description } = COPY[tenant]
  const locale = getTenantCodeConfig(tenant).locale.replace("-", "_")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true }, // overrides the root layout's default-deny
    openGraph: { title, description, url: "/privacy", locale, type: "website", images: shareImages(tenant, title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages(tenant, title) },
  }
}

export default function PrivacyLayout({ children }: { children: ReactNode }) {
  return children
}
