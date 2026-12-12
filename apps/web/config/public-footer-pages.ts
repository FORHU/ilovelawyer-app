import type { TenantCode } from "@/lib/tenant-code/resolve-host"

export type RegionalFooterTenant = Exclude<TenantCode, "UK">

export const REGIONAL_FOOTER_PAGES = {
  helpCentre: {
    path: "/help",
    layout: "faq",
    labels: { PH: "Help Center and FAQ", KR: "고객센터 및 FAQ" },
  },
  caseFiles: {
    path: "/case-files",
    layout: "workflow",
    labels: { PH: "Case Files", KR: "사건 파일" },
  },
  caseWorkspace: {
    path: "/case-workspace",
    layout: "workflow",
    labels: { PH: "Case Workspace", KR: "사건 작업 공간" },
  },
  aiConsultation: {
    path: "/ai-legal-consultation",
    layout: "workflow",
    labels: { PH: "AI Legal Consultation", KR: "AI 법률 리서치" },
  },
  calendar: {
    path: "/calendar",
    layout: "workflow",
    labels: { PH: "Calendar", KR: "캘린더" },
  },
  documentUpload: {
    path: "/document-upload",
    layout: "guidance",
    labels: { PH: "Document Upload", KR: "문서 업로드" },
  },
  firmSettings: {
    path: "/firm-settings",
    layout: "guidance",
    labels: { PH: "Firm Settings", KR: "로펌 설정" },
  },
  inviteYourTeam: {
    path: "/invite-your-team",
    layout: "workflow",
    labels: { PH: "Invite Your Team", KR: "팀 초대하기" },
  },
  legalTerminal: {
    path: "/legal-terminal",
    layout: "showcase",
    labels: { PH: "Legal Terminal", KR: "리걸 터미널" },
  },
  plansAndPricing: {
    path: "/pricing",
    layout: "faq",
    labels: { PH: "Plans and Pricing", KR: "플랜 및 요금제" },
  },
  researchLibrary: {
    path: "/research-library",
    layout: "workflow",
    labels: { PH: "Research Library", KR: "리서치 라이브러리" },
  },
  rolesAndPermissions: {
    path: "/roles-and-permissions",
    layout: "guidance",
    labels: { PH: "Roles and Permissions", KR: "역할 및 권한" },
  },
} as const

export type RegionalFooterPage = keyof typeof REGIONAL_FOOTER_PAGES

export const PUBLIC_FOOTER_PATHS: readonly string[] = Object.values(REGIONAL_FOOTER_PAGES)
  .map(({ path }) => path)
  .sort()
