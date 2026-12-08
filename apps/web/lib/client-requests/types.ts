import type { ClaimOutcome, ClientRequestStatus, EngagementCompletion, LawyerExitForLawyer, Money, Quotation, QuoteTerms, QuoteType, RequestUrgency, UkJurisdiction } from "@/lib/client-handoff"

// ClientRequestForLawyer and its parts, from ilovelawyer-api's swagger-client-handoff.ts
// (GET /api/client-requests, built in #511/#512).

export type ClientRequestInboxView = "inbox" | "mine" | "history"

/** CaseBrief: what every matching lawyer sees before a claim. Never party names, documents or
 * document names. */
export interface CaseBrief {
  summary: string
  /** The case's areas by name, as when the brief was written. */
  caseAreas: string[]
  ukJurisdiction: UkJurisdiction | null
  urgency: RequestUrgency
  knownDeadline: string | null
  clientNote: string
  generatedAt: string
  /** The client's intake (docs/adr/0018-client-app-is-intake-not-advice.md in the API repo),
   * redacted the same way summary/clientNote are: no names, no document names, no source ids.
   * Null until the client's intake has run at least once. */
  intake: AnonymisedIntake | null
}

export interface IntakeCompleteness {
  ready: boolean
  criteria: { key: string; label: string; met: boolean }[]
}

/** The redacted shape of the client's intake a lawyer sees before claiming (CaseBrief.intake). */
export interface AnonymisedIntake {
  timeline: { id: string; date: string | null; datePrecision: "DAY" | "MONTH" | "YEAR" | "UNKNOWN"; text: string }[]
  goals: { id: string; text: string }[]
  concerns: { id: string; text: string }[]
  questionsForLawyer: { id: string; text: string }[]
  deadlines: { id: string; date: string | null; text: string }[]
  missing: { id: string; question: string; why: string }[]
  completeness: IntakeCompleteness | null
}

/** The full intake (GET /client-requests/{id}/intake-package, ENGAGED only): real names and
 * document names — the lawyer already has full case access through the engagement grant. Each
 * item's own source(s) say whether it's something the client entered on the case form, said in
 * the Interview, or came from a document (and which page) — never shown as settled fact beyond
 * what its source actually supports. */
export type IntakeSourceKind = "CASE_DETAILS" | "CLIENT" | "DOCUMENT"
export interface IntakeSource {
  kind: IntakeSourceKind
  messageId: string | null
  documentId: string | null
  documentName: string | null
  page: number | null
}
export interface IntakeItem {
  id: string
  text: string
  sources: IntakeSource[]
}
export interface IntakePerson {
  id: string
  name: string
  role: string
  sources: IntakeSource[]
}
export interface IntakeEvent {
  id: string
  text: string
  date: string | null
  sources: IntakeSource[]
}
export interface IntakeDeadline {
  id: string
  text: string
  date: string | null
  sources: IntakeSource[]
}
export interface IntakeGap {
  id: string
  question: string
  why: string
}
export interface IntakeConflict {
  id: string
  description: string
  sources: IntakeSource[]
}
export interface CaseIntake {
  generatedAt: string | null
  status: "EMPTY" | "RUNNING" | "READY" | "FAILED" | "STALE"
  summary: string | null
  people: IntakePerson[]
  timeline: IntakeEvent[]
  facts: IntakeItem[]
  goals: IntakeItem[]
  concerns: IntakeItem[]
  questionsForLawyer: IntakeItem[]
  deadlines: IntakeDeadline[]
  missing: IntakeGap[]
  conflicts: IntakeConflict[]
  completeness: IntakeCompleteness | null
}

export interface IntakePackageMessage {
  id: string
  role: "CLIENT" | "AI"
  text: string
  createdAt: string
}

export interface IntakePackageDocument {
  id: string
  name: string
  status: "PENDING" | "READY" | "FAILED"
  category: string | null
  url: string | null
  /** The client's note on it from the evidence step: in their words (CLIENT), or the AI's draft they
   * left as it was (AI). Both null when it has none. */
  note: string | null
  noteBy: "AI" | "CLIENT" | null
}

/** A proof the client was asked for in the evidence step: added (documentId is one of the
 * documents), still to add, or one they said they don't have. */
export interface IntakePackageEvidence {
  id: string
  title: string
  why: string
  state: "ADDED" | "OPEN" | "DISMISSED"
  documentId: string | null
}

