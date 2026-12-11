# Monotonic Upload Progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The "Uploading N items" panel's bar, percentage, "x MB / y GB" text and "time left" never go backwards when a multipart part is retried, in both the lawyer app and the client app.

**Architecture:** Fix it in two places in each app. (1) In the upload loop, each part keeps the highest byte count it has reached (its high-water mark) and a failed attempt no longer resets it to 0, so `onFileProgress` only ever rises. (2) In the uploads store, `progress()` keeps the highest `loaded` it has seen, so the panel can't go backwards whatever a caller reports. The panel and ETA read `loaded`, so they need no change in their logic. The lawyer app's ETA (`secondsLeft`) is already the average speed since the start; once `loaded` can't fall, it no longer jumps.

**Tech Stack:** Next.js / React 19, zustand, vitest (jsdom for component tests). pnpm in `ilovelawyer-app`; `ilovelawyer-client` has both lockfiles, so use pnpm.

**Spec:** GitHub issue FORHU/ilovelawyer-app#1145, "FE - Make the progress bar Monotonically increasing progress".

## Global Constraints

- Per file, `loaded` never decreases while the file is `"uploading"`. A retried part leaves the bar where it is until the retry passes the old high-water mark.
- Completed (`"done"`) files show 100%. Failed and cancelled files behave as they do today: `settle`/`finish` keep the current `loaded`.
- Batch Retry (`batch.retry`) starts a **new** batch whose rows start at `loaded: 0`. Don't carry high-water marks across batches.
- Don't change `putPartToS3`/`xhrPut`/`putFileToS3`: a retried XHR still reports from 0, and the loop absorbs that.
- No new speed smoothing for the ETA. The current average since the start is the smoothing; a moving average over a few seconds would make it jumpier.
- Don't commit, push or create branches; the user does. Make a branch in each repo before starting: `ilovelawyer-app` is on `fix/hide-case-sharing-UK-and-PH` and `ilovelawyer-client` is on `main`.

## Review Focus

1. **A part that fails after sending most of its bytes, then succeeds on retry:** the file's progress holds, then rises to 1. Pinned by Task 1 / Task 3 loop tests.
2. **A lower `progress()` call after a higher one:** `loaded` and `batchTotals().loaded` stay at the higher value. Pinned by Task 1 / Task 3 store tests.
3. **A file that fails or is cancelled after partial progress:** status changes, and `loaded` stays at its high-water mark (unchanged behaviour). Pinned by the store tests.
4. **Batch Retry after a failure:** the new batch starts at 0 and doesn't inherit the old one's bytes. Pinned by the store test "a new batch for the same File starts at 0".
5. **"Time left" after a part retry:** the ETA text doesn't jump up when a lower fraction arrives at the same moment. Pinned by the Task 2 panel test.

---

### Task 1: Lawyer app — monotonic progress in the store and the upload loop

**Files:**
- Modify: `apps/web/lib/store/uploads.store.ts` (`progress`, ~line 63–72)
- Modify: `apps/web/lib/cases/mutations.ts` (`sendToStorage`, ~lines 365–390)
- Create: `apps/web/lib/store/__tests__/uploads.store.test.ts`
- Modify: `apps/web/lib/uploads/__tests__/upload-loop.test.ts` (add one test under `describe("uploadFilesInChunks")`)

**Interfaces:**
- Consumes: none.
- Produces: no signature changes. Behavioural contract: `useUploadsStore.getState().progress(batchId, file, fraction)` never lowers `row.loaded`, and `uploadFilesInChunks`'s `onFileProgress(file, fraction)` is non-decreasing per file.

- [ ] **Step 1: Write the failing store tests** in `apps/web/lib/store/__tests__/uploads.store.test.ts`

