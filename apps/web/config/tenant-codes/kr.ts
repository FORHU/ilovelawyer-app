import type { TenantCodeConfig } from "./types"

/** South Korea: kr.ilovelawyer.com (dev: kr-dev.ilovelawyer.com, local:
 * http://kr-dev.ilovelawyer.local:3002). Being built in steps; every capability that needs Korean
 * legal content or a KR-aware API stays "coming-soon" until that part ships. */
export const krTenantCodeConfig: TenantCodeConfig = {
  code: "KR",
  displayName: "South Korea",
  countryName: "South Korea",
  // Korean date order on this site whatever the display language: 2026년 11월 12일.
  locale: "ko-KR",
  languages: ["ko", "en"],
  defaultLanguage: "ko",
  currency: "KRW",
  i18nContext: "KR",
  // KR clients pay the lawyer directly: no quotation payments, platform fee, earnings or payouts.
  paysLawyerDirectly: true,
  weekStartsOn: 0,
  // Agreed: KR gets the free trial. It's consultation-only, so it opens together with aiChat.
  trial: false,
  branding: {
    flag: "🇰🇷",
  },
  // The KR hero is three still images (no videos). firmWorkspace still borrows UK's photo; it
  // only shows in the testimonial section, which is switched off.
  landingAssets: {
    heroPosters: ["/landing/kr/hero-1.jpg", "/landing/kr/hero-2.jpg", "/landing/kr/hero-3.jpg"],
    heroAlts: [
      "법률사무소에서 사건 서류를 함께 검토하는 두 변호사",
      "사무실에서 노트북으로 사건 자료를 정리하는 변호사",
      "정의의 여신상 옆에서 노트북으로 법률 리서치를 하는 변호사",
    ],
    firmWorkspace: "/landing/uk/firm-workspace.jpg",
  },
  ui: {
    tenantCodeLabel: "Korean jurisdiction",
    organizationLabel: "Law firm",
    showPhilippineStatutoryLibrary: false,
    caseIntake: {
      caseTitleExample: "2026가합12345 손해배상(기)",
      jurisdictionExample: "서울중앙지방법원",
      // One legal system, so the sub-jurisdiction selector stays hidden.
      ukJurisdictionOptions: [],
    },
    capabilities: {
      // Chat Wonder's legal_kr persona (Korean Law MCP; chat-wonder-v2-api PR #141), which the API
      // picks with the [legal ai kr] tag. No Korean doctrine guards yet, and the analysis panes have
      // no KR prompts yet; this is chat and consultation only.
      aiChat: "available",
      cases: "available",
      documents: "available",
      // The KR Library: law.go.kr statutes (법령) and court decisions (판례) through the Korean Law
      // MCP — ilovelawyer-api's legal/law-source/kr and lib/law/library-config.ts here.
      legalSearch: "available",
      // Free-text check only, so it's tenant-neutral (same reasoning as UK).
      citations: "available",
      // Needs a KR deadline engine in the API.
      deadlines: "coming-soon",
      // KR clients ask KR lawyers (verified KR registration), quoted and paid in won. The referral
      // model still needs Korean legal review (Attorney-at-Law Act Art. 34).
      clientRequests: "available",
      // The KR registration: Korean Bar Association number and local bar, plus the optional
      // qualification route, specialties and registration date. Approval lets a new KR lawyer in
      // (verify before plan, as on UK).
      lawyerApplication: "available",
      organization: "available",
      plans: "available",
      // Share is off on KR too (#1187), so no site offers it. Set here rather than left to
      // NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO, so it stays hidden whether or not that switch is on.
      caseSharing: "coming-soon",
    },
  },
}