export interface IntakePackageForLawyer {
  requestId: string
  caseId: string
  caseDetails: {
    title: string
    caseAreas: string[]
    ukJurisdiction: UkJurisdiction | null
    town: string | null
    side: "CLAIMANT" | "RESPONDENT" | null
    otherParties: { name: string; role: string }[]
    clientNote: string
  }
  intake: CaseIntake
  transcript: IntakePackageMessage[]
  documents: IntakePackageDocument[]
  /** Empty when the case never went through the evidence step (and from an API before it). */
  evidence?: IntakePackageEvidence[]
}

export interface Quote {
  type: QuoteType
  amount: Money
  message: string
  sentAt: string
}

export interface ClaimSummary {
  byMe: boolean
  /** Only on the holder's own copy, and the organization's OWNER/ADMIN. */
  lawyer?: { id: string; name: string }
  claimedAt: string
  /** 24h after joining: the time to quote. A quoted claim waits for the client. */
  claimExpiresAt: string | null
  /** Null while it's open. NOT_CHOSEN: the client hired another lawyer, or didn't pick in time. */
  outcome?: ClaimOutcome | null
}

export type ChargeStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED"

export interface ChargeSummary {
  id: string
  status: ChargeStatus
  amount: Money
  failureReason: string | null
}

export interface Engagement {
  /** The independently owned lawyer matter created on direct consultation approval. */
  lawyerCaseId?: string | null
  lawyerCaseOrganizationId?: string | null
  /** The client's case, open read-only through /my-cases/{caseId}. */
  caseId: string
  /** The client's workspace the case lives in: opened as a shared workspace (X-Organization-Id). */
  workspaceId: string
  clientName: string
  engagedAt: string
  closedAt: string | null
  closedBy: "LAWYER" | "CLIENT" | null
  /** The lawyer's workspace copy, once made. */
  copyCaseId: string | null
  /** On one request (GET, close), not on lists: the client paid through ilovelawyer, so closing
   * needs an outcome (work finished, or can't continue). */
  paid?: boolean
  /** On one request: the lawyer's own Lawyer Exit, if they closed saying they couldn't continue. */
  exit?: LawyerExitForLawyer | null
  /** The lawyer's "the work is finished": waiting on the client to confirm, or answered. Null until
   * they've said it; missing from an older API. */
  completion?: EngagementCompletion | null
}

export interface ClientRequestForLawyer {
  approvalConsented?: boolean
  approvalConsentState?: {
    mode: "SCOPED_V1"
    status: "VALID" | "STALE"
    generationId: string
  }
  /** Set by the API for the consent version agreed when this request was created. */
  workflow?: "DIRECT" | "KR_DIRECT" | "LEGACY"
  id: string
  status: ClientRequestStatus
  /** Own-lawyer invitations can create an engagement without a marketplace brief. */
  brief: CaseBrief | null
  routedAt: string | null
  /** 48h after routing: until then, lawyers can join while a place is free. */
  routingExpiresAt: string | null
  /** Several lawyers (phase 5): how many are on it now, of maxLawyers. */
  lawyersOn?: number
  maxLawyers?: number
  /** The client asked for this lawyer by name, from the client app's Find a lawyer. */
  askedForYou?: boolean
  /** Only this lawyer is offered it until routingExpiresAt; after that, or once they pass, it goes to
   * every matching lawyer. */
  onlyForYou?: boolean
  claim: ClaimSummary | null
  quote: Quote | null
  /** The lawyer's quotation: their draft, or the one they sent, with what the client pays, the
   * platform fee deducted from it, what the lawyer receives and the expiry. Null before they start one. */
  quotation: Quotation | null
  /** How the platform fee on a quote is worked out now, for the form's preview. */
  quoteTerms: QuoteTerms
  /** The old introduction fee: only charged on requests the client confirmed before quotation payments. */
  perCaseFee: Money
  /** The client pays this lawyer directly (KR): no quotation payment, earning or platform fee through
   * ilovelawyer. Missing from an older API. */
  paysLawyerDirectly?: boolean
  /** That per-case fee's charge, on those requests only. */
  charge: ChargeSummary | null
  engagement: Engagement | null
  assignedTo: { id: string; name: string } | null
}

export interface ClientRequestListResponse {
  total: number
  data: ClientRequestForLawyer[]
}
