import { describe, it, expect } from "vitest"
import { columnsOf } from "@/components/terminal/terminal-canvas"
import { panesNotOpen, setColumnCountInLayout } from "../column-rebalance"
import { createPanelPlacementActions } from "../panel-placement"
import type { PanelId, PanelLayout, WorkspaceLayout } from "../types"

const pane = (id: string, columnIndex: number, order: number, extra: Partial<PanelLayout> = {}): PanelLayout => ({
  id: id as PanelId,
  visible: true,
  order,
  width: 1,
  height: 0.5,
  columnIndex,
  ...extra,
})

// The board from #1196 at 3 columns: Case Summary + Evidence & Timeline, Witnesses + Legal
// Issues, Case Reconstruction.
const fivePanes = (): PanelLayout[] => [
  pane("command", 0, 0),
  pane("evidence", 0, 1),
  pane("witnesses", 1, 2),
  pane("legalIssues", 1, 3),
  pane("caseReconstruction", 2, 4, { height: 1 }),
]

const columnsLayout = (panels: PanelLayout[], columnCount: number): WorkspaceLayout => ({
  preset: "PANE_6",
  arrangement: "columns",
  columnCount,
  panels,
})

const idsByColumn = (layout: WorkspaceLayout, count: number, screen = 0) =>
  columnsOf(
    layout.panels.filter((p) => p.visible && (p.screen ?? 0) === screen),
    count,
  ).map((column) => column.map((p) => p.id))

describe("setColumnCountInLayout", () => {
  it("5 panes going from 3 to 4 columns leaves no column empty", () => {
    const next = setColumnCountInLayout(columnsLayout(fivePanes(), 3), 0, 4)
    expect(next.columnCount).toBe(4)
    const columns = idsByColumn(next, 4)
    expect(columns.every((column) => column.length > 0)).toBe(true)
    expect(columns.map((column) => column.length)).toEqual([2, 1, 1, 1])
  })

  it("keeps reading order and writes columnIndex and order back", () => {
    const next = setColumnCountInLayout(columnsLayout(fivePanes(), 3), 0, 4)
    expect(idsByColumn(next, 4)).toEqual([["command", "evidence"], ["witnesses"], ["legalIssues"], ["caseReconstruction"]])
    const legal = next.panels.find((p) => p.id === "legalIssues")!
    expect(legal.columnIndex).toBe(2)
    expect(legal.height).toBe(1)
    // Column 0 didn't change, so its dragged heights stay.
    expect(next.panels.find((p) => p.id === "command")!.height).toBe(0.5)
    // Saved as-is, the spread survives: every pane has an explicit in-range column.
    expect(next.panels.every((p) => p.columnIndex !== undefined && p.columnIndex < 4)).toBe(true)
  })

  it("still works going down, 4 to 3 and 4 to 2", () => {
    const four = setColumnCountInLayout(columnsLayout(fivePanes(), 3), 0, 4)
    expect(idsByColumn(setColumnCountInLayout(four, 0, 3), 3)).toEqual([
      ["command", "evidence"],
      ["witnesses", "legalIssues"],
      ["caseReconstruction"],
    ])
    expect(idsByColumn(setColumnCountInLayout(four, 0, 2), 2)).toEqual([
      ["command", "evidence", "witnesses"],
      ["legalIssues", "caseReconstruction"],
    ])
  })

  it("picking the count that's already set leaves the board alone", () => {
    const panels = [pane("command", 0, 0), pane("evidence", 0, 1), pane("witnesses", 0, 2), pane("law", 1, 3)]
    const layout = columnsLayout(panels, 3)
    expect(setColumnCountInLayout(layout, 0, 3).panels).toEqual(panels)
  })

  it("rebalances only the screen asked for, and writes that screen's own count", () => {
    const panels = [
      ...fivePanes(),
      pane("law", 0, 5, { screen: 1 }),
      pane("decisions", 0, 6, { screen: 1 }),
      pane("strengths", 1, 7, { screen: 1 }),
    ]
    const layout: WorkspaceLayout = { ...columnsLayout(panels, 3), screenLayouts: { 1: { arrangement: "columns", columnCount: 2 } } }
    const next = setColumnCountInLayout(layout, 1, 3)
    expect(next.columnCount).toBe(3)
    expect(next.screenLayouts?.[1]?.columnCount).toBe(3)
    expect(idsByColumn(next, 3, 1)).toEqual([["law"], ["decisions"], ["strengths"]])
    expect(next.panels.filter((p) => (p.screen ?? 0) === 0)).toEqual(fivePanes())
  })

  it("keeps a pinned pane in its column when that column still exists", () => {
    const panels = fivePanes().map((p) => (p.id === "caseReconstruction" ? { ...p, pinned: true } : p))
    const next = setColumnCountInLayout(columnsLayout(panels, 3), 0, 4)
    const columns = idsByColumn(next, 4)
    expect(columns[2]).toContain("caseReconstruction")
    expect(columns.every((column) => column.length > 0)).toBe(true)
  })
})

describe("Add a panel slot", () => {
  const catalog = ["command", "evidence", "law", "dates", "chat", "decisions"].map((id) => ({ id: id as PanelId }))

  it("offers only panes that aren't open on any screen, and never the hidden dates pane", () => {
    const panels = [pane("command", 0, 0), pane("evidence", 1, 1, { screen: 1 }), pane("law", 0, 2, { visible: false })]
    expect(panesNotOpen(catalog, panels)).toEqual(["law", "chat", "decisions"])
  })

  it("offers nothing once every pane is open, so the slot doesn't show", () => {
    const panels = ["command", "evidence", "law", "chat", "decisions"].map((id, i) => pane(id, i % 3, i))
    expect(panesNotOpen(catalog, panels)).toEqual([])
  })

  it("3 panes on 4 columns: the picked pane fills the empty column", () => {
    const layout = columnsLayout([pane("defenseStrategy", 0, 0), pane("law", 1, 1), pane("decisions", 2, 2)], 4)
    expect(idsByColumn(layout, 4)[3]).toEqual([])

    let next: WorkspaceLayout | null = layout
    const actions = createPanelPlacementActions({
      layout,
      setLayout: (update) => {
        next = typeof update === "function" ? update(next) : update
      },
      arrangement: "columns",
      visiblePanels: layout.panels,
      stageRef: { current: null },
      dragPreview: null,
      setDragPreview: () => {},
      setReplaceTarget: () => {},
      resolveTargetScreen: () => 0,
      onHide: () => {},
    })
    actions.addPanelToColumn("witnesses" as PanelId, 3)

    const columns = idsByColumn(next!, 4)
    expect(columns[3]).toEqual(["witnesses"])
    expect(columns.every((column) => column.length > 0)).toBe(true)
    expect(next!.panels.find((p) => p.id === "witnesses")!.columnIndex).toBe(3)
  })
})
