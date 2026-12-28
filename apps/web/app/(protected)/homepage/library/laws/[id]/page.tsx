"use client"
import React, { Suspense } from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { PageShell } from "@/components/page-shell"
import { LawDocumentHeader } from "@/components/library/law-document-header"
import { LawPdfViewer } from "@/components/library/law-pdf-viewer"
import { LawFullTextViewer } from "@/components/library/law-full-text-viewer"
import {
  type LawCategoryParam,
  type LawDocument,
  useLawDocumentQuery,
} from "@/lib/law/queries"
import { getLibraryConfig } from "@/lib/law/library-config"
import { API_BASE_URL } from "@/lib/fetch"
import { useAuthStore } from "@/lib/store/auth.store"
import { useTenantCodeFeatureGuard } from "@/components/tenant-code-feature-guard"

export default function LawDocumentPage() {
  return (
    <Suspense fallback={null}>
      <LawDocumentPageContent />
    </Suspense>
  )
}

/** Collapses near-duplicate citation strings — citations_network sometimes returns both a
 * zero-padded and an unpadded form, e.g. "[2026] UKFTT 01281 (GRC)" and "[2026] UKFTT 1281 (GRC)". */
function dedupeCitations(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of items) {
    const key = raw.toLowerCase().replace(/\s+/g, " ").replace(/\b0+(\d)/g, "$1").trim()
    if (key && !seen.has(key)) {
      seen.add(key)
      out.push(raw)
    }
  }
  return out
}

function LawDocumentPageContent() {
  const guard = useTenantCodeFeatureGuard("legalSearch", {
    eyebrow: "Research · Library",
    heading: "Not available for your jurisdiction",
    body: (displayName) =>
      `The legal research library isn't available for ${displayName} organizations yet.`,
  })
  const { t } = useTranslation("library")
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const category = (searchParams.get("category") ??
    "jurisprudence") as LawCategoryParam

  // The library's own query string (filter + page) it was opened from — the path stays fixed, so
  // this only ever restores library state, never navigates elsewhere.
  const from = searchParams.get("from")
  // A chat citation's pinpoint ("s 49") — UK legislation opens on that section. Same strict
  // shape the API proxy accepts.
  const rawSection = searchParams.get("section")
  // KR statutes are cited by article ("제23조", "제23조의2"); the text opens at that article.
  const section = rawSection && (/^[0-9]+[A-Z]*$/i.test(rawSection) || /^제\d+조(?:의\d+)?$/.test(rawSection)) ? rawSection : null
  const backHref = from ? `/homepage/library?${new URLSearchParams(from)}` : "/homepage/library"

  const { data, isLoading, isError } = useLawDocumentQuery({
    category,
    id: params.id,
  })

  if (guard) return guard

  return (
    <PageShell>
      <main className="flex w-full flex-1 flex-col pt-16">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-6 py-8 md:px-10">
          <Link
            href={backHref}
            className="inline-flex w-fit items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {t("lawDoc.back")}
          </Link>

          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {t("lawDoc.loading")}
            </div>
          )}

          {isError && (
            <div className="py-16 text-center text-sm text-red-600 dark:text-red-400">
              {t("lawDoc.error")}
            </div>
          )}

          {data && <DocumentBody doc={data} section={section} backHref={backHref} />}
        </div>
      </main>
    </PageShell>
  )
}

