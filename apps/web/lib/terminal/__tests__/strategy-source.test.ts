import { describe, expect, it } from "vitest"
import { resolveStrategySource } from "../strategy-source"
import type { SceneDetail } from "../types"

const docs = [
  { id: "ledger", name: "04_Payment_Ledger_Gap-2.xlsx" },
  { id: "chat", name: "10_Messenger_Chat_Gap-4.png" },
  { id: "memo", name: "15_Hearing_Memo_Claimant.m4a" },
]

const scene = (index: number, sourceRefs: SceneDetail["sourceRefs"]) => ({ index, sourceRefs }) as unknown as SceneDetail

describe("resolveStrategySource", () => {
  it("matches the file name the model wrote, however it wrote it", () => {
    for (const sourceLabel of [
      "04_Payment_Ledger_Gap-2.xlsx",
      "04_payment_ledger_gap-2.XLSX",
      "04_Payment_Ledger_Gap-2",
      "`D1` — 04_Payment_Ledger_Gap-2.xlsx",
      " 04 Payment Ledger Gap 2 ",
    ]) {
      expect(resolveStrategySource({ sourceLabel }, docs, null)?.docId, sourceLabel).toBe("ledger")
    }
  })

  it("opens the matched document under its real name", () => {
    expect(resolveStrategySource({ sourceLabel: "10_messenger_chat_gap-4" }, docs, null)).toEqual({
      docId: "chat",
      name: "10_Messenger_Chat_Gap-4.png",
      page: null,
      quote: null,
    })
  })

  it("links nothing for a name no case document has, or an ambiguous one", () => {
    expect(resolveStrategySource({ sourceLabel: "Some other file.pdf" }, docs, null)).toBeNull()
    const twins = [
      { id: "a", name: "Report.pdf" },
      { id: "b", name: "Report.docx" },
    ]
    expect(resolveStrategySource({ sourceLabel: "report" }, twins, null)).toBeNull()
  })

  it("opens a scene gap at its scene's verified source, page and quote", () => {
    const scenes = [
      scene(0, [{ docId: "memo", page: null, quote: null, verified: true }]),
      scene(1, [
        { docId: "ledger", page: 2, quote: "unverified", verified: false },
        { docId: "chat", page: 1, quote: "I'll pay Friday", verified: true },
      ]),
    ]
    expect(resolveStrategySource({ sourceLabel: "2026-04-28, 3:12 p.m.", sourceKind: "SCENE", sourceKey: "1" }, docs, scenes)).toEqual({
      docId: "chat",
      name: "10_Messenger_Chat_Gap-4.png",
      page: 1,
      quote: "I'll pay Friday",
    })
  })

  it("links nothing for a scene that is gone or a to-do sent from another pane", () => {
    expect(resolveStrategySource({ sourceLabel: "3:12 p.m.", sourceKind: "SCENE", sourceKey: "9" }, docs, [])).toBeNull()
    expect(resolveStrategySource({ sourceLabel: "Weakness: 04_Payment_Ledger_Gap-2.xlsx", sourceKind: "FINDING" }, docs, null)).toBeNull()
  })
})
