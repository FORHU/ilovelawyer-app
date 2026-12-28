// @vitest-environment jsdom
import { createElement, act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LawDocumentHeader } from "@/components/library/law-document-header"
import type { LawDocument } from "@/lib/law/queries"
import { useAuthStore } from "@/lib/store/auth.store"
import { installFakeIntersectionObserver, latestObserver } from "@/hooks/__tests__/fake-intersection-observer"

// t returns the key, so assertions read the keys.
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: Record<string, unknown>) =>
    createElement("a", { href, ...rest }, children as never),
}))

// React logs "not configured to support act" without this.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const TITLE =
  "People of the Philippines v. Juan Dela Cruz y Santos, a very long case title that runs to three lines on the page"
const SOURCE = "https://example.test/src"
const BACK = "/homepage/library?q=illegal+dismissal&page=2"

function makeDoc(
  overrides: Partial<LawDocument["item"]> = {},
  detailOverrides: Partial<LawDocument["detail"]> = {},
): LawDocument {
  return {
    item: {
      id: "1",
      stored_id: "s1",
      dataset: "jurisprudence",
      title: TITLE,
      reference: "G.R. No. 123456",
      year: 2024,
      tags: ["Labor", "Due process"],
      case_type: "Decision",
      division: "En Banc",
      ponente: "Leonen, J.",
      decision_date: null,
      facts: null,
      disposition: null,
      summary: null,
      legal_rules_cited: [],
      pdf_url: null,
      source_url: SOURCE,
      juris_url: "https://example.test/juris",
      full_text: null,
      ...overrides,
    },
    detail: {
      fetched: true,
      keywords: [],
      sections: null,
      key_provisions: [],
      date_enacted: null,
      legislative_agenda_purpose: null,
      affected_laws_amendments: null,
      principal_authors: null,
      co_authors: null,
      procedural_history: null,
      court_reasoning: null,
      legal_issues: [],
      parties: null,
      judges: null,
      sanctions_and_penalties: null,
      related_cases_cited: [],
      cited_gr_numbers: [],
      cited_ra_numbers: [],
      ...detailOverrides,
    },
    source: "juris.ph",
    notice: "",
  }
}

