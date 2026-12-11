# Sticky Library Document Header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On a Library document page (PH, UK, KR), Back to library, the reference, the title and View source stay visible under the app header while the lawyer scrolls the cards and the judgment/PDF.

**Architecture:** The full header stays where it is today, in normal flow and unchanged. A separate **compact bar** (one row: Back · reference chip · one-line title · View source) is `fixed` just under the app header and fades in once the full header has scrolled behind it. It fades out again when the lawyer scrolls back up. A small hook, `useScrolledPast`, uses an IntersectionObserver on the full `<header>` to decide this. The header markup moves out of `page.tsx` into its own component, which owns both the full header and the compact bar.

**Why not shrink a sticky header in place (the ticket's suggestion 2–3):** shrinking an in-flow sticky header changes the page height. On a short page (no document, few cards), compacting can remove all the scroll room. Scroll then snaps back to 0, the header expands, the page is scrollable again, and the header flickers between the two states. Even on long pages, the content under it jumps by about 100px. A fixed overlay never changes layout, so neither problem can happen. The acceptance criteria are met either way: full at the top, compact after scrolling.

**Tech Stack:** Next.js 16 / React 19 (client components), Tailwind v4, react-i18next, vitest + jsdom for component tests (`// @vitest-environment jsdom`, `createElement` + `createRoot`, as in `apps/web/components/uploads/__tests__/upload-progress-panel.test.ts`). pnpm.

**Spec:** GitHub issue FORHU/ilovelawyer-app#1143, "FE - Make the Library document header sticky".

## Global Constraints

- The page is `apps/web/app/(protected)/homepage/library/laws/[id]/page.tsx`. It is shared by every site's Library documents, so there is no tenant branching for the bar.
- The app header (`components/global-header.tsx`) is `fixed`, `h-16` (64px), `z-(--z-modal)` (50). The window scrolls; `html` is the scroller. Don't add `overflow` to any ancestor of the page.
- Compact bar height: `h-12` (48px), placed at `top-16`. The bar appears once the full header's bottom edge is at or above **112px** (64 + 48) from the viewport top.
- z-index comes from the documented scale in `packages/ui/src/styles/globals.css` (~line 283). Add `--z-sticky-header: 30`; don't use a freehand `z-30`.
- Colours are tokens only (`bg-background`, `border-border`, `text-muted-foreground`, `text-foreground`, the existing `text-blue-900 dark:text-blue-400` link colour), so dark mode needs no extra work.
- Motion: `transition-[opacity,transform] duration-200` plus `motion-reduce:transition-none`.
- No new i18n keys. The bar reuses `lawDoc.back`, `lawDoc.viewSource` and `lawSearch.untitled` (namespace `library`).
- Back to library keeps today's `backHref` (`/homepage/library?<from>`), in both the existing link and the bar.
- `?section=` is **not** an in-page anchor. It is passed to the `/api/law/:id/pdf` proxy, and the page has no `id`/hash targets. So the ticket's "scroll-margin on section anchors" only applies to the document panel (Task 3).
- Don't commit, push or create branches; the user does. The checkout is on `fix/upload-progress`, so the user should branch from `main` before starting.

## Review Focus

1. **Short page (no PDF/full text, two or three cards):** the full header may never leave the viewport, so the bar never shows, and nothing flickers or jumps. This holds by design: the bar is `fixed` and never changes layout. Check by hand in Task 3, Step 4.
2. **A very long title (PH decisions run to 3+ lines; KR titles have few spaces):** in the bar it stays on one line with an ellipsis, the full text is in `title=`, and Back and View source are never pushed off-screen. Pinned by the Task 2 test "truncates the title and keeps the full text in its tooltip", and checked by hand at 375px.
3. **Keyboard and screen-reader users while the bar is hidden:** the hidden bar's links can't be focused or read. It has `inert` and `aria-hidden="true"`. Pinned by the Task 2 test "hidden bar is inert".
4. **While loading, or after an error:** there is no header element, so the hook returns `false` and no bar shows. Pinned by the Task 1 test "returns false and observes nothing for a null element".
5. **Back from the bar after searching:** it goes back to the same results (`?from=` kept). Pinned by the Task 2 test asserting the bar's Back link `href` equals `backHref` with its query.

---

### Task 1: `useScrolledPast` hook

**Files:**
- Create: `apps/web/hooks/use-scrolled-past.ts`
- Create: `apps/web/hooks/__tests__/fake-intersection-observer.ts` (test helper; the vitest include `**/__tests__/**/*.test.ts` won't run it as a test)
- Create: `apps/web/hooks/__tests__/use-scrolled-past.test.ts`

**Interfaces:**
- Consumes: none.
- Produces:
  - `useScrolledPast(el: HTMLElement | null, offsetPx: number): boolean`. It is `true` once `el`'s bottom edge is at or above `offsetPx` from the viewport top, and `false` otherwise, including when `el` is `null`.
  - Test helper exports: `FakeIntersectionObserver`, `installFakeIntersectionObserver(): void` and `latestObserver(): FakeIntersectionObserver`. Task 2 reuses these.

- [ ] **Step 1: Write the fake observer helper** in `apps/web/hooks/__tests__/fake-intersection-observer.ts`

jsdom has no IntersectionObserver. The fake records its options and lets a test fire an entry:

```ts
import { vi } from "vitest"

export class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = []
  observed: Element[] = []
  disconnected = false
  constructor(public callback: IntersectionObserverCallback, public options: IntersectionObserverInit = {}) {
    FakeIntersectionObserver.instances.push(this)
  }
  observe(el: Element) { this.observed.push(el) }
  unobserve() {}
  disconnect() { this.disconnected = true }
  takeRecords() { return [] }
  /** Fire as if the observed element moved: whether it intersects the root, and its rect's bottom. */
  fire(isIntersecting: boolean, bottom: number) {
    this.callback(
      [{ isIntersecting, boundingClientRect: { bottom } as DOMRectReadOnly, target: this.observed[0] } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    )
  }
}

export function installFakeIntersectionObserver() {
  FakeIntersectionObserver.instances = []
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver)
}

export const latestObserver = () => FakeIntersectionObserver.instances.at(-1)!
```

- [ ] **Step 2: Write the failing hook tests** in `apps/web/hooks/__tests__/use-scrolled-past.test.ts`

`// @vitest-environment jsdom`, set `IS_REACT_ACT_ENVIRONMENT`, and render a probe component with `createElement`. The probe calls `useScrolledPast(el, 112)` and writes the result to `data-past`. Tests:

```ts
it("returns false and observes nothing for a null element", ...)
  // probe with el = null → data-past === "false"; FakeIntersectionObserver.instances.length === 0
it("observes the element with the offset as a negative top root margin", ...)
  // latestObserver().observed[0] === el; latestObserver().options.rootMargin === "-112px 0px 0px 0px"
it("is false until the element has scrolled past the offset", ...)
  // initial render → "false"
it("turns true when the element's bottom is at or above the offset", ...)
  // act(() => latestObserver().fire(false, 112)) → "true"; fire(false, 40) → "true"
it("stays false for an element out of view below the viewport", ...)
  // fire(false, 2000) → "false"
it("turns false again when the element comes back into view", ...)
  // fire(false, 40) → "true"; fire(true, 300) → "false"
it("disconnects on unmount", ...)
  // unmount → latestObserver().disconnected === true
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `pnpm --filter web exec vitest run hooks/__tests__/use-scrolled-past.test.ts`
Expected: FAIL, because `@/hooks/use-scrolled-past` can't be resolved.

- [ ] **Step 4: Implement `useScrolledPast(el, offsetPx)`** in `apps/web/hooks/use-scrolled-past.ts`

`"use client"`. Keep `useState(false)`. In `useEffect([el, offsetPx])`: if `!el`, set `false` and return. Otherwise make an `IntersectionObserver` with `{ rootMargin: \`-${offsetPx}px 0px 0px 0px\`, threshold: 0 }`. Its callback sets `!entry.isIntersecting && entry.boundingClientRect.bottom <= offsetPx`. Observe `el`, and disconnect in cleanup. Give the hook a doc comment that says why it takes the element and not a ref: the header only mounts once the query resolves, so a ref object wouldn't re-run the effect. Callers pass a `useState` callback ref.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm --filter web exec vitest run hooks/__tests__/use-scrolled-past.test.ts`
Expected: PASS (7 tests).

---

### Task 2: `LawDocumentHeader`, the full header plus the compact bar

**Files:**
- Create: `apps/web/components/library/law-document-header.tsx`
- Create: `apps/web/components/library/__tests__/law-document-header.test.ts`

**Interfaces:**
- Consumes: `useScrolledPast(el, offsetPx)` from Task 1; the test helpers from `@/hooks/__tests__/fake-intersection-observer`; `LawDocument` from `@/lib/law/queries`; `getLibraryConfig` from `@/lib/law/library-config`; `useAuthStore` (`organization?.tenantCode`).
- Produces: `export function LawDocumentHeader({ doc, backHref }: { doc: LawDocument; backHref: string }): JSX.Element`. It renders the full `<header>` and the compact bar as siblings, in a fragment.

- [ ] **Step 1: Write the failing component tests** in `apps/web/components/library/__tests__/law-document-header.test.ts`

Set up the test like `upload-progress-panel.test.ts`: jsdom, mock `react-i18next` (`t` returns the key, so assertions use keys), and `vi.mock("next/link", () => ({ default: (p: Record<string, unknown>) => createElement("a", p) }))`. Call `installFakeIntersectionObserver()` in `beforeEach`, and run `useAuthStore.setState({ organization: { tenantCode: "PH" } as never })`. Build a `makeDoc(overrides)` fixture for a PH decision: reference `"G.R. No. 123456"`, title a long string, ponente, tags `["Labor", "Due process"]`, `source_url: "https://example.test/src"`, `case_type`, `division`, `year: 2024`, and `detail` with empty arrays and `fetched: true`. Render with `backHref = "/homepage/library?q=illegal+dismissal&page=2"`.

The bar is found by `container.querySelector("[data-law-doc-compact]")`.

```ts
it("renders the full header as today", ...)
  // h1 text === title; reference, case_type, division, "2024", ponente line, both tags present;
  // a link with text "lawDoc.viewSource" and href === source_url, target "_blank"
it("hidden bar is inert", ...)
  // bar.getAttribute("aria-hidden") === "true"; bar.hasAttribute("inert") === true
it("observes the full header with a 112px offset", ...)
  // latestObserver().observed[0] === container.querySelector("header");
  // options.rootMargin === "-112px 0px 0px 0px"
it("shows the bar once the header has scrolled past", ...)
  // act(() => latestObserver().fire(false, 50)) → bar has no aria-hidden and no inert
it("bar links back to the same search results", ...)
  // bar's first <a> href === backHref (query included)
it("bar shows the reference, the title and View source", ...)
  // bar contains "G.R. No. 123456"; bar contains an <a href=source_url target=_blank>
it("truncates the title and keeps the full text in its tooltip", ...)
  // bar title element: classList contains "truncate", getAttribute("title") === full title;
  // it is not an <h1> (container.querySelectorAll("h1").length === 1)
it("hides the bar again at the top of the page", ...)
  // fire(false, 50) then fire(true, 400) → aria-hidden "true" and inert again
it("omits the reference and View source when the document has none", ...)
  // makeDoc({ reference: null, source_url: null }) → no source link and no reference chip anywhere
it("falls back to the untitled label", ...)
  // makeDoc({ title: "" }) → h1 and bar title both "lawSearch.untitled"
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter web exec vitest run components/library/__tests__/law-document-header.test.ts`
Expected: FAIL, because `@/components/library/law-document-header` can't be resolved.

- [ ] **Step 3: Implement `LawDocumentHeader`** in `apps/web/components/library/law-document-header.tsx`

`"use client"`. Constants: `APP_HEADER_PX = 64` and `COMPACT_BAR_PX = 48`. Give them a comment tying them to `top-16`, `h-12` and `global-header.tsx`'s `h-16`.

- **Full header:** move `page.tsx` lines 253–316 (the `<header>…</header>` block) here unchanged, except that it takes `ref={setHeaderEl}`, where `const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null)`. Read `t` (`"library"`), `tenantCode` and `cfg` the same way `DocumentBody` does. Define the title fallback once: `const title = item.title || t("lawSearch.untitled")`.
- **Visibility:** `const compact = useScrolledPast(headerEl, APP_HEADER_PX + COMPACT_BAR_PX)`.
- **Compact bar:** a `<div data-law-doc-compact aria-hidden={compact ? undefined : true} inert={!compact}>` with these classes:
  `fixed inset-x-0 top-16 z-(--z-sticky-header) h-12 border-b border-border bg-background transition-[opacity,transform] duration-200 motion-reduce:transition-none print:hidden`, plus `translate-y-0 opacity-100` when shown and `pointer-events-none -translate-y-2 opacity-0` when hidden.
  Inside it, use the page container's own width so things line up: `mx-auto flex h-full w-full max-w-[1280px] items-center gap-3 px-6 md:px-10`. Children, in order:
  1. A Back `Link` to `backHref`, `shrink-0`, with the same classes as the page's existing Back link. It holds the `ArrowLeft` icon and `<span className="sr-only sm:not-sr-only">{t("lawDoc.back")}</span>`.
  2. The reference chip, if `item.reference`: the full header's chip classes plus `hidden shrink-0 sm:inline-flex`.
  3. The title, `<p title={title}>`: `min-w-0 flex-1 truncate font-['Libre_Caslon_Text',serif] text-base text-foreground md:text-lg`.
  4. View source, if `item.source_url`: the full header's link classes plus `shrink-0`. It holds `<span className="sr-only sm:not-sr-only">` with the label, then the `ExternalLink` icon.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter web exec vitest run components/library/__tests__/law-document-header.test.ts`
Expected: PASS (10 tests).

---

### Task 3: Wire into the page, add the z-index token, fit the viewer below the bar

**Files:**
- Modify: `apps/web/app/(protected)/homepage/library/laws/[id]/page.tsx` (`DocumentBody` signature ~line 104, header block ~lines 252–316, document panel ~line 221, imports ~line 5)
- Modify: `packages/ui/src/styles/globals.css` (z-index scale, ~lines 277–288)

**Interfaces:**
- Consumes: `LawDocumentHeader({ doc, backHref })` from Task 2.
- Produces: `DocumentBody({ doc, section, backHref }: { doc: LawDocument; section: string | null; backHref: string })`.

- [ ] **Step 1: Add the z-index token**

In the `:root` scale in `globals.css`, add `--z-sticky-header: 30;` above `--z-sidebar: 40;`. Add a sentence to the comment block: in-page bars pinned under the global header sit below sidebars, modals and the header drawer.

- [ ] **Step 2: Use the component in the page**

- Pass `backHref` from `LawDocumentPageContent` to `<DocumentBody doc={data} section={section} backHref={backHref} />`.
- Replace the `<header>…</header>` block in `DocumentBody` with `<LawDocumentHeader doc={doc} backHref={backHref} />`.
- Keep the existing Back link at the top of `LawDocumentPageContent` as it is. It is the only way back while loading or after an error.
- Remove imports that are no longer used (`ExternalLink`). Keep `ArrowLeft` and `Loader2`.
- Document panel (`documentPanel` `<section>`): change `lg:h-[calc(100vh-7rem)]` to `lg:h-[calc(100vh-8rem)]` (64px app header + 48px bar + 16px breathing room), and add `scroll-mt-28` so it lands below the bar if it's ever scrolled into view.

- [ ] **Step 3: Run typecheck, lint and the whole unit suite**

Run: `pnpm --filter web typecheck && pnpm --filter web lint && pnpm --filter web test`
Expected: all pass. The two new test files show 7 + 10 passing.

- [ ] **Step 4: Check by hand in the browser** (`pnpm --filter web dev:https:ph`, then `:uk` and `:kr`)

For each site, open a Library search, run a query, go to page 2, and open a document. Then check:

- At the top, the page looks exactly as it does today. No bar.
- Scroll down: once the title has gone under the app header, the bar fades in, with Back, the reference, the one-line title and View source. Cards and the PDF or full text scroll underneath it. Nothing jumps.
- Scroll back to the top: the bar fades out.
- At `lg` width, scroll until the document panel fills the screen: its top edge isn't hidden behind the bar.
- Back in the bar returns to the same query on page 2.
- A PH decision with a 3-line title: one line with an ellipsis, and hovering shows the full title.
- A document with no PDF and no full text (short page): no flicker at any scroll position.
- At 375px wide: the bar shows the Back icon, the title and the View source icon only, all on one line.
- In dark mode the bar's background and border match the page.
- With DevTools > Rendering > "prefers-reduced-motion: reduce", the bar appears and disappears with no transition.
- Tab through the page at the top: focus never lands on the hidden bar.
- Print preview: no bar.

- [ ] **Step 5: Stop for the user to review and commit.** Don't commit.