```ts
import { beforeEach, describe, expect, it } from "vitest"
import { batchTotals, useUploadsStore } from "@/lib/store/uploads.store"

function sizedFile(name: string, size: number): File {
  const file = new File(["x"], name)
  Object.defineProperty(file, "size", { value: size })
  return file
}
const store = () => useUploadsStore.getState()
const row = (batchId: string, file: File) => store().batches.find((b) => b.id === batchId)!.rows.get(file)!
const batch = (batchId: string) => store().batches.find((b) => b.id === batchId)!

beforeEach(() => useUploadsStore.setState({ batches: [] }))

describe("uploads store progress", () => {
  it("never lowers a file's loaded bytes", () => {
    const file = sizedFile("hearing.mp4", 1000)
    store().start({ id: "b1", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
    store().progress("b1", file, 0.5)
    store().progress("b1", file, 0.3)
    expect(row("b1", file).loaded).toBe(500)
    expect(batchTotals(batch("b1")).loaded).toBe(500)
    store().progress("b1", file, 0.8)
    expect(row("b1", file).loaded).toBe(800)
  })

  it("ends a done file at its full size, and keeps a failed or cancelled file's bytes", () => {
    const done = sizedFile("a.pdf", 1000)
    const failed = sizedFile("b.pdf", 1000)
    const cancelled = sizedFile("c.pdf", 1000)
    store().start({ id: "b1", label: "3 files", isFolder: false, files: [done, failed, cancelled], cancel: () => {} })
    for (const f of [done, failed, cancelled]) store().progress("b1", f, 0.4)
    store().settle("b1", done, "done")
    store().settle("b1", failed, "failed", "Network error")
    store().finish("b1")
    expect(row("b1", done)).toMatchObject({ status: "done", loaded: 1000 })
    expect(row("b1", failed)).toMatchObject({ status: "failed", loaded: 400 })
    expect(row("b1", cancelled)).toMatchObject({ status: "cancelled", loaded: 400 })
  })

  it("a new batch for the same File starts at 0", () => {
    const file = sizedFile("hearing.mp4", 1000)
    store().start({ id: "b1", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
    store().progress("b1", file, 0.6)
    store().start({ id: "b2", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
    expect(row("b2", file).loaded).toBe(0)
    store().progress("b2", file, 0.1)
    expect(row("b2", file).loaded).toBe(100)
  })
})
```

- [ ] **Step 2: Run it and check it fails**

Run: `cd apps/web && pnpm vitest run lib/store/__tests__/uploads.store.test.ts`
Expected: "never lowers a file's loaded bytes" FAILS (`expected 300 to be 500`); the other two pass (they pin existing behaviour).

- [ ] **Step 3: Clamp `loaded` in `progress()`** in `apps/web/lib/store/uploads.store.ts`: `loaded: Math.max(row.loaded, Math.round(row.size * fraction))`. Add a one-line comment saying why: a retried part restarts at 0, and the panel must never go backwards.

- [ ] **Step 4: Run the store tests and check they pass**

