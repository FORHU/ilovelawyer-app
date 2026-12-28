"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { LawDocument } from "@/lib/law/queries"
import { getLibraryConfig } from "@/lib/law/library-config"
import { useAuthStore } from "@/lib/store/auth.store"
import { useScrolledPast } from "@/hooks/use-scrolled-past"

// The global header is fixed `h-16` (components/global-header.tsx); the compact bar is `h-12`
// pinned at `top-16` just under it. Keep these in step with those classes.
const APP_HEADER_PX = 64
const COMPACT_BAR_PX = 48

const SOURCE_LINK_CLASS =
  "inline-flex w-fit items-center gap-1 text-xs text-blue-900 hover:underline dark:text-blue-400"

/** A Library document's header: the full header in normal flow, as it always was, plus a one-line
 * compact bar (Back · reference · title · View source) that fades in under the app header once
 * the full header has scrolled behind it.
 *
 * The bar is a `fixed` overlay rather than the full header turning sticky and shrinking: a
 * shrinking in-flow header changes the page's height, which on a short page can snap the scroll
 * back to the top and make it flicker between the two states, and on a long one jumps the
 * content under it. An overlay never changes layout. */
export function LawDocumentHeader({ doc, backHref }: { doc: LawDocument; backHref: string }) {
  const { t } = useTranslation("library")
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode)
  const cfg = getLibraryConfig(tenantCode)
  const { item, detail } = doc
  const title = item.title || t("lawSearch.untitled")

  const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null)
  const compact = useScrolledPast(headerEl, APP_HEADER_PX + COMPACT_BAR_PX)

  return (
    <>
      {/* ── Header (full width) ──────────────────────────────────────────── */}
      <header ref={setHeaderEl} className="flex flex-col gap-3 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          {item.reference && (
            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
              {item.reference}
            </span>
          )}
          {item.case_type && (
            <span className="rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {item.case_type}
            </span>
          )}
          {item.division && (
            <span className="rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {item.division}
            </span>
          )}
          {item.year != null && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {item.year}
            </span>
          )}
        </div>

        <h1 className="max-w-4xl font-['Libre_Caslon_Text',serif] text-2xl leading-snug text-foreground md:text-3xl">
          {title}
        </h1>

        {item.ponente && (
          <p className="text-xs text-muted-foreground">
            {t(cfg.leadActorLabelKey)}: {item.ponente}
          </p>
        )}
        {[
          { key: "lawDoc.dateEnacted", value: detail.date_enacted },
          { key: "lawDoc.datePromulgated", value: detail.date_promulgated },
          { key: "lawDoc.dateEffective", value: detail.date_effective },
        ].map(
          ({ key, value }) =>
            value && (
              <p key={key} className="text-xs text-muted-foreground">
                {t(key)}: {value}
              </p>
            ),
        )}

        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {item.source_url && (
          <a href={item.source_url} target="_blank" rel="noreferrer" className={SOURCE_LINK_CLASS}>
            {t("lawDoc.viewSource")}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        )}
      </header>

      {/* ── Compact bar, shown once the header above has scrolled away ────── */}
      <div
        data-law-doc-compact
        aria-hidden={compact ? undefined : true}
        inert={!compact}
        // `translate`, not `transform`: Tailwind v4's translate-y-* set the standalone property.
        className={`fixed inset-x-0 top-16 z-(--z-sticky-header) h-12 border-b border-border bg-background transition-[opacity,translate] duration-200 motion-reduce:transition-none print:hidden ${
          compact ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"
        }`}
      >
        {/* Below sm the bar's links are icon-only, so min-h-11/min-w-11 keep a 44px tap target. */}
        <div className="mx-auto flex h-full w-full max-w-[1280px] items-center gap-3 px-6 md:px-10">
          <Link
            href={backHref}
            className="inline-flex min-h-11 min-w-11 w-fit shrink-0 items-center justify-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{t("lawDoc.back")}</span>
          </Link>
          {item.reference && (
            <span className="hidden shrink-0 rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground sm:inline-flex">
              {item.reference}
            </span>
          )}
          <p
            title={title}
            className="min-w-0 flex-1 truncate font-['Libre_Caslon_Text',serif] text-base text-foreground md:text-lg"
          >
            {title}
          </p>
          {item.source_url && (
            <a href={item.source_url} target="_blank" rel="noreferrer" className={`${SOURCE_LINK_CLASS} min-h-11 min-w-11 shrink-0 justify-center`}>
              <span className="sr-only sm:not-sr-only">{t("lawDoc.viewSource")}</span>
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </>
  )
}
