# Remove Earnings, Block Payment Card on Profile: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On a solo lawyer's Profile page, remove Earnings and show Payment Card as "Coming soon"; optionally show the current subscription.

**Architecture:** Frontend only, except one stale API error message. `PaymentCardSection` gets a `comingSoon` prop that renders a hook-free blocked card, so the Organization page is untouched. The optional Subscription section reads data the API already returns.

**Tech Stack:** Next.js 16.2.6, React 19, TanStack Query, react-i18next, Vitest (node environment, `renderToStaticMarkup`).

**Spec:** https://github.com/FORHU/ilovelawyer-api/issues/836

## What the code shows today

These change how to read the ticket:

- **Earnings is only a notice.** `paysLawyerDirectly` is true on UK, PH and KR (app and API, since 2026-12-01), so `WalletSection` renders just "Clients on this site pay you directly…". Removing it takes away no balances, payouts or withdrawals that a lawyer can reach now. The ticket's payouts question is already answered.
- **The card is only used for AI top-ups.** The per-case fee is 0 on direct-payment sites. Without a card, a top-up answers `402 CARD_REQUIRED` and `AddCardModal` opens from the engagement. Quoting does not need a card.
- **`AddCardModal` fetches the card even while closed**, so the blocked section must not mount it.

## Decisions to confirm

The plan builds the default in each row.

| # | Question | Default |
|---|---|---|
| 1 | Can a solo lawyer still add a card from the AI top-up dialog? | **Yes, unchanged.** Blocking it too would stop solo lawyers buying top-ups. |
| 2 | A declined or expired card can then be changed nowhere: a declined top-up only shows an error. Acceptable for now? | **Yes, as a known gap.** If not, add a "Change card" action to the top-up failure before shipping. |
| 3 | Organization page (firm owners/admins)? | **Unchanged**, as the ticket assumes. |
| 4 | Add the Subscription section? | **Yes** (Task 2). It is read-only and needs no API change. Hidden on PH, where Plans is coming soon. Drop Task 2 if product says no. |

## Global Constraints

- App paths are relative to `ilovelawyer-app/apps/web`; run commands there.
- Read the relevant guide in `node_modules/next/dist/docs/` before writing code (`AGENTS.md`).
- **Do not commit, push or create branches.** Leave changes uncommitted; the user does those.
- The app checkout holds uncommitted MCLE work, including `locales/*/profile.json`. Start from a clean branch the user provides, and add no strings to `profile.json`.
- `solo` means `organization.id === OWN_WORKSPACE_ID`.
- Keep `WalletSection`, `PaymentCardSection`, the `wallet.*` strings and the `/api/users/me/wallet*` and card endpoints: the Organization page uses them.

## Review Focus

1. A solo lawyer **with a saved card**: the blocked section shows no card details and sends no request (Task 1).
2. A firm owner on the Organization page: still sees the card and its button (Task 1).
3. A Tagalog user: no English fallback in the blocked section (Task 1).
4. A lawyer on a free trial: not shown a plan price as if paying (Task 2).
5. An invited lawyer with unlimited AI: sees "Unlimited until", not "Free trial ends" (Task 2).

---

### Task 1: Remove Earnings and block Payment Card

**Files:**
- Modify: `components/organization/payment-card-section.tsx`
- Modify: `app/(protected)/homepage/profile/page.tsx` (imports ~18-20, ~167-171, ~777-778)
- Modify: `locales/tl/organization.json`
- Modify (comments only): `components/organization/wallet-section.tsx`, `components/client-requests/add-card-modal.tsx`
- Test: `components/organization/__tests__/payment-card-section.test.ts` (new)
- Test: `lib/i18n/__tests__/payment-card-coming-soon.test.ts` (new)

**Interfaces:**
- Produces: `PaymentCardSection({ organizationId, comingSoon = false }: { organizationId: string; comingSoon?: boolean })`

- [ ] **Step 1: Write the failing component test**

```ts
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { PaymentCardSection } from "../payment-card-section"

const mocks = vi.hoisted(() => ({
  cardQuery: vi.fn(() => ({ data: { brand: "visa", last4: "4242", expMonth: 4, expYear: 2030 }, isLoading: false, isError: false })),
  modal: vi.fn(() => null),
}))
vi.mock("@/lib/organizations/billing", () => ({ useOrganizationCardQuery: mocks.cardQuery }))
vi.mock("@/components/client-requests/add-card-modal", () => ({ AddCardModal: mocks.modal }))
vi.mock("@/lib/store/auth.store", () => ({ OWN_WORKSPACE_ID: "own" }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

describe("PaymentCardSection", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows Coming soon, with nothing to click and no card request", () => {
    const html = renderToStaticMarkup(createElement(PaymentCardSection, { organizationId: "own", comingSoon: true }))
    expect(html).toContain("billing.card.heading")
    expect(html).toContain("billing.card.subheadingSolo")
    expect(html).toContain("userMenu.comingSoon")
    expect(html).toContain('aria-disabled="true"')
    expect(html).not.toContain("<button")
    expect(html).not.toContain("4242")
    expect(mocks.cardQuery).not.toHaveBeenCalled()
    expect(mocks.modal).not.toHaveBeenCalled()
  })

  it("is unchanged for an organization", () => {
    const html = renderToStaticMarkup(createElement(PaymentCardSection, { organizationId: "org-1" }))
    expect(html).toContain("4242")
    expect(html).toContain("billing.card.change")
    expect(mocks.cardQuery).toHaveBeenCalledWith("org-1")
  })
})
```