Run: `cd apps/web && pnpm vitest run lib/store/__tests__/uploads.store.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Write the failing loop test** in `apps/web/lib/uploads/__tests__/upload-loop.test.ts`, inside `describe("uploadFilesInChunks")`

```ts
it("never reports less progress when a part is retried", async () => {
  const file = sizedFile("hearing.mp4", 200 * MB)
  let failedOnce = false
  putPartToS3.mockImplementation(async (url: string, _blob: Blob, onProgress?: (f: number) => void) => {
    if (url === "p1" && !failedOnce) {
      failedOnce = true
      onProgress?.(0.9)
      throw new Error("Network error uploading to storage")
    }
    onProgress?.(0.2)
    onProgress?.(1)
    return `"etag-${url}"`
  })
  apiFetch.mockImplementation(async (url: string) => {
    if (url.endsWith("/presign")) {
      return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }, { partNumber: 2, url: "p2" }] } }] }
    }
    if (url.endsWith("/confirm")) return [{ id: "d1" }]
    return undefined
  })
  const seen: number[] = []
  const result = await uploadFilesInChunks({ files: [file], caseId: "c1", onFileProgress: (_f, fraction) => seen.push(fraction) })
  expect(result.confirmed).toHaveLength(1)
  expect(seen.length).toBeGreaterThan(2)
  seen.forEach((fraction, i) => expect(fraction).toBeGreaterThanOrEqual(seen[i - 1] ?? 0))
  expect(seen.at(-1)).toBe(1)
})
```

- [ ] **Step 6: Run it and check it fails**

Run: `cd apps/web && pnpm vitest run lib/uploads/__tests__/upload-loop.test.ts -t "never reports less progress"`
Expected: FAIL. Once p2 is done (0.95), p1's retry reports 0.2 of its part, and the fraction drops to 0.6.

- [ ] **Step 7: Keep each part's high-water mark** in `sendToStorage` in `apps/web/lib/cases/mutations.ts`: in the progress callback, `sent[i] = Math.max(sent[i], fraction * blob.size)`; in the `catch`, delete `sent[i] = 0`. Update the comment above the function: a retried part holds its bytes until the retry passes them, so progress never goes backwards.

- [ ] **Step 8: Run the app's upload and store tests**

Run: `cd apps/web && pnpm vitest run lib/uploads lib/store lib/cases components/uploads`
Expected: all pass, including the existing "retries a failed part and releases the space of a file that still fails".

---

### Task 2: Lawyer app — the panel's bytes, % and "time left" hold steady after a lower progress value

**Files:**
- Modify: `apps/web/components/uploads/__tests__/upload-progress-panel.test.ts` (new `describe` block)
- Modify (only if the test shows a need): `apps/web/components/uploads/upload-progress-panel.tsx`

**Interfaces:**
- Consumes: Task 1's store clamp (`progress()` never lowers `loaded`).
- Produces: none.

- [ ] **Step 1: Write the panel test** in a new `describe("UploadProgressPanel while uploading")` in the existing file, reusing its `container`/`root` setup and `IS_REACT_ACT_ENVIRONMENT` line. Use `vi.useFakeTimers()` + `vi.setSystemTime(0)` in `beforeEach` and `vi.useRealTimers()` in `afterEach`. Assertions:

```ts
it("keeps the bar, bytes and time left when a lower progress arrives (a part retry)", () => {
  const file = new File(["x"], "hearing.mp4")
  Object.defineProperty(file, "size", { value: 100 * 1024 * 1024 })
  useUploadsStore.getState().start({ id: "b1", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
  vi.setSystemTime(10_000)
  act(() => useUploadsStore.getState().progress("b1", file, 0.5))
  render()
  const bar = () => container.querySelector('[role="progressbar"]')!.getAttribute("aria-valuenow")
  const before = container.textContent
  expect(bar()).toBe("50")
  expect(before).toContain("10 sec left")

  act(() => useUploadsStore.getState().progress("b1", file, 0.3))
  expect(bar()).toBe("50")
  expect(container.textContent).toBe(before)
})
```

(At 10 s with half sent, `secondsLeft` = (size − loaded) / loaded × elapsed = 10 s. Start this `describe` from `useUploadsStore.setState({ batches: [] })`, not from the tour block's finished batch.)

- [ ] **Step 2: Run it**

Run: `cd apps/web && pnpm vitest run components/uploads/__tests__/upload-progress-panel.test.ts`
Expected: PASS with Task 1 in place. To check the test really guards the fix, undo Task 1 Step 3 for a moment: it must FAIL (`aria-valuenow` "30", a lower byte count and "23 sec left"). Then put the fix back.

- [ ] **Step 3: No change to `upload-progress-panel.tsx`** unless Step 2 fails with Task 1 in place. If it does, the cause is in the panel's own maths, not in `loaded`. Fix only that, and note it in the PR.

- [ ] **Step 4: Typecheck and lint the app**

Run: `cd apps/web && pnpm tsc --noEmit && pnpm lint`
Expected: no new errors in the touched files.

---

### Task 3: Client app — the same fix in `ilovelawyer-client`

**Files:**
- Modify: `src/lib/uploads/uploads-store.ts` (`progress`, ~line 63–72)
- Modify: `src/lib/uploads/upload-loop.ts` (`send`, ~lines 38–60)
- Create: `src/lib/uploads/__tests__/uploads-store.test.ts`
- Modify: `src/lib/uploads/__tests__/upload-loop.test.ts` (add one test under `describe("uploadFilesInChunks")`)

This repo writes semicolons; match it. Its panel (`src/components/uploads/upload-panel.tsx`) shows no "time left", so there is no ETA work here.

**Interfaces:**
- Consumes: none (separate repo; same contract as Task 1).
- Produces: `useUploadsStore.getState().progress()` never lowers `loaded`; `uploadFilesInChunks({ caseId, files, onFileProgress })` reports non-decreasing fractions per file.

- [ ] **Step 1: Write the failing store tests**: the three tests from Task 1 Step 1, with imports from `@/lib/uploads/uploads-store`. Also add:

```ts
it("drops a file awaiting confirmation from the batch without touching the others' bytes", () => {
  // awaitConfirmation is client-only; the clamp must not interfere with it.
  const a = sizedFile("a.pdf", 1000);
  const b = sizedFile("b.pdf", 1000);
  store().start({ id: "b1", label: "2", isFolder: false, files: [a, b], cancel: () => {} });
  store().progress("b1", a, 0.7);
  store().progress("b1", b, 0.4);
  store().awaitConfirmation("b1", a);
  expect(batchTotals(batch("b1"))).toMatchObject({ count: 1, loaded: 400 });
});
```

- [ ] **Step 2: Run them and check the clamp test fails**

Run: `pnpm vitest run src/lib/uploads/__tests__/uploads-store.test.ts`
Expected: "never lowers a file's loaded bytes" FAILS (`expected 300 to be 500`); the rest pass.

- [ ] **Step 3: Clamp `loaded` in `progress()`** in `src/lib/uploads/uploads-store.ts`, the same line as Task 1 Step 3.

- [ ] **Step 4: Write the failing loop test**: Task 1 Step 5's test, adapted:
  - call `uploadFilesInChunks({ caseId: "c1", files: [file], onFileProgress })`. The client's `UploadResult` has `added`, not `confirmed`, so assert `result.added` has length 1;
  - client URLs are `/api/client/cases/c1/uploads/...`. Copy the `apiFetch.mockImplementation` from the existing "sends a small file in one PUT and a large one in parts" test in this file (it answers `presign`, `multipart/complete` and `confirm` the way `confirmUploads` expects), and swap in the two-part multipart item.

- [ ] **Step 5: Run it and check it fails**

Run: `pnpm vitest run src/lib/uploads/__tests__/upload-loop.test.ts -t "never reports less progress"`
Expected: FAIL. A reported fraction drops after p1's failed attempt.

- [ ] **Step 6: Keep each part's high-water mark** in `send` in `src/lib/uploads/upload-loop.ts`: `sent[i] = Math.max(sent[i], fraction * blob.size);`, and delete `sent[i] = 0;` in the `catch`.

- [ ] **Step 7: Run the client's upload tests, typecheck and lint**

Run: `pnpm vitest run src/lib/uploads src/components/uploads && pnpm tsc --noEmit && pnpm lint`
Expected: all tests pass; no new type or lint errors.

---

### Task 4: Manual check in the browser (both apps)

- [ ] **Step 1:** In the lawyer app's case Documents, upload a file over 100 MB (so it goes up in parts) with DevTools → Network throttled to "Fast 4G". Partway through, block one part's request URL (right-click → Block request URL), let it fail once, then unblock it. Expected: the bar, the % and "x MB / y GB" pause and never drop; "time left" may creep up a little while it holds, but doesn't jump by minutes.
- [ ] **Step 2:** Let the upload finish: the row ends at 100% / "1 uploaded". Cancel a second upload partway: it shows "Cancelled". Force a file to fail (keep its part blocked for all 3 attempts): it shows the failure and Retry. All as before.
- [ ] **Step 3:** Repeat Steps 1–2 in the client app's case Documents.
