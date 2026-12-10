# Hide Case Sharing on UK and PH Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove Share from the case page header and the case list's row menu on UK and PH, leaving KR as it is.

**Architecture:** Add a `caseSharing` tenant capability and read it in the two places that open `ShareCaseDialog`, through the existing `useCapabilityEnabled` hook. Frontend only: the API, the dialog and "Shared with me" don't change.

**Tech Stack:** Next.js (App Router, client components), TypeScript, Vitest, pnpm. All paths below are under `apps/web`.

**Spec:** [ilovelawyer-app#1144](https://github.com/FORHU/ilovelawyer-app/issues/1144), plus the decision under "Decided".

## Decided

Share is hidden completely on UK and PH. Cases already shared there **stay shared**:

- Recipients keep reading them under "Shared with me".
- Owners can no longer see or revoke those shares in the app. The Share dialog is the only place that does it.
- On existing UK and PH organizations, the dialog is also the only place to change who can edit a case, or make it confidential. That goes too.

**Added after review:** the Confidential checkbox on Create case is hidden on UK and PH too (`create-case/page.tsx`, tested in `create-case/__tests__/confidential-option.test.ts`). Its hint told the lawyer to add teammates from Share, and without Share a new confidential case couldn't be opened up to anyone.

**Added on request:** the portfolio subtitle on the Cases page drops its "Only you can see them, unless you share one you made" sentence where sharing is off, using a new `portfolioSubtitleNoSharing` key in `en`, `ko` and `tl`. This overrides "No new copy or translation keys" below for that one line. It doesn't say "Only you can see them", because cases shared before this change stay shared.

**Changed on request (single switch):** UK and PH now set `organization`, `plans` and `caseSharing` to `"available"` in their configs, and `NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO=true` holds them off (`capabilities.ts`). KR keeps case sharing either way. So Share is hidden on UK and PH only while the switch is `true`. This replaces the `caseSharing` values under "Global Constraints" and in Task 1, Step 3. A build without the variable has all of these on.

## Global Constraints

- `caseSharing` is `"coming-soon"` on UK and PH, `"available"` on KR.
- Don't reuse the `organization` capability. `NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO=true` switches it off on every site, including KR.
- KR Share works exactly as today. The client app (`ilovelawyer-client`) doesn't change.
- No new copy or translation keys.
- Read the relevant guide in `node_modules/next/dist/docs/` before writing code (`AGENTS.md`).
- Don't commit, create branches, push or open a PR. Leave the work uncommitted.
- Branch from `main`. `fix/MCLE-compliance-number-field-cap` is already merged.

## Review Focus

1. A case already shared on UK or PH: the owner sees no Share, and the recipient can still open it read-only. (Task 1, Step 8)
2. A KR demo build (`NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO=true`): Share stays. (Task 1, Step 1)
3. Tenant not yet known: Share stays hidden, never flashes on UK or PH. (Task 1, Step 1)
4. KR page on first load, before the organization arrives: the host's tenant stands in and Share shows. (Task 1, Step 8)
5. UK or PH row menu and header after removal: Edit and Archive remain, with no stray divider. (Task 1, Step 8)

## Before release (not a code step)

Option 1 was chosen as best if there are no real shares on UK or PH. Nobody has checked yet. Run this read-only query against production:

```sql
SELECT t.code AS site,
       CASE WHEN c."organizationId" IS NULL OR o."isPersonal" THEN 'portfolio' ELSE 'organization' END AS kind,
       count(*) AS shares,
       count(DISTINCT c.id) AS cases,
       count(DISTINCT c.id) FILTER (WHERE c.confidential) AS confidential_cases
FROM "CaseAccess" a
JOIN "Case" c ON c.id = a."caseId"
LEFT JOIN "Organization" o ON o.id = c."organizationId"
LEFT JOIN "User" u ON u.id = c."userId"
JOIN "Tenant" t ON t.id = COALESCE(o."tenantId", u."tenantId")
WHERE t.code IN ('UK', 'PH')
  AND a."userId" IS DISTINCT FROM (CASE WHEN o."isPersonal" THEN o."createdById" ELSE c."userId" END)
GROUP BY 1, 2
ORDER BY 1, 2;
```

No rows means nothing is affected. If rows come back from real users (not test accounts), reconsider before releasing.

---

### Task 1: `caseSharing` capability, applied to both Share entry points

**Files:**
- Modify: `config/tenant-codes/types.ts` (`TenantCapabilities`)
- Modify: `config/tenant-codes/uk.ts`, `config/tenant-codes/ph.ts`, `config/tenant-codes/kr.ts` (`ui.capabilities`)
- Modify: `app/(protected)/homepage/case-portfolio/[id]/page.tsx` (`CaseDetailPage`, `canShare` near line 90)
- Modify: `app/(protected)/homepage/case-portfolio/page.tsx` (`CaseManagerDashboard`, `canShareCase` near line 220)
- Test: `config/tenant-codes/__tests__/capabilities.test.ts`

**Interfaces:**
- Consumes: `useCapabilityEnabled(feature: keyof TenantCapabilities): boolean` from `@/components/capability-gate`. It uses the organization's tenant, and the host's until that loads.
- Produces: `TenantCapabilities.caseSharing: CapabilityStatus`

- [ ] **Step 1: Write the failing tests**

Add to `capabilities.test.ts`, inside the existing `describe`:

```ts
  it("case sharing is off on PH and UK and on for KR", () => {
    expect(isFeatureEnabled("PH", "caseSharing")).toBe(false)
    expect(isFeatureEnabled("UK", "caseSharing")).toBe(false)
    expect(isFeatureEnabled("KR", "caseSharing")).toBe(true)
  })

  it("keeps case sharing on KR when the demo build switches Organization off", () => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "true")
    expect(isFeatureEnabled("KR", "caseSharing")).toBe(true)
  })

  it("hides case sharing while the tenant is unresolved", () => {
    expect(isFeatureEnabled(null, "caseSharing")).toBe(false)
    expect(isFeatureEnabled(undefined, "caseSharing")).toBe(false)
  })
```

In the same file, add `"caseSharing"` to the excluded list in the "PH has every capability available except…" test:

```ts
      expect(isFeatureEnabled("PH", feature)).toBe(!["clientRequests", "organization", "plans", "caseSharing"].includes(feature))
```

- [ ] **Step 2: Run the tests to see them fail**

Run (from `apps/web`): `pnpm vitest run config/tenant-codes`
Expected: FAIL. `isFeatureEnabled` returns `true` for the unknown `caseSharing` key, so the PH and UK assertions fail.

- [ ] **Step 3: Add `caseSharing` to the type and the three configs**

In `types.ts`, after `plans`:

```ts
  /** Sharing a case with other people: the Share button on the case page and the Share item in the
   * case list's row menu. "coming-soon" hides both. Cases already shared stay readable. */
  caseSharing: CapabilityStatus
```

Set `caseSharing` to `"coming-soon"` in `uk.ts` and `ph.ts`, and `"available"` in `kr.ts`.

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm vitest run config/tenant-codes`
Expected: PASS

- [ ] **Step 5: Gate the header button**

In `[id]/page.tsx`, import `useCapabilityEnabled` and call it with the other hooks at the top of `CaseDetailPage`, above the `isCaseUnavailableError` early return:

```ts
const sharingEnabled = useCapabilityEnabled("caseSharing");
```

Make `sharingEnabled` the first condition of `canShare`. The button, its divider and the dialog already depend on `canShare`, so no JSX changes.

- [ ] **Step 6: Gate the row menu item**

In `case-portfolio/page.tsx`, import the same hook, call it in `CaseManagerDashboard`, and make it the first condition of `canShareCase`:

```ts
const canShareCase = (c: CaseRecord) =>
  sharingEnabled && c.status !== "ARCHIVED" && (inPortfolio ? !c.copiedFromCaseId : hasPortfolioTab);
```

- [ ] **Step 7: Check types, lint and the full test suite**

Run: `pnpm typecheck`, then `pnpm lint`, then `pnpm test`
Expected: no errors or failures caused by these files. Report any that were already there.

- [ ] **Step 8: Check the three sites in a browser**

Run one at a time: `pnpm dev:https` (UK), `pnpm dev:https:ph` (PH), `pnpm dev:https:kr` (KR).

| Check | UK and PH | KR |
|---|---|---|
| Case page header | No Share button, no divider after Legal Terminal | Share button opens the dialog |
| Case list row menu | Edit and Archive, no Share | Edit, Share and Archive |
| Hard reload of a case page | Share never flashes in | Share shows |
| A case shared before this change, signed in as the recipient | Listed under "Shared with me", opens read-only | Same |

- [ ] **Step 9: Hand back**

Leave the changes uncommitted. Report the results of Steps 7 and 8, including anything not checked.

## Not in this plan

- Blocking `POST /api/my-cases/:caseId/access` on UK and PH (the issue marks it optional). Until it's added, the API still accepts new shares sent to it directly.
- Removing or revoking existing shares.
