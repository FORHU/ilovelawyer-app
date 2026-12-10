import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import type { SupportedLanguage } from "@/lib/i18n/languages"

/**
 * Per-tenant feature availability. Mirrors what the backend's registry-selector pattern
 * (ilovelawyer-api's prompt-registry.ts, deadline-engine.registry.ts, legal-knowledge.registry.ts)
 * already enforces server-side — this is a presentation-layer reflection of that reality, not a
 * separate source of truth. Keep in sync with those registries; don't invent a status here that
 * the backend doesn't actually back up.
 *
 * - "available": fully working, no caveats.
 * - "available-provisional": real, working functionality that is explicitly unvalidated/pending
 *   legal review (backend marks this LEGAL_REVIEW_REQUIRED) — shown, not hidden, with a badge.
 * - "pending-persona": the feature works but its AI grounding isn't tenant-aware yet.
 * - "coming-soon": not implemented for this tenant yet; gated from the UI.
 */
export type CapabilityStatus = "available" | "available-provisional" | "pending-persona" | "coming-soon"

export interface TenantCapabilities {
  aiChat: CapabilityStatus
  cases: CapabilityStatus
  documents: CapabilityStatus
  /** Corpus-backed browse/search — the Legal Library. */
  legalSearch: CapabilityStatus
  /** legalRagId-based citation checking in the Legal Terminal. */
  citations: CapabilityStatus
  deadlines: CapabilityStatus
  /** Receiving clients from the client app (the UK client-to-lawyer hand-off). The API only
   * serves it to UK lawyers (ilovelawyer-api LawyerProfileSvc). */
  clientRequests: CapabilityStatus
  /** The Lawyer Application an admin approves (UK and PH, with each country's registration
   * fields). On UK approval unlocks clientRequests; on PH it only shows an Approved badge. */
  lawyerApplication: CapabilityStatus
  /** The Organization page (firm details, members, invites) and its profile-menu item. "coming-soon"
   * greys the menu item out and shows a Coming soon screen at /homepage/organization — except to a
   * user with a pending invite, who still needs the page to accept it. It also removes the "How will
   * you use ilovelawyer?" choice from sign-up: every new lawyer is set up as Solo. */
  organization: CapabilityStatus
  /** The Plans page and its profile-menu item. "coming-soon" greys the item out and shows a
   * Coming soon screen at /homepage/plans. */
  plans: CapabilityStatus
  /** Sharing a case with other people: the Share button on the case page and the Share item in the
   * case list's row menu. "coming-soon" hides both. Cases already shared stay readable. */
  caseSharing: CapabilityStatus
}

/**
 * Presentation-only configuration: UI copy, branding, locale/formatting. Never legal content
 * (deadlines, court rules, statutes, procedural rules) — that lives entirely in the backend's
 * legal/ layer (ilovelawyer-api/src/legal), selected by the organization's persisted
 * Tenant, never by this frontend config.
 */
export interface TenantCodeConfig {
  code: TenantCode
  displayName: string
  countryName: string
  locale: string
  /** Display languages offered on this tenant's site (language menu, landing footer). Korean and
   * Tagalog serve the PH market; the UK site is English-only; the KR site is Korean first. */
  languages: readonly SupportedLanguage[]
  /** The language a first visit gets, and the fallback when a stored choice isn't in `languages`. */
  defaultLanguage: SupportedLanguage
  /** ISO 4217 code for amounts shown in this tenant's own currency (damages, fees). */
  currency: "PHP" | "GBP" | "KRW"
  /** i18next context for copy that differs by site: `t(key, { context })` reads `key_UK` /
   * `key_KR` and falls back to the plain key when that variant isn't written. Null reads the
   * plain key (PH). */
  i18nContext: "UK" | "KR" | null
  /** Clients pay the hired lawyer directly, never through ilovelawyer, and no platform fee is taken
   * (ilovelawyer-api#695, #694): no earnings or payouts to show. The API's `paysLawyerDirectly` on a
   * client request says the same; this is for screens with no request, like Earnings. */
  paysLawyerDirectly: boolean
  /** First day of the week in calendars and date pickers (date-fns `weekStartsOn`). */
  weekStartsOn: 0 | 1
  /** Whether visitors can try a consultation before signing up (app/trial). The API decides too
   * (ilovelawyer-api trial.service.ts); keep the two in step. */
  trial: boolean
  branding: {
    flag: string
  }
  /** Landing-page asset paths (hero background is video, the rest are images). Copy and
   * mock content belong in i18n (`_UK` context suffix); only asset paths live here,
   * following the same philosophy as `ui`. */
  landingAssets: {
    /** Omitted for a tenant whose hero is still images: the posters below are then the slides,
     * advanced on a timer. */
    heroVideos?: [string, string, string]
    /** Poster frames shown before each hero video's first frame decodes, or the slides
     * themselves when there are no videos. */
    heroPosters: [string, string, string]
    /** Alt text for each still hero slide (only used when there are no videos), in the site's
     * default language — read by Google Images and screen readers. Omit to keep them decorative. */
    heroAlts?: [string, string, string]
    firmWorkspace: string
  }
  ui: {
    tenantCodeLabel: string
    organizationLabel: string
    /** Whether to show the PH-only static statute library (civil-code, labor-code, etc.) in
     * navigation — there is no UK equivalent content yet, so this stays false for UK. */
    showPhilippineStatutoryLibrary: boolean
    capabilities: TenantCapabilities
    caseIntake: {
      /** Placeholder example for the "Case Title / Caption" field on case creation —
       * interpolated into create-case's `sectionIdentity.caseTitlePlaceholder` i18n key. */
      caseTitleExample: string
      /** Placeholder example for the "Court / jurisdictional branch" field on case creation —
       * interpolated into create-case's `sectionIdentity.jurisdictionPlaceholder` i18n key. */
      jurisdictionExample: string
      /** Selectable UK legal-system values (matches the backend's Case.ukJurisdiction enum,
       * see ilovelawyer-api's case.validation.ts) for the "Jurisdiction" selector on case
       * creation — distinct from `jurisdictionExample` above, which is the free-text
       * court/venue field. Empty for tenants with no sub-national jurisdiction split (e.g.
       * PH), which hides the selector entirely rather than showing it with no options. */
      ukJurisdictionOptions: readonly string[]
    }
  }
}
