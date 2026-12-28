# KR law detail date labels — App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The law detail header shows 공포일 and 시행일 under their own labels, and shows 제정일 only when the API sends a real `date_enacted`.

**Architecture:** The API (ilovelawyer-api#889, plan `docs/superpowers/plans/2026-12-21-kr-law-detail-dates.md` in that repo) adds `detail.date_promulgated` and `detail.date_effective`, and KR stops sending `date_enacted`. The header renders each date line when its field is non-null, so there is no tenant branch: PH/UK keep their 제정일-style line, KR gets the two new lines.

**Tech Stack:** Next.js (read `node_modules/next/dist/docs/` before touching routing or rendering conventions), react-i18next, Vitest + jsdom.

**Spec:** https://github.com/FORHU/ilovelawyer-app/issues/1184

## Global Constraints

- New `lawDoc` keys: `datePromulgated`, `dateEffective` in `apps/web/locales/{ko,en}/library.json`.
- ko strings: `공포일`, `시행일`. en: `Date promulgated`, `Effective date`. No tl keys (the ticket asks for ko and en only).
- Dates are rendered as the API sends them (`"2026.07.01"`); no reformatting.
- Land after the API change is deployed, so KR never receives a wrong `date_enacted`.

## Review Focus

- Old API response without the new fields (`undefined`, not `null`): header renders no new lines and does not crash.
- PH/UK doc with `date_enacted` only: unchanged single line.
- KR doc with only one of the two new dates: only that line renders.
- All three dates present: three lines, in order 제정일, 공포일, 시행일.

## File Structure

- `apps/web/lib/law/queries.ts` — `LawDocument.detail` type (≈ line 228).
- `apps/web/components/library/law-document-header.tsx` — date lines (≈ line 76).
- `apps/web/components/library/__tests__/law-document-header.test.ts` — tests; `makeDoc()` needs the new fields.
- `apps/web/locales/{ko,en}/library.json` — labels next to `lawDoc.dateEnacted` (line 179).

### Task 1: Header renders promulgated and effective dates

**Files:**
- Modify: `apps/web/lib/law/queries.ts`, `apps/web/components/library/law-document-header.tsx`, the ko and en `library.json` files
- Test: `apps/web/components/library/__tests__/law-document-header.test.ts`

**Interfaces:**
- Consumes: API `detail.date_promulgated`, `detail.date_effective` (`string | null`).
- Produces: `LawDocument["detail"]` gains `date_promulgated?: string | null` and `date_effective?: string | null` (optional so an older API response still type-checks and renders).

- [ ] **Step 1: Failing tests** in `law-document-header.test.ts`, extending `makeDoc` to accept detail overrides (keep existing default `date_enacted: null`). With `t` returning keys, assert:
  - `date_promulgated: "2026.06.23"`, `date_effective: "2026.07.01"` → header text contains `lawDoc.datePromulgated: 2026.06.23` and `lawDoc.dateEffective: 2026.07.01`, and does **not** contain `lawDoc.dateEnacted`.
  - only `date_enacted: "1984.03.31"` → contains `lawDoc.dateEnacted: 1984.03.31` and neither new key.
  - all three set → the three labels appear in the order enacted, promulgated, effective (compare `indexOf`).
  - the new fields omitted entirely → no `lawDoc.datePromulgated` / `lawDoc.dateEffective`.
- [ ] **Step 2:** `npx vitest run apps/web/components/library/__tests__/law-document-header.test.ts` (from the repo root; adjust to the package's test script); expected: FAIL on the new cases.
- [ ] **Step 3:** Add the two optional fields to the `detail` type in `queries.ts`. In `law-document-header.tsx`, render the existing `date_enacted` line plus a `<p className="text-xs text-muted-foreground">` for each new field, using `t("lawDoc.datePromulgated")` / `t("lawDoc.dateEffective")`, each guarded by non-null. Fold the three into one small mapped list rather than three copied blocks.
- [ ] **Step 4:** Add the two keys to ko and en `library.json` (alphabetical/adjacent placement matching the file).
- [ ] **Step 5:** Re-run the header test; expected: PASS. Then `npx tsc --noEmit` and lint for `apps/web`; expected: clean. If the repo has a locale-key parity test, run it.
- [ ] **Step 6:** Visual check on a KR tenant against a dev API that has the BE change: open `/homepage/library/laws/9e9d6ece-ab33-413e-9d51-24a5e22157db` (주택임대차보호법 시행령); expect `공포일: 2026.06.23`, `시행일: 2026.07.01`, no 제정일 line.
- [ ] **Step 7: Commit** (the user commits their own changes; stop here unless asked).

## Rollout notes

- Ship after API#889. If the FE ships first, KR keeps showing the wrong 제정일 until the API lands, so keep the order.
- The issue also asks for 제정일 only when "real"; today no KR source provides it, so KR will show none. That is the intended outcome, not a bug.
