import type { TenantCode } from "@/lib/tenant-code/resolve-host"

export type RegionalFooterTenant = Exclude<TenantCode, "UK">

// Labels per tenant, per display language. A language a tenant has no label for falls back to the
// shared `footer.columns.*` translations in the landing namespace (see footer-section-base.tsx).
export const REGIONAL_FOOTER_PAGES = {
  helpCentre: {
    path: "/help",
    layout: "faq",
    labels: { PH: { en: "Help Center and FAQ", tl: "Help Center at FAQ" }, KR: { ko: "고객센터 및 FAQ", en: "Help Center and FAQ" } },
  },
  caseFiles: {
    path: "/case-files",
    layout: "workflow",
    labels: { PH: { en: "Case Files", tl: "Mga Case File" }, KR: { ko: "사건 파일", en: "Case Files" } },
  },
  caseWorkspace: {
    path: "/case-workspace",
    layout: "workflow",
    labels: { PH: { en: "Case Workspace", tl: "Case Workspace" }, KR: { ko: "사건 작업 공간", en: "Case Workspace" } },
  },
  aiConsultation: {
    path: "/ai-legal-consultation",
    layout: "workflow",
    labels: { PH: { en: "AI Legal Consultation", tl: "AI Legal Consultation" }, KR: { ko: "AI 법률 리서치", en: "AI Legal Research" } },
  },
  calendar: {
    path: "/calendar",
    layout: "workflow",
    labels: { PH: { en: "Calendar", tl: "Kalendaryo" }, KR: { ko: "캘린더", en: "Calendar" } },
  },
  documentUpload: {
    path: "/document-upload",
    layout: "guidance",
    labels: { PH: { en: "Document Upload", tl: "Pag-upload ng Dokumento" }, KR: { ko: "문서 업로드", en: "Document Upload" } },
  },
  firmSettings: {
    path: "/firm-settings",
    layout: "guidance",
    labels: { PH: { en: "Firm Settings", tl: "Firm Settings" }, KR: { ko: "로펌 설정", en: "Firm Settings" } },
  },
  inviteYourTeam: {
    path: "/invite-your-team",
    layout: "workflow",
    labels: { PH: { en: "Invite Your Team", tl: "Anyayahan ang Iyong Team" }, KR: { ko: "팀 초대하기", en: "Invite Your Team" } },
  },
  legalTerminal: {
    path: "/legal-terminal",
    layout: "showcase",
    labels: { PH: { en: "Legal Terminal", tl: "Legal Terminal" }, KR: { ko: "리걸 터미널", en: "Legal Terminal" } },
  },
  plansAndPricing: {
    path: "/pricing",
    layout: "faq",
    labels: { PH: { en: "Plans and Pricing", tl: "Mga Plano at Presyo" }, KR: { ko: "플랜 및 요금제", en: "Plans and Pricing" } },
  },
  researchLibrary: {
    path: "/research-library",
    layout: "workflow",
    labels: { PH: { en: "Research Library", tl: "Research Library" }, KR: { ko: "리서치 라이브러리", en: "Research Library" } },
  },
  rolesAndPermissions: {
    path: "/roles-and-permissions",
    layout: "guidance",
    labels: { PH: { en: "Roles and Permissions", tl: "Mga Role at Pahintulot" }, KR: { ko: "역할 및 권한", en: "Roles and Permissions" } },
  },
} as const

export type RegionalFooterPage = keyof typeof REGIONAL_FOOTER_PAGES

/** The page's label on this tenant's site in `language`, or undefined when there is none. */
export function regionalFooterLabel(
  page: RegionalFooterPage,
  tenant: RegionalFooterTenant,
  language: string,
): string | undefined {
  const labels: Partial<Record<string, string>> = REGIONAL_FOOTER_PAGES[page].labels[tenant]
  return labels[language]
}

export const PUBLIC_FOOTER_PATHS: readonly string[] = Object.values(REGIONAL_FOOTER_PAGES)
  .map(({ path }) => path)
  .sort()
