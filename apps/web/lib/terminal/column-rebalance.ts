import { columnsOf, HIDDEN_PANELS, leastFullColumn } from "@/components/terminal/terminal-canvas"
import type { PanelId, PanelLayout, WorkspaceLayout } from "@/lib/terminal/types"

/** Columns mode: where each pane lands after the column count changes. */
export type ColumnPlacement = Pick<PanelLayout, "columnIndex" | "order" | "height">

/** Spreads a screen's Columns-mode panes over `toCount` columns (#1196). Without this, going up
 * (3 → 4) left the new column empty: every pane still had an in-range columnIndex, so columnsOf
 * had nothing left over to drop into it.
 *
 * Panes keep their reading order (column by column, top to bottom, as columnsOf lays them out at
 * `fromCount`) and are dealt out evenly, the leftmost columns taking one extra each when it doesn't
 * divide: 5 panes over 4 columns is 2 / 1 / 1 / 1. A pinned pane keeps its column when that column
 * still exists; the rest fill in around it. A column whose panes changed gets even heights; an
 * untouched column keeps the heights the user dragged. */
export function rebalanceColumnPanels(panels: PanelLayout[], fromCount: number, toCount: number): Map<PanelId, ColumnPlacement> {
  const placements = new Map<PanelId, ColumnPlacement>()
  if (toCount < 1) return placements

  const before = columnsOf(panels, Math.max(1, fromCount))
  const ordered = before.flat()
  const readingIndex = new Map(ordered.map((panel, index) => [panel.id, index]))
  const columnBefore = new Map<PanelId, number>()
  before.forEach((column, index) => column.forEach((panel) => columnBefore.set(panel.id, index)))

  const total = ordered.length
  const target = Array.from({ length: toCount }, (_, i) => Math.floor(total / toCount) + (i < total % toCount ? 1 : 0))
  const columns: PanelLayout[][] = Array.from({ length: toCount }, () => [])

  const pinnedInRange = (panel: PanelLayout) => !!panel.pinned && columnBefore.get(panel.id)! < toCount
  for (const panel of ordered) {
    if (pinnedInRange(panel)) columns[columnBefore.get(panel.id)!]!.push(panel)
  }

  const rest = ordered.filter((panel) => !pinnedInRange(panel))
  let next = 0
  for (let col = 0; col < toCount && next < rest.length; col++) {
    while (columns[col]!.length < target[col]! && next < rest.length) columns[col]!.push(rest[next++]!)
  }
  // Only reachable when pinned panes overfill their own column, leaving another one short.
  while (next < rest.length) columns[leastFullColumn(columns)]!.push(rest[next++]!)

  for (const column of columns) column.sort((a, b) => readingIndex.get(a.id)! - readingIndex.get(b.id)!)

  // Reuse the screen's existing order values, handed out in the new reading order, so no order
  // collides with a pane on another screen. Only fall back to fresh numbers if two panes shared one.
  const existingOrders = ordered.map((panel) => panel.order).sort((a, b) => a - b)
  const distinct = new Set(existingOrders).size === existingOrders.length
  const freshStart = Math.max(0, ...existingOrders) + 1
  let rank = 0

  columns.forEach((column, columnIndex) => {
    const sameMembers =
      column.length === before[columnIndex]?.length && column.every((panel, i) => panel.id === before[columnIndex]![i]!.id)
    for (const panel of column) {
      placements.set(panel.id, {
        columnIndex,
        order: distinct ? existingOrders[rank]! : freshStart + rank,
        height: sameMembers ? panel.height : 1 / column.length,
      })
      rank++
    }
  })
  return placements
}

/** Sets `screen`'s Columns-mode column count and rebalances its panes to match, writing each pane's
 * new columnIndex / order / height back into the layout so a saved layout keeps the spread. Screen
 * 0 keeps its count at the top of WorkspaceLayout, screens 1+ in screenLayouts[screen]. Shared by
 * the Terminal header switcher, the secondary canvas window and the layout builder. */
export function setColumnCountInLayout(layout: WorkspaceLayout, screen: number, count: number): WorkspaceLayout {
  const fromCount = (screen === 0 ? layout.columnCount : layout.screenLayouts?.[screen]?.columnCount) ?? 3
  const withCount: WorkspaceLayout =
    screen === 0
      ? { ...layout, columnCount: count }
      : { ...layout, screenLayouts: { ...layout.screenLayouts, [screen]: { ...layout.screenLayouts?.[screen], columnCount: count } } }
  // Picking the count that's already set isn't a change: leave a hand-arranged board alone.
  if (count === fromCount) return withCount

  const onScreen = layout.panels.filter((panel) => panel.visible && (panel.screen ?? 0) === screen && !HIDDEN_PANELS.has(panel.id))
  const placements = rebalanceColumnPanels(onScreen, fromCount, count)
  if (placements.size === 0) return withCount
  return {
    ...withCount,
    panels: layout.panels.map((panel) => {
      const placement = placements.get(panel.id)
      return placement ? { ...panel, ...placement } : panel
    }),
  }
}

/** Panes the Columns "Add a panel" slot can offer: catalog panes that are available and not open
 * on any screen. Kept in `available`'s order. Empty means every pane is already open, and the
 * slot doesn't show at all. */
export function panesNotOpen(available: readonly { id: PanelId }[], panels: readonly PanelLayout[]): PanelId[] {
  const open = new Set(panels.filter((panel) => panel.visible).map((panel) => panel.id))
  return available.map((panel) => panel.id).filter((id) => !open.has(id) && !HIDDEN_PANELS.has(id))
}
