import type { TenantCodeConfig } from "./types"

export const ukTenantCodeConfig: TenantCodeConfig = {
  code: "UK",
  displayName: "United Kingdom",
  countryName: "United Kingdom",
  locale: "en-GB",
  languages: ["en"],
  defaultLanguage: "en",
  currency: "GBP",
  i18nContext: "UK",
  paysLawyerDirectly: true,
  weekStartsOn: 1,
  trial: true,
  branding: {
    flag: "🇬🇧",
  },
  landingAssets: {
    heroVideos: ["/landing/videos/hero-1.mp4", "/landing/videos/hero-2.mp4", "/landing/videos/hero-3.mp4"],
    heroPosters: ["/landing/uk/hero-1.jpg", "/landing/uk/hero-2.jpg", "/landing/uk/hero-3.jpg"],
    firmWorkspace: "/landing/uk/firm-workspace.jpg",
  },
  ui: {
    tenantCodeLabel: "UK jurisdiction",
    organizationLabel: "Organisation",
    showPhilippineStatutoryLibrary: false,
    caseIntake: {
      caseTitleExample: "Smith v Jones",
      jurisdictionExample: "County Court at Central London",
      ukJurisdictionOptions: ["England and Wales", "Scotland", "Northern Ireland"],
    },
    capabilities: {
      // chat-wonder-v2-api routes UK requests to its own `legal_uk` persona (UK tool
      // whitelist + prompt) — see ilovelawyer-api's chatWonder.ts and
      // legal/uk/legal-knowledge/uk-legal-knowledge.provider.ts.
      aiChat: "available",
      cases: "available",
      documents: "available",
      // Live UK Library — case law (TNA Find Case Law) + legislation (legislation.gov.uk),
      // proxied through the UK Legal MCP. See ilovelawyer-api's legal/law-source/uk and
      // docs/adr/0005-uk-library-source.md. (The separate pre-ingested `documents` corpus at
      // /api/legal-rag/* is still PH-only — the library/documents route is guarded for UK.)
      legalSearch: "available",
      // The citation-check UI only ever submits free-text quotedText/officialText — it never
      // exposes a legalRagId picker into the PH-only corpus, so it's already tenant-neutral
      // and fully available. (The backend still rejects a legalRagId-based check against a
      // non-PH case as defense-in-depth, in case another client ever sends one.)
      citations: "available",
      // Real UK deadline engine exists (3 CPR rules) but is explicitly
      // LEGAL_REVIEW_REQUIRED and dual-attorney-confirmation gated on the backend —
      // shown, not hidden.
      deadlines: "available-provisional",
      // Lawyers receive clients from the client app (ilovelawyer.com): profile settings first.
      clientRequests: "available",
      lawyerApplication: "available",
      // Switched off with PH's while this is tested: no Organization page, and sign-up sets everyone up
      // as Solo (WorkspaceSetup skips the choice). Flip back to "available" to turn them on again.
      organization: "coming-soon",
      plans: "available",
    },
  },
}