describe("LawDocumentHeader", () => {
  let container: HTMLDivElement
  let root: Root

  const render = (doc = makeDoc()) =>
    act(() => root.render(createElement(LawDocumentHeader, { doc, backHref: BACK })))
  const bar = () => container.querySelector<HTMLElement>("[data-law-doc-compact]")!
  const header = () => container.querySelector("header")!
  const fire = (isIntersecting: boolean, bottom: number) => act(() => latestObserver().fire(isIntersecting, bottom))

  beforeEach(() => {
    installFakeIntersectionObserver()
    useAuthStore.setState({ organization: { tenantCode: "PH" } as never })
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
    useAuthStore.setState({ organization: null as never })
  })

  describe("dates", () => {
    const text = () => header().textContent ?? ""

    it("labels a KR statute's 공포일 and 시행일 separately, with no 제정일", () => {
      render(makeDoc({}, { date_promulgated: "2026.06.23", date_effective: "2026.07.01" }))
      expect(text()).toContain("lawDoc.datePromulgated: 2026.06.23")
      expect(text()).toContain("lawDoc.dateEffective: 2026.07.01")
      expect(text()).not.toContain("lawDoc.dateEnacted")
    })

    it("keeps the single enacted line for a document that only has date_enacted", () => {
      render(makeDoc({}, { date_enacted: "1984.03.31" }))
      expect(text()).toContain("lawDoc.dateEnacted: 1984.03.31")
      expect(text()).not.toContain("lawDoc.datePromulgated")
      expect(text()).not.toContain("lawDoc.dateEffective")
    })

    it("shows only the date it has", () => {
      render(makeDoc({}, { date_effective: "2026.07.01", date_promulgated: null }))
      expect(text()).toContain("lawDoc.dateEffective: 2026.07.01")
      expect(text()).not.toContain("lawDoc.datePromulgated")
    })

    it("orders enacted, promulgated, effective when all three are sent", () => {
      render(makeDoc({}, { date_enacted: "1984.03.31", date_promulgated: "2026.06.23", date_effective: "2026.07.01" }))
      const at = (key: string) => text().indexOf(key)
      expect(at("lawDoc.dateEnacted")).toBeGreaterThan(-1)
      expect(at("lawDoc.dateEnacted")).toBeLessThan(at("lawDoc.datePromulgated"))
      expect(at("lawDoc.datePromulgated")).toBeLessThan(at("lawDoc.dateEffective"))
    })

    it("renders no new lines, and does not crash, when an older API omits the fields", () => {
      render()
      expect(text()).not.toContain("lawDoc.datePromulgated")
      expect(text()).not.toContain("lawDoc.dateEffective")
    })
  })

  it("renders the full header as today", () => {
    render()
    const h = header()
    expect(h.querySelector("h1")!.textContent).toBe(TITLE)
    for (const text of ["G.R. No. 123456", "Decision", "En Banc", "2024", "Leonen, J.", "Labor", "Due process"]) {
      expect(h.textContent).toContain(text)
    }
    const source = h.querySelector<HTMLAnchorElement>(`a[href="${SOURCE}"]`)!
    expect(source.textContent).toContain("lawDoc.viewSource")
    expect(source.getAttribute("target")).toBe("_blank")
  })

  it("hidden bar is inert", () => {
    render()
    expect(bar().getAttribute("aria-hidden")).toBe("true")
    expect(bar().hasAttribute("inert")).toBe(true)
  })

  it("observes the full header with a 112px offset", () => {
    render()
    expect(latestObserver().observed[0]).toBe(header())
    expect(latestObserver().options.rootMargin).toBe("-112px 0px 0px 0px")
  })

  it("shows the bar once the header has scrolled past", () => {
    render()
    fire(false, 50)
    expect(bar().hasAttribute("aria-hidden")).toBe(false)
    expect(bar().hasAttribute("inert")).toBe(false)
  })

  it("bar links back to the same search results", () => {
    render()
    fire(false, 50)
    expect(bar().querySelector("a")!.getAttribute("href")).toBe(BACK)
  })

  it("bar shows the reference, the title and View source", () => {
    render()
    fire(false, 50)
    expect(bar().textContent).toContain("G.R. No. 123456")
    expect(bar().textContent).toContain(TITLE)
    expect(bar().querySelector(`a[href="${SOURCE}"]`)!.getAttribute("target")).toBe("_blank")
  })

  it("truncates the title and keeps the full text in its tooltip", () => {
    render()
    const title = bar().querySelector<HTMLElement>(`[title]`)!
    expect(title.classList.contains("truncate")).toBe(true)
    expect(title.getAttribute("title")).toBe(TITLE)
    expect(title.tagName).not.toBe("H1")
    expect(container.querySelectorAll("h1")).toHaveLength(1)
  })

  it("hides the bar again at the top of the page", () => {
    render()
    fire(false, 50)
    fire(true, 400)
    expect(bar().getAttribute("aria-hidden")).toBe("true")
    expect(bar().hasAttribute("inert")).toBe(true)
  })

  it("bar's Back and View source have a 44px tap target", () => {
    render()
    // Found by position: jsdom's selector engine doesn't match BACK's query string in a[href="…"].
    const links = [...bar().querySelectorAll<HTMLAnchorElement>("a")]
    expect(links.map((a) => a.getAttribute("href"))).toEqual([BACK, SOURCE])
    for (const link of links) {
      expect(link.classList.contains("min-h-11")).toBe(true)
      expect(link.classList.contains("min-w-11")).toBe(true)
    }
  })

  // Tailwind v4's translate-y-* set the standalone `translate` property, not `transform`, so the
  // transition list must name `translate` or the slide snaps instead of animating.
  it("bar's transition animates translate, not transform", () => {
    render()
    expect(bar().classList.contains("transition-[opacity,translate]")).toBe(true)
    expect(bar().classList.contains("motion-reduce:transition-none")).toBe(true)
  })

  it("omits the reference and View source when the document has none", () => {
    render(makeDoc({ reference: null, source_url: null }))
    expect(container.textContent).not.toContain("G.R. No. 123456")
    expect(container.textContent).not.toContain("lawDoc.viewSource")
    expect(container.querySelector('a[target="_blank"]')).toBeNull()
  })

  it("falls back to the untitled label", () => {
    render(makeDoc({ title: "" }))
    expect(container.querySelector("h1")!.textContent).toBe("lawSearch.untitled")
    expect(bar().querySelector("[title]")!.getAttribute("title")).toBe("lawSearch.untitled")
  })
})