- [ ] **Step 2: Write the failing copy test**

```ts
import { describe, expect, it } from "vitest"
import i18n from "../i18n"

describe("blocked payment card copy", () => {
  it.each(["en", "ko", "tl"])("resolves from the %s catalog", (lng) => {
    for (const [key, ns] of [
      ["billing.card.heading", "organization"],
      ["billing.card.subheadingSolo", "organization"],
      ["userMenu.comingSoon", "common"],
    ]) {
      expect(i18n.t(key, { lng, ns, returnDetails: true }).usedLng).toBe(lng)
    }
  })
})
```

- [ ] **Step 3: Run both tests and see them fail**

Run: `pnpm vitest run components/organization/__tests__/payment-card-section.test.ts lib/i18n/__tests__/payment-card-coming-soon.test.ts`
Expected: the Coming soon case fails (button and card present) and the `tl` case fails (`usedLng` is `en`).

- [ ] **Step 4: Add the Tagalog string**

`locales/tl/organization.json`, `billing.card.subheadingSolo`: `"Ang card na sinisingil para sa mga AI top-up mo."`

- [ ] **Step 5: Add the `comingSoon` prop**

Split the component the way `WalletSection` splits: `PaymentCardSection` returns one of two inner components, so no hooks run conditionally. The current body becomes `PaymentCardDetails({ organizationId })`. `PaymentCardComingSoon({ solo }: { solo: boolean })` has:

- the same `<section>` shell, plus `aria-disabled="true"`;
- heading and subheading inside an `opacity-50` wrapper;
- a `<Badge tone="neutral" shape="pill">` outside that wrapper, so it stays readable, with `t("userMenu.comingSoon")` from the `common` namespace;
- no button, card query or modal.

- [ ] **Step 6: Update the Profile page**

- Delete the `WalletSection` import and its render line.
- Render `<PaymentCardSection organizationId={OWN_WORKSPACE_ID} comingSoon />` under the same `showClientRequests && solo` condition.
- Delete the `useCardSetupReturn` import and call. Nothing on Profile can start card setup now, and the hook would request the card.
- Fix the comment above `solo`, which says the card is "kept here".

- [ ] **Step 7: Fix the two doc comments**

`wallet-section.tsx` and `add-card-modal.tsx` should no longer say a solo lawyer sees earnings or changes the card on their profile.

- [ ] **Step 8: Verify**

Run: `pnpm test && pnpm typecheck && pnpm lint`
Expected: all tests pass, no type errors, no new lint warnings.

---

### Task 2: Subscription section on Profile (optional, decision 4)

**Files:**
- Create: `lib/account/subscription-status.ts`
- Create: `components/account/subscription-section.tsx`
- Modify: `app/(protected)/homepage/profile/page.tsx`
- Modify: `locales/en/onboarding.json`, `locales/ko/onboarding.json`
- Test: `lib/account/__tests__/subscription-status.test.ts`, `components/account/__tests__/subscription-section.test.ts` (new)

**Interfaces:**
- Consumes: `usePaymentPlansQuery()` (`PaymentPlanOptions`), `useAccountAiAllowanceQuery()` (`unlimitedUntil`), `useCapabilityEnabled("plans")` from `components/capability-gate.tsx`
- Produces:

```ts
export type SubscriptionStatus =
  | { kind: "scheduled"; renewsAt: string; planCode: string }
  | { kind: "renews"; renewsAt: string }
  | { kind: "unlimited"; until: string }
  | { kind: "trialEnded" }
  | { kind: "trial"; endsAt: string }
  | { kind: "none" }
export function subscriptionStatus(options: PaymentPlanOptions, unlimitedUntil: string | null | undefined): SubscriptionStatus
export function SubscriptionSection(): React.JSX.Element
```

Precedence is the order of the union. `scheduled` and `renews` need `subscribed` and a `renewsAt`; a subscribed lawyer without one gets `none`.

- [ ] **Step 1: Write the failing status test**

`base` is a `PaymentPlanOptions` with `subscribed: false`, `trialEnded: false` and every date and code `null`; `T` is `"2027-01-15T09:00:00.000Z"`.

