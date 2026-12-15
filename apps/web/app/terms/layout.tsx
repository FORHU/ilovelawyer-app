import type { Metadata } from "next"
import type { ReactNode } from "react"
import { shareImages } from "@/config/share-images"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"

// The page is a client component, so its title, description and indexing live here.
const COPY: Record<TenantCode, { title: string; description: string }> = {
  UK: {
    title: "Terms and Conditions | ilovelawyer UK",
    description: "Read the terms and conditions that apply when you use ilovelawyer in the UK, the legal research and case management platform for solicitors.",
  },
  PH: {
    title: "Terms and Conditions | ilovelawyer Philippines",
    description: "Read the terms and conditions that apply when you use ilovelawyer in the Philippines, the legal research and case management platform for lawyers.",
  },
  KR: {
    title: "이용약관 | ilovelawyer 한국",
    description: "변호사를 위한 법률 리서치·사건 관리 플랫폼 ilovelawyer를 한국에서 이용할 때 적용되는 이용약관입니다.",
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
    openGraph: { title, description, url: "/terms", locale, type: "website", images: shareImages(tenant, title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages(tenant, title) },
  }
}

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children
}
