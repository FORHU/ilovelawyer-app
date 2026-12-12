"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { CircleCheck, Loader2, PanelLeft, PanelLeftClose, Plus, Search, X } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import { MobileDrawer } from "@/components/mobile-drawer"
import { PANEL_TITLES } from "@/components/terminal/legal-terminal"
import { panelTitle } from "@/lib/terminal/panel-titles"
import { PANE_CATEGORY_META, PANE_CATEGORY_ORDER, PANEL_CATEGORY, type PaneCategory } from "@/components/terminal/terminal-pane-categories"
import { useConsultationsQuery } from "@/lib/chat/mutations"
import { useCaseSnapshotQuery } from "@/lib/terminal/mutations"
import { useTraceTurnsQuery } from "@/lib/terminal/trace-queries"
import type { PanelCatalogEntry, PanelId } from "@/lib/terminal/types"

// What the library search matches a pane against: its shown title, the catalog label, and its id
// as words ("mindMap" -> "mind map") — panes are often known by a name that isn't their title (the
// mind map is titled "Visual Strategy Map"), and searching "mind map" found nothing. Spaces are
// also ignored, so "mindmap" works too. The translated title is searched as well as the English one.
function searchText(panel: PanelCatalogEntry, localizedTitle: string): string {
  const idWords = panel.id.replace(/([a-z])([A-Z])/g, "$1 $2")
  return [localizedTitle, PANEL_TITLES[panel.id], panel.label, idWords].filter(Boolean).join(" ").toLowerCase()
}

function matchesQuery(panel: PanelCatalogEntry, query: string, localizedTitle: string): boolean {
  const text = searchText(panel, localizedTitle)
  return text.includes(query) || text.replace(/\s+/g, "").includes(query.replace(/\s+/g, ""))
}

interface TerminalSettingsSidebarProps {
  expanded: boolean
  onExpandedChange: (expanded: boolean) => void
  // Lifted out of this component (mirrors ConsultationSidebar) so a trigger button can render
  // inline with the Case Row instead of this component's own floating circle overlaying it —
  // that floating button used to sit directly on top of the "Back to Case" link below `lg`.
  isMobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
  caseId: string
  allPanels: PanelCatalogEntry[]
  visiblePanelIds: PanelId[]
  // Real, non-fabricated per-pane status text ("3 docs", "2 found", "Ready" — see
  // computePanelBadges in legal-terminal.tsx). Absent entries render no badge.
  panelBadges: Partial<Record<PanelId, string>>
  // Panes in their loading state (useLoadingPanes): their badge reads "Updating…" in the
  // --progress gold with a spinner, the same signal as the pane itself.
  loadingPanels?: ReadonlySet<PanelId>
  onAddPanel: (id: PanelId) => void
  onPanelDragStart?: (id: PanelId) => void
  onPanelDragEnd?: () => void
}