```ts
it.each([
  [{ subscribed: true, renewsAt: T }, null, { kind: "renews", renewsAt: T }],
  [{ subscribed: true, renewsAt: T, scheduledPlanCode: "basic" }, null, { kind: "scheduled", renewsAt: T, planCode: "basic" }],
  [{ subscribed: true, renewsAt: null }, null, { kind: "none" }],
  [{ trialEndsAt: T }, T, { kind: "unlimited", until: T }],
  [{ trialEndsAt: T, trialEnded: true }, null, { kind: "trialEnded" }],
  [{ trialEndsAt: T }, null, { kind: "trial", endsAt: T }],
  [{}, undefined, { kind: "none" }],
])("%j with unlimited %s", (over, unlimited, expected) => {
  expect(subscriptionStatus({ ...base, ...over }, unlimited)).toEqual(expected)
})
```

- [ ] **Step 2: Write the failing component test**

Mock the two queries, `react-i18next` (`t` returns the key), `useTenantCodeHint` (`"UK"`) and `useDateLocale` (`"en-GB"`), as in Task 1. Assert:

- subscribed: contains the plan name, the formatted price, `planChange.subtitle` and `href="/homepage/plans"`;
- on trial with `currentPlanCode` set: contains `plansPage.trialEndsOn`, and neither the plan name nor the price;
- plans query errored: contains `subscription.loadFailed`.

- [ ] **Step 3: Run both and see them fail**

Run: `pnpm vitest run lib/account/__tests__/subscription-status.test.ts components/account/__tests__/subscription-section.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 4: Add the strings**

Under a new `subscription` key in `onboarding.json` (there is no `tl` file, and the section is hidden on PH):

| Key | en | ko |
|---|---|---|
| `heading` | Subscription | 구독 |
| `manage` | Manage plan | 요금제 관리 |
| `loadFailed` | We couldn't load your subscription. | 구독 정보를 불러올 수 없습니다. |
| `retry` | Retry | 다시 시도 |

- [ ] **Step 5: Write `subscriptionStatus` and `SubscriptionSection`**

- Use the same section shell and heading classes as `PaymentCardSection`, with `Skeleton` and `ErrorState` while loading or failed.
- Show plan name, `formatPrice(plan.price, { locale })` and `plan.perMonth` **only when subscribed**: an unpaid account also has a `currentPlanCode`.
- Reuse the Plans page wording: `planChange.subtitle`, `planChange.subtitleScheduled`, `plansPage.trialEndsOn`, `plansPage.trialEnded`, `plansPage.subtitle` for `none`, and `common:userMenu.aiUnlimitedUntil`.
- The trial end shows date and time; other dates show the date only.
- "Manage plan" is a `Button asChild` around a `Link` to `/homepage/plans`.

- [ ] **Step 6: Place it on the Profile page**

Add `const plansEnabled = useCapabilityEnabled("plans")`, then where Earnings was, above Payment Card, render `{solo && plansEnabled && <SubscriptionSection />}`.

- [ ] **Step 7: Verify**

Run: `pnpm test && pnpm typecheck && pnpm lint`
Expected: all pass.

---

### Task 3: Fix the stale card message and the end-to-end test

**Files:**
- Modify: `ilovelawyer-api/src/services/organization-charge.service.ts:23`
- Modify: `ilovelawyer-e2e/tests/05-engagement-ai-top-up.spec.ts`
- Modify: `ilovelawyer-e2e/src/flows/lawyer.ts` (~153-165)

- [ ] **Step 1: Change `NO_OWN_CARD`**

It points to "your profile's billing settings", which will no longer work. New value: `"There's no card on file. Add a card, then try again."` No test asserts the old text.

- [ ] **Step 2: Stop adding the card on Profile in test 05**

Delete `addCardOnProfile` and the "saves a card on their profile" step. In the "Top up" step:

1. `openRequest(lawyer, request.id)`, because only the request page finishes card setup on return.
2. Click "Top up", then "Pay …". The card dialog opens.
3. `saveCardFromDialog(lawyer)`.
4. Click "Top up" and "Pay …" again, then keep the existing assertions.

- [ ] **Step 3: Run it**

Run: `npx playwright test tests/05-engagement-ai-top-up.spec.ts`, against the environment the repo's README describes.
Expected: PASS. Tests 03 and 05 also assert a paid per-case fee, which direct payment appears to have made stale. If they fail on that, it predates this ticket: report it separately.

---

## Manual check before the PR

On `uk-local` and `kr-local` as a solo lawyer, and on `ph-local` in EN, KO and TL:

- [ ] No Earnings section.
- [ ] Payment Card is greyed out with "Coming soon"; the Network tab shows no `/billing/card` request from Profile.
- [ ] Subscription (if built) shows on UK and KR, not on PH.
- [ ] No console errors.
- [ ] A top-up with no card still opens the add-card dialog and returns to the request.
- [ ] The Organization page on KR is unchanged.

## Noticed, not in this plan

Adding a card from the Case Workspace top-up strip returns to a page that never calls `useCardSetupReturn`, so the card is saved only when Stripe's webhook arrives. This predates the ticket.