function DocumentBody({
  doc,
  section,
  backHref,
}: {
  doc: LawDocument
  section: string | null
  backHref: string
}) {
  const { t } = useTranslation("library")
  const [wholeAct, setWholeAct] = React.useState(false)
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode)
  const cfg = getLibraryConfig(tenantCode)
  const { item, detail } = doc
  const isRa = cfg.isLegislation(item.dataset)
  const isUk = tenantCode === "UK"
  // A site's own names for a decision's sections (KR: 판시사항, 판결요지 …), else the generic ones.
  const docLabel = (key: "legalIssues" | "courtReasoning" | "disposition" | "legalRulesCited" | "relatedCases") =>
    t(cfg.docLabelKeys?.[key] ?? `lawDoc.${key}`)
  // A cited section of a UK Act opens on just that section (the proxy's `?section=`), with a
  // toggle out to the whole Act.
  const isUkLegislation = isUk && isRa
  const ukSection = isUkLegislation && section && /^[0-9]+[A-Z]*$/i.test(section) ? section : null
  const showSection = !!ukSection && !wholeAct
  // Several upstreams (legislation.gov.uk, the TNA judgment site, and juris.ph itself for PH
  // jurisprudence/republic-acts) send X-Frame-Options/CSP headers that block framing outright —
  // a direct top-level link to the same URL opens fine, but as an <iframe src> it renders blank.
  // Every document loads through our same-origin `/api/law/:id/pdf` proxy instead, which re-serves
  // the bytes without those headers. The proxy 502s (blank frame) if the upstream is unreachable;
  // the header's "View source" link is the way out then.
  const pdfSrc = `${API_BASE_URL}/api/law/${item.stored_id}/pdf${showSection ? `?section=${encodeURIComponent(section!)}` : ""}`
  const hasPdf = isUk || !!item.pdf_url
  // Fallback for the common PH case: no framable PDF (every Republic Act, plus any decision
  // juris.ph didn't supply a source_pdf_url for) but a PDF-extracted full text is available —
  // see LawSvc.ensureFullText. UK never populates full_text; it always has the /pdf proxy instead.
  const hasFullText = !hasPdf && !isUk && !!item.full_text
  const hasDocument = hasPdf || hasFullText
  // KR: law.go.kr forwards this decision to the National Tax Service's 국세법령정보시스템 and holds
  // no text for it, so the page says where to read it instead of "can't load".
  const ntsHeld = detail.full_text_publisher === "nts"

  const sections = isRa ? (
    <>
      <Prose label={t("lawDoc.summary")} text={item.summary} />
      <Prose
        label={t("lawDoc.purpose")}
        text={detail.legislative_agenda_purpose}
      />
      <Prose
        label={t("lawDoc.affectedLaws")}
        text={detail.affected_laws_amendments}
      />
      {detail.sections && detail.sections.length > 0 && (
        <Card label={t("lawDoc.sections")}>
          <ol className="flex flex-col gap-3">
            {detail.sections.map((s, i) => (
              <li
                key={i}
                className="flex flex-col gap-1 border-l-2 border-border pl-3"
              >
                {s.title && (
                  <span className="text-sm font-semibold text-foreground">
                    {s.title}
                  </span>
                )}
                {s.summary && (
                  <span className="text-sm leading-relaxed text-muted-foreground">
                    {s.summary}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}
      <ListBlock
        label={t("lawDoc.keyProvisions")}
        items={detail.key_provisions}
      />
    </>
  ) : (
    <>
      <Prose label={t("lawDoc.facts")} text={item.facts} />
      <Prose
        label={t("lawDoc.proceduralHistory")}
        text={detail.procedural_history}
      />
      <ListBlock label={docLabel("legalIssues")} items={detail.legal_issues} />
      <Prose label={docLabel("courtReasoning")} text={detail.court_reasoning} />
      <Prose label={docLabel("disposition")} text={item.disposition} />
      <ListBlock
        label={docLabel("legalRulesCited")}
        items={item.legal_rules_cited}
      />
      <ListBlock
        label={docLabel("relatedCases")}
        items={dedupeCitations(detail.related_cases_cited)}
      />
      {/* PH only — for UK these are the same citations as "Related cases cited" above. */}
      {!isUk && (
        <ListBlock
          label={t("lawDoc.citedNumbers")}
          items={[...detail.cited_gr_numbers, ...detail.cited_ra_numbers]}
        />
      )}
    </>
  )

  const cards = (
    <>
      {sections}
      {detail.keywords.length > 0 && (
        <Card label={t("lawDoc.keywords")}>
          <div className="flex flex-wrap gap-1.5">
            {detail.keywords.map((k) => (
              <span
                key={k}
                className="rounded-md bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
              >
                {k}
              </span>
            ))}
          </div>
        </Card>
      )}
    </>
  )

  const documentPanel = hasDocument && (
    // lg height: the viewport minus the app header (4rem), the compact bar (3rem) and 1rem of air,
    // so a panel scrolled to fill the screen isn't hidden behind LawDocumentHeader's bar.
    <section className="flex h-[75vh] min-w-0 scroll-mt-28 flex-col gap-2 rounded-lg border border-border bg-card p-3 lg:h-[calc(100vh-8rem)]">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {showSection
            ? t("lawDoc.sectionHeading", { section })
            : // UK legislation is legislation.gov.uk's HTML text, and KR documents are law.go.kr's
              // text, not a PDF — don't call either a document.
              t(isUkLegislation || tenantCode === "KR" ? "lawDoc.fullText" : "lawDoc.document")}
        </h2>
        {ukSection && (
          <button
            type="button"
            onClick={() => setWholeAct((v) => !v)}
            className="text-xs text-blue-900 hover:underline dark:text-blue-400"
          >
            {wholeAct ? t("lawDoc.viewSection", { section }) : t("lawDoc.viewWholeAct")}
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1">
        {hasPdf ? (
          <LawPdfViewer url={pdfSrc} />
        ) : (
          <LawFullTextViewer text={item.full_text!} article={tenantCode === "KR" && isRa ? section : null} />
        )}
      </div>
    </section>
  )

  return (
    <div className="flex flex-col gap-6">
      <LawDocumentHeader doc={doc} backHref={backHref} />

      {!detail.fetched && !ntsHeld && (
        <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
          {t("lawDoc.detailUnavailable")}
        </p>
      )}

      {/* ── Body ──
       * Both at full width. Legislation: the document first, its cards (Sections, Key provisions …)
       * in a grid below it. Case law: cards above in a grid, the judgment below. */}
      {hasDocument ? (
        isRa ? (
          <div className="flex flex-col gap-6">
            {documentPanel}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{cards}</div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{cards}</div>
            {documentPanel}
          </div>
        )
      ) : (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {ntsHeld ? (
            <div className="flex flex-col items-start gap-3 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
              <p>{t("lawDoc.ntsHeldText")}</p>
              {item.source_url && (
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-muted"
                >
                  {t("lawDoc.openAtNts")}
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              )}
            </div>
          ) : (
            !isUk && (
              <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
                {t("lawDoc.documentTextUnavailable")}
              </p>
            )
          )}
          {cards}
        </div>
      )}

      <p className="border-t border-border pt-4 text-xs text-muted-foreground">
        {doc.notice}
      </p>
    </div>
  )
}

function Card({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
      <h2 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
        {label}
      </h2>
      {children}
    </section>
  )
}

function Prose({ label, text }: { label: string; text: string | null }) {
  if (!text) return null
  return (
    <Card label={label}>
      <p className="text-sm leading-relaxed whitespace-pre-line text-foreground/90">
        {text}
      </p>
    </Card>
  )
}

function ListBlock({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <Card label={label}>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-foreground/90">
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </Card>
  )
}