export default function TerminalSettingsSidebar({
  expanded,
  onExpandedChange,
  isMobileOpen,
  onMobileOpenChange,
  caseId,
  allPanels,
  visiblePanelIds,
  panelBadges: snapshotBadges,
  loadingPanels,
  onAddPanel,
  onPanelDragStart,
  onPanelDragEnd,
}: TerminalSettingsSidebarProps) {
  const { t } = useTranslation("terminal")
  // Chat and AI Reasoning aren't in the case snapshot, so their badges come from their own
  // queries. Until those load there is no badge at all (never a premature "Empty").
  const consultations = useConsultationsQuery(caseId)
  const traceTurns = useTraceTurnsQuery(caseId)
  const messageCount = consultations.data?.reduce((sum, c) => sum + (c.messageCount ?? 0), 0)
  const snapshot = useCaseSnapshotQuery(caseId).data
  const panelBadges = useMemo((): Partial<Record<PanelId, string>> => {
    const badges = { ...snapshotBadges }
    if (messageCount !== undefined && messageCount > 0) badges.chat = t("badgeMessages", { count: messageCount })
    if (traceTurns.data?.length) badges.trace = t("badgeRuns", { count: traceTurns.data.length })
    // computePanelBadges is shared with the canvas windows and only counts one metric per pane, so
    // a pane with content it doesn't count (all to-dos done, deadlines only, an event chain with no
    // narrative, no parties but a timeline) read "Empty" here. Fill those gaps for the library only.
    if (snapshot) {
      const found = (n: number) => (n > 0 ? t("badgeFound", { count: n }) : undefined)
      badges.procedure ??= found(snapshot.procedure.items.length + snapshot.procedure.deadlines.length)
      badges.command ??= found(snapshot.timeline.length + snapshot.risks.length + snapshot.dates.length)
      badges.evidence ??= found(snapshot.evidence.matrix.length)
      badges.law ??= found(snapshot.law.authorities.length)
      if (snapshot.reconstructionEvents?.events.length) badges.caseReconstruction ??= t("badgeReady")
    }
    return badges
  }, [snapshotBadges, messageCount, traceTurns.data, snapshot, t])
  const settled = (id: PanelId) => (id === "chat" ? !consultations.isPending : id === "trace" ? !traceTurns.isPending : !!snapshot)
  const [query, setQuery] = useState("")
  const [showEmpty, setShowEmpty] = useState(false)
  // Set by a collapsed-rail category icon; collapsing the sidebar clears it so the toggle button
  // always opens the full library.
  const [activeCategory, setActiveCategory] = useState<PaneCategory | null>(null)
  useEffect(() => {
    if (!expanded) setActiveCategory(null)
  }, [expanded])

  const visibleSet = useMemo(() => new Set(visiblePanelIds), [visiblePanelIds])

  // A pane is worth listing when the case has something for it (a real badge — see
  // computePanelBadges), it's already on the grid, or it has no content signal at all (the AI
  // assistant is useful on any case). Everything else is hidden by default so users aren't
  // offered panes their case has nothing for; searching, or the footer toggle, still reaches
  // them since some empty panes are where content gets created (Witnesses, Red Team, ...).
  // The trace pane's content (the AI's per-turn reasoning) is not in the case snapshot, so it has
  // no badge to show — like chat, it is useful on any case and always offered.
  const isPopulated = (id: PanelId) =>
    panelBadges[id] !== undefined || !!loadingPanels?.has(id) || visibleSet.has(id) || id === "chat" || id === "trace"

  const emptyCount = useMemo(
    () => allPanels.filter((panel) => PANEL_CATEGORY[panel.id] && !isPopulated(panel.id)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allPanels, panelBadges, loadingPanels, visibleSet],
  )

  const groupedPanels = useMemo(() => {
    const q = query.trim().toLowerCase()
    // Search overrides the category filter; a filtered category lists its empty panes too.
    const category = q ? null : activeCategory
    const matches = allPanels.filter((panel) => {
      if (q) return matchesQuery(panel, q, panelTitle(t, panel.id).toLowerCase())
      if (category) return PANEL_CATEGORY[panel.id] === category
      return showEmpty || isPopulated(panel.id)
    })
    return PANE_CATEGORY_ORDER.map((category) => ({
      category,
      panels: matches.filter((panel) => PANEL_CATEGORY[panel.id] === category),
    })).filter((group) => group.panels.length > 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPanels, query, showEmpty, activeCategory, panelBadges, loadingPanels, visibleSet, t])

  const filterChip =
    activeCategory && !query.trim() ? (
      <div className="mx-2 mb-3 flex shrink-0 items-center justify-between gap-2 rounded-md bg-muted px-2.5 py-1.5 text-[12px] text-foreground">
        <span className="truncate">{t("paneFilterShowing", { category: t(PANE_CATEGORY_META[activeCategory].labelKey) })}</span>
        <button
          type="button"
          onClick={() => setActiveCategory(null)}
          aria-label={t("paneFilterClear")}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/30"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    ) : null

  // No outside-click collapse: the library only closes via its own collapse button, so working
  // in the grid (dragging panes in, clicking panes) doesn't keep dismissing it.
  useEffect(() => {
    if (!isMobileOpen) return
    const handleResize = () => {
      if (window.innerWidth >= 768) onMobileOpenChange(false)
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [isMobileOpen, onMobileOpenChange])

  const searchBox = (
    <label className="mx-2 mb-3 flex h-9 shrink-0 items-center gap-2 rounded-full border border-border bg-muted px-3 text-muted-foreground focus-within:border-brand-gold/60">
      <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("paneLibrarySearch", { count: allPanels.length })}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
      />
    </label>
  )

  const list = (isMobile: boolean) =>
    groupedPanels.length === 0 ? (
      // A search with no hits says so — it used to fall through to "All panels are already on
      // the grid", which read as wrong on an empty board.
      <p className="mx-2 rounded-md bg-muted px-3 py-4 text-center text-xs text-muted-foreground">
        {query.trim() ? t("panelLibraryNoMatch", { query: query.trim() }) : t("panelLibraryEmpty")}
      </p>
    ) : (
      <div className="flex flex-col gap-4 px-2">
        {groupedPanels.map(({ category, panels }) => {
          const meta = PANE_CATEGORY_META[category]
          const Icon = meta.icon
          return (
            <div key={category} className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-[1.2px] text-muted-foreground">
                <Icon className="h-3 w-3" aria-hidden="true" />
                {t(meta.labelKey)}
              </span>
              <ul className="flex flex-col gap-0.5">
                {panels.map((panel) => {
                  const onScreen = visibleSet.has(panel.id)
                  const badge = panelBadges[panel.id]
                  const loading = loadingPanels?.has(panel.id) ?? false
                  const row = (
                    <button
                      type="button"
                      data-panel-library-id={panel.id}
                      draggable={!onScreen}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/x-panel-id", panel.id)
                        onPanelDragStart?.(panel.id)
                      }}
                      onDragEnd={onPanelDragEnd}
                      onClick={() => {
                        if (onScreen) return
                        onAddPanel(panel.id)
                        if (isMobile) onMobileOpenChange(false)
                      }}
                      className={`flex w-full items-center gap-2 rounded-md border border-transparent px-2.5 py-2 text-left text-[13px] transition-colors ${
                        onScreen
                          ? "cursor-default text-foreground"
                          : "cursor-grab text-foreground hover:border-border hover:bg-muted dark:hover:bg-overlay-hover active:cursor-grabbing"
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{t(`panelTitles.${panel.id}`, { defaultValue: PANEL_TITLES[panel.id] ?? panel.label })}</span>
                      {/* An em-dash placeholder here (badge ?? "—") used to sit right before the
                       * Plus/checkmark icon on every row without a badge — easy to misread as a
                       * second "-" control paired with the "+" (see #301). "Empty" spells out
                       * the same "nothing here yet" meaning in words instead of a symbol that
                       * can be read as a button, and is styled apart from a real badge so it
                       * doesn't read as live status either. */}
                      {loading ? (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10.5px] font-medium text-progress" role="status">
                          <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                          {t("badgeUpdating")}
                        </span>
                      ) : (
                        <span
                          className={`shrink-0 whitespace-nowrap text-[10.5px] ${
                            badge ? "text-muted-foreground" : "text-muted-foreground/60 italic"
                          }`}
                        >
                          {badge ?? (settled(panel.id) ? t("paneEmptyBadge") : null)}
                        </span>
                      )}
                      {onScreen ? (
                        <CircleCheck className="h-3.5 w-3.5 shrink-0 text-brand-gold" aria-label={t("alreadyOnLayout")} />
                      ) : (
                        <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
                      )}
                    </button>
                  )
                  return (
                    <li key={panel.id}>
                      {/* This row can't add-on-click once a panel is already on screen (see
                       * the onClick guard above), so it's easy to read the checkmark as inert
                       * status with no way back — the tooltip is the only place that tells you
                       * removal still exists, just via the pane's own close (X) in the grid. */}
                      {onScreen ? (
                        <Tooltip>
                          <TooltipTrigger asChild>{row}</TooltipTrigger>
                          <TooltipContent side="right">{t("removePaneHint")}</TooltipContent>
                        </Tooltip>
                      ) : (
                        row
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    )

  const footerHint = (
    // Fixed height (not just padding) so it lines up with LayoutBuilderModal's own footer bar,
    // which the sidebar now spans the full height of (see that modal's own doc comment).
    <div className="flex h-[72px] shrink-0 flex-col justify-center overflow-hidden border-t border-border px-4 py-2 text-[11px] leading-4 text-muted-foreground">
      {emptyCount > 0 && (
        <button
          type="button"
          onClick={() => setShowEmpty((prev) => !prev)}
          aria-pressed={showEmpty}
          className="mb-2 text-left font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/30"
        >
          {showEmpty ? t("paneHideEmpty") : t("paneShowEmpty", { count: emptyCount })}
        </button>
      )}
      <p>{t("panelLibraryHint")}</p>
    </div>
  )

  return (
    <>
      <aside
        // pt-3 only (not py-3) — a bottom inset here would otherwise sit the footer hint's
        // bottom edge above wherever this aside's own bottom edge lands, which in
        // LayoutBuilderModal is flush with that modal's own footer bar (see its doc comment on
        // why this aside spans the full body+footer height there).
        className={`absolute inset-y-0 left-0 z-(--z-sidebar) hidden flex-col overflow-hidden border-r border-border bg-sidebar pt-3 shadow-lg transition-[width] duration-200 lg:flex ${
          expanded ? "w-72" : "w-16"
        }`}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => onExpandedChange(!expanded)}
              aria-label={expanded ? t("sidebarCollapse") : t("sidebarOpen")}
              className={`mx-2 mb-2 flex h-9 shrink-0 items-center rounded-md hover:bg-muted dark:hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/30 ${
                expanded ? "justify-between px-2.5" : "justify-center px-0"
              }`}
            >
              {expanded && (
                <span className="text-[11px] font-semibold uppercase tracking-[1.4px] text-foreground">
                  {t("panelLibrary")}
                </span>
              )}
              {expanded ? (
                <PanelLeftClose className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              ) : (
                <PanelLeft className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>{expanded ? t("sidebarCollapse") : t("sidebarOpen")}</TooltipContent>
        </Tooltip>
        {/* Collapsed-rail category icons — a quick visual index into what's grouped below;
         * clicking any of them just opens the library, same as the toggle button above. */}
        {!expanded && (
          <div className="flex flex-col items-center gap-1">
            {PANE_CATEGORY_ORDER.map((category) => {
              const meta = PANE_CATEGORY_META[category]
              const Icon = meta.icon
              return (
                <Tooltip key={category}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory(category)
                        onExpandedChange(true)
                      }}
                      aria-label={t(meta.labelKey)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted dark:hover:bg-overlay-hover hover:text-foreground"
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{t(meta.labelKey)}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        )}
        {/* Kept mounted (not conditionally rendered) and cross-faded instead — mounting it
         * only once `expanded` is already true made the text pop in at full width instantly
         * while the aside was still mid-animation on its own 200ms width transition, so it
         * visibly reflowed/rewrapped every frame as the width grew. The opacity transition's
         * delay is tuned to trail the width transition on expand (so text only appears once
         * there's room for it) and lead it on collapse (so text disappears before the width
         * starts shrinking under it).
         * Only the category list scrolls (min-h-0 + overflow-y-auto on its own wrapper) — the
         * search box above and the hint footer below stay fixed, matching the mock exactly. */}
        <div
          aria-hidden={!expanded}
          className={`flex min-h-0 flex-1 flex-col overflow-hidden transition-opacity ${
            expanded ? "duration-150 delay-150 opacity-100" : "pointer-events-none duration-75 opacity-0"
          }`}
        >
          {searchBox}
          {filterChip}
          <div className="min-h-0 flex-1 overflow-y-auto pb-2">{list(false)}</div>
          {footerHint}
        </div>
      </aside>

      <MobileDrawer
        open={isMobileOpen}
        onClose={() => onMobileOpenChange(false)}
        closeLabel={t("sidebarClose")}
        side="left"
        panelClassName="w-[85vw] max-w-80 bg-sidebar py-3"
      >
        <div className="flex shrink-0 items-center justify-between px-3 pb-2">
          <span className="text-[11px] font-semibold uppercase tracking-[1.4px] text-foreground">{t("panelLibrary")}</span>
          <button
            type="button"
            onClick={() => onMobileOpenChange(false)}
            aria-label={t("sidebarClose")}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted dark:hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/30"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {searchBox}
        <div className="min-h-0 flex-1 overflow-y-auto pb-2">{list(true)}</div>
        {footerHint}
      </MobileDrawer>
    </>
  )
}
