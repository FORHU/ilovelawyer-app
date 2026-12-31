# Cookie Disclosure and Consent per Tenant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each tenant's `/privacy` page (UK, PH, KR) describes every cookie the site sets. Google Tag Manager only loads after the visitor accepts analytics cookies, so what the notice says is true.

**Architecture:** One cookie inventory (`config/privacy/cookies.ts`) is the list the notices must cover. A test fails if a notice leaves out any cookie in it. A `cookie-consent` cookie holds the visitor's choice. `GoogleTag` reads it through a small zustand store, and a banner plus a footer "Cookie settings" button write it. Both only appear where `gtmIdFor` returns an ID: the public pages of the three production hosts. Frontend only. The API needs only an env change at rollout.

**Tech Stack:** Next.js App Router (client components), TypeScript, zustand, react-i18next (`en`, `ko`, `tl`), Vitest (node environment, pure functions only). All paths are under `apps/web` unless stated otherwise.

**Spec:** No issue exists yet. This plan is the spec. The facts it relies on:
- `components/google-tag.tsx` has the comment `TODO: no cookie consent yet; it must gate loadTag before this goes live.`
- `lib/google-tag.ts` loads GTM only on `/`, `/privacy`, `/terms` and the public footer pages of `uk.`, `ph.` and `kr.ilovelawyer.com`. Its comment says a host that isn't listed "loads nothing and shows no banner".
- These cookies are set today:

| Cookie | Set by | Path / lifetime | Purpose |
|---|---|---|---|
| `refreshToken` | API, `ilovelawyer-api/src/utils/refreshTokenCookie.ts` | `/api/auth`, httpOnly. Browser session, or 30 days (`REFRESH_TOKEN_EXPIRY_DAYS`) with Remember session | keeps the user signed in |
| `hasSession` | same file | `/`, same lifetime | flag saying a sign-in cookie exists |
| `tenant-code-hint` | `proxy.ts` | `/`, browser session | which regional site this is |
| `__stripe_mid`, `__stripe_sid` | Stripe.js (`plan-picker.tsx`, `account-ai-topup-modal.tsx`, signed-in only) | 1 year / 30 min | payment fraud prevention |
| `_ga`, `_ga_*` | Google Analytics, through GTM | up to 2 years | visit statistics |

## Decided (confirm before executing)

1. **Opt-in analytics on all three tenants.** UK: PECR reg. 6 requires consent. PH: Data Privacy Act consent. KR: PIPA doesn't strictly require opt-in, but one behaviour on every site keeps the code and the notices simple. To make KR notice-only, drop `"kr.ilovelawyer.com"` from the banner check in Task 3 and rewrite KR paragraph 3.
2. **Block until accepted. No Consent Mode.** GTM is not requested at all until the visitor accepts. That is what the existing TODO asks for.
3. **The notice versions change**, to `uk-lawyer-interim-2026-12-15`, `ph-lawyer-interim-2026-12-15` and `kr-lawyer-interim-2026-12-15`. Lawyers see the "notice changed" banner again once the API env is updated (see Rollout).
4. **Signed-in pages get no banner.** No analytics runs there, and Stripe's cookies are strictly necessary for payment. The notice still discloses those cookies and local storage.

## Global Constraints

- Consent cookie: name `cookie-consent`, values `granted` | `denied`, `Max-Age=31536000` (365 days), `Path=/`, `SameSite=Lax`, plus `Secure` when `location.protocol === "https:"`.
- Reject is shown with the same size, style and position as Accept (ICO guidance). Neither button is pre-selected.
- Notice text may not contain `[` or `]`, because the existing test forbids them. Write `_ga_` cookies as "cookies beginning _ga_".
- Notice copy stays in each tenant's language: UK and PH in English, KR in Korean. Banner and footer copy goes in `en`, `ko` and `tl`.
- No commits: per standing preference, the user commits. Each task ends at "stop for review".
- Don't change `gtmIdFor`'s signature or its allow-list.

## Review Focus

1. **A visitor who withdraws consent**: the `_ga` cookies are deleted on both the host and `.ilovelawyer.com` (GA's default cookie domain), and the page reloads without GTM. Tested in Task 1 (`expireCookieStrings`).
2. **A hand-edited or garbage `cookie-consent` value** is treated as "no choice": the banner shows and GTM does not load. Tested in Task 1 (`readConsent`).
3. **First render before hydration**: the banner must not flash, and GTM must not load before the cookie has been read. The store starts as `undefined`, not `null` (Task 2).
4. **A dev or unknown host** (`uk-dev.`, `localhost`) shows no banner and no footer button. Both are gated on `gtmIdFor` (Task 3, manual check).
5. **A cookie added later and never disclosed**: the inventory test fails if a notice misses any name in `COOKIES` (Task 4).

---

### Task 1: Consent cookie helpers

**Files:**
- Create: `lib/cookie-consent.ts`
- Test: `lib/__tests__/cookie-consent.test.ts`

**Interfaces:**
- Produces:
  - `export const CONSENT_COOKIE = "cookie-consent"`
  - `export type AnalyticsConsent = "granted" | "denied" | null` (null means no choice made)
  - `readConsent(cookieHeader: string): AnalyticsConsent`
  - `consentCookieString(choice: "granted" | "denied", secure: boolean): string`
  - `analyticsCookieNames(cookieHeader: string): string[]`
  - `expireCookieStrings(name: string, hostname: string): string[]`

- [ ] **Step 1: Write the failing tests**

```ts
describe("readConsent", () => {
  it("reads granted and denied", () => {
    expect(readConsent("a=1; cookie-consent=granted")).toBe("granted")
    expect(readConsent("cookie-consent=denied; b=2")).toBe("denied")
  })
  it("treats missing or unknown values as no choice", () => {
    expect(readConsent("")).toBeNull()
    expect(readConsent("cookie-consent=yes")).toBeNull()
    expect(readConsent("xcookie-consent=granted")).toBeNull()
  })
})
it("builds the consent cookie", () => {
  expect(consentCookieString("granted", true)).toBe("cookie-consent=granted; Max-Age=31536000; Path=/; SameSite=Lax; Secure")
  expect(consentCookieString("denied", false)).toBe("cookie-consent=denied; Max-Age=31536000; Path=/; SameSite=Lax")
})
it("finds only Google Analytics cookies", () => {
  expect(analyticsCookieNames("_ga=GA1; _ga_ABC123=GS1; _gax=1; hasSession=1")).toEqual(["_ga", "_ga_ABC123"])
})
it("expires a cookie on the host and on the parent domain", () => {
  expect(expireCookieStrings("_ga", "uk.ilovelawyer.com")).toEqual([
    "_ga=; Max-Age=0; Path=/",
    "_ga=; Max-Age=0; Path=/; Domain=.ilovelawyer.com",
  ])
})
```

- [ ] **Step 2: Run the tests and check that they fail**

Run: `pnpm --filter web test -- lib/__tests__/cookie-consent.test.ts`
Expected: FAIL, cannot resolve `../cookie-consent`.

- [ ] **Step 3: Implement the four functions in `lib/cookie-consent.ts`**

Parse by splitting the header on `"; "` and matching names exactly, the way `hasSessionHint` does in `lib/fetch.ts`. The parent domain is the last two labels of `hostname`. Keep the file free of `window` and `document`.

- [ ] **Step 4: Run the tests and check that they pass**

Run: `pnpm --filter web test -- lib/__tests__/cookie-consent.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Stop for review** (the user commits).

---

### Task 2: Gate Google Tag Manager on consent

**Files:**
- Create: `lib/store/cookie-consent.store.ts`
- Modify: `components/google-tag.tsx`

**Interfaces:**
- Consumes: everything from Task 1.
- Produces: `useCookieConsentStore` with state
  `{ consent: AnalyticsConsent | undefined; settingsOpen: boolean; hydrate(): void; choose(choice: "granted" | "denied"): void; openSettings(): void }`.
  `undefined` means the cookie hasn't been read yet.

- [ ] **Step 1: Implement the store.** Follow the hydrate-after-mount pattern in `lib/store/confidence-view.store.ts`.
  - `hydrate()` sets `consent = readConsent(document.cookie)`.
  - `choose(c)` writes `document.cookie = consentCookieString(c, location.protocol === "https:")`, then sets `consent = c` and `settingsOpen = false`. When `c === "denied"`, it also writes every `expireCookieStrings(name, location.hostname)` for each `analyticsCookieNames(document.cookie)`.
  - `openSettings()` sets `settingsOpen = true`.

- [ ] **Step 2: Change `GoogleTag`.**
  - Call `hydrate()` once on mount.
  - The effect depends on `[pathname, consent]`. Return early while `consent === undefined`.
  - Load when `gtmId && consent === "granted"`.
  - Otherwise, if `#google-tag` exists, reload. This path already exists; it now also covers withdrawal.
  - Delete the TODO comment.

- [ ] **Step 3: Verify.**

Run: `pnpm --filter web typecheck` and `pnpm --filter web test`
Expected: no type errors, all tests pass.

Manual (`pnpm --filter web dev:https`, then add `uk.ilovelawyer.com` to `GTM_IDS` locally as `uk-local.ilovelawyer.com`, and remove it again afterwards):
- With no `cookie-consent` cookie, `/`'s Network tab shows no request to `googletagmanager.com`.
- Run `document.cookie = "cookie-consent=granted; Path=/"`, then reload: `gtm.js` loads.

- [ ] **Step 4: Stop for review.**

---

### Task 3: Consent banner and footer "Cookie settings"

**Files:**
- Create: `components/cookie-consent-banner.tsx`
- Modify: `app/layout.tsx` (render `<CookieConsentBanner />` next to `<GoogleTag />`)
- Modify: `components/landing/footer-section-base.tsx` (add a `CookieSettingsButton` after the company column's links)
- Modify: `locales/{en,ko,tl}/term.json` and `locales/{en,ko,tl}/landing.json`

**Interfaces:**
- Consumes: `useCookieConsentStore` (Task 2), `gtmIdFor` (`lib/google-tag.ts`).
- Produces:
  - `CookieConsentBanner()`
  - `CookieSettingsButton({ className }: { className?: string })`, exported from the same file
  - a hook, private to that file, `useAnalyticsPage(): boolean`: `gtmIdFor(location.hostname, pathname) !== undefined`, computed after mount and `false` before.

- [ ] **Step 1: Add the copy.**

`term.json` under `cookieConsent`:

| key | en | ko | tl |
|---|---|---|---|
| `message` | We'd like to use Google Analytics cookies to see how our public pages are used. They stay off unless you accept. | 공개 페이지 이용 현황을 파악하기 위해 Google 애널리틱스 쿠키를 사용하고자 합니다. 동의하지 않으면 사용하지 않습니다. | Gusto naming gumamit ng Google Analytics cookies para makita kung paano ginagamit ang aming mga pampublikong pahina. Hindi ito gagana hangga't hindi ka pumapayag. |
| `accept` | Accept | 동의 | Tanggapin |
| `reject` | Reject | 거부 | Tanggihan |
| `details` | Cookie details | 쿠키 안내 | Detalye ng cookies |

`landing.json`: add `footer.columns.company.links.cookieSettings` with "Cookie settings" / "쿠키 설정" / "Mga setting ng cookie".

- [ ] **Step 2: Build the banner.**
  - It renders only when `useAnalyticsPage()` is true and either `consent === null` or `settingsOpen` is true.
  - Use `<aside aria-label={t("cookieConsent.details")}>`, fixed to the bottom, styled like `PrivacyNoticeBanner`, with `print:hidden`.
  - It holds the message, a `/privacy#cookies` link, then Reject and Accept as two `<button>`s with identical classes.
  - When `settingsOpen` is true, mark the current choice with `aria-pressed`.

- [ ] **Step 3: Add the footer button.** `CookieSettingsButton` renders only when `useAnalyticsPage()` is true. It is a `<button type="button">` that calls `openSettings()` and uses the footer links' text classes. Place it in the company column under Privacy policy.

- [ ] **Step 4: Verify.**

Run: `pnpm --filter web typecheck`, `pnpm --filter web lint`, `pnpm --filter web test`
Expected: all clean.

Manual, using the local override from Task 2:
- The banner shows on `/` and `/privacy`. It doesn't show on `/login` or `/homepage`.
- Reject sets `cookie-consent=denied`, and no GTM loads.
- Cookie settings, then Accept, makes GTM load.
- Cookie settings, then Reject, deletes the `_ga*` cookies and reloads without GTM.
- `localhost:3002` shows no banner and no footer button.
- Keyboard: Tab reaches both buttons, and they are equally visible in light and dark themes.

- [ ] **Step 5: Stop for review.**

---

### Task 4: Cookie inventory and per-tenant notice sections

**Files:**
- Create: `config/privacy/cookies.ts`
- Modify: `config/privacy/index.ts` (add `id?: string` to `PrivacySection`)
- Modify: `app/privacy/page.tsx` (render `id={section.id}` on `<section>`, and add `scroll-mt-24` so the sticky navbar doesn't cover the heading)
- Modify: `config/privacy/uk.ts`, `ph.ts`, `kr.ts`
- Test: `config/privacy/__tests__/index.test.ts`

**Interfaces:**
- Consumes: `CONSENT_COOKIE` (Task 1).
- Produces: `export const COOKIES: { name: string; kind: "necessary" | "analytics" }[]`, holding `refreshToken`, `hasSession`, `tenant-code-hint`, `CONSENT_COOKIE`, `__stripe_mid` and `__stripe_sid` as necessary, and `_ga` as analytics.

- [ ] **Step 1: Write the failing tests** (added to the existing `describe`)

```ts
it.each(TENANT_CODES)("discloses every cookie in the %s notice, in a #cookies section", (site) => {
  const notice = PRIVACY_NOTICES[site]
  const section = notice.sections.find((s) => s.id === "cookies")
  expect(section).toBeDefined()
  for (const { name } of COOKIES) expect(section!.paragraphs.join("\n")).toContain(name)
  expect(section!.paragraphs.join("\n")).toContain("_ga_")
})
it("publishes the cookie revision of every notice", () => {
  for (const site of TENANT_CODES) expect(PRIVACY_NOTICES[site].version).toBe(`${site.toLowerCase()}-lawyer-interim-2026-12-15`)
})
```

- [ ] **Step 2: Run the tests and check that they fail**

Run: `pnpm --filter web test -- config/privacy`
Expected: FAIL, no `cookies` section and old versions.

- [ ] **Step 3: Add `cookies.ts`, the `id` field and the page anchor.**

- [ ] **Step 4: Add the section to each notice**, inserted just before its final "questions/requests" section, with `id: "cookies"`. Then update `version` and `effectiveDate`:
  - UK: `Interim privacy information · Updated 15 December 2026`
  - PH: `Interim privacy information · Updated 15 December 2026`
  - KR: `변호사 회원 개인정보 처리 안내(임시) · 2026년 12월 15일 갱신`

**UK**: title `Cookies and similar technologies`
1. We use a few cookies that the service needs in order to work. refreshToken and hasSession keep you signed in; they last until you close your browser, or for 30 days if you tick Remember session. tenant-code-hint records which regional site you are using and is deleted when you close your browser. cookie-consent remembers your cookie choice for 12 months. When you pay for a plan or AI credits, our payment provider Stripe sets __stripe_mid (1 year) and __stripe_sid (30 minutes) to help prevent fraud.
2. Only if you accept, our public pages (never your signed-in workspace) use Google Tag Manager to load Google Analytics. It sets _ga and cookies beginning _ga_ for up to 2 years to count visits and show us how the pages are used. Google receives your IP address and device information when it loads. We do not use advertising cookies.
3. Choose Accept or Reject when the cookie banner appears. You can change your choice at any time under Cookie settings at the bottom of any public page. If you withdraw consent, we delete the analytics cookies. Signed-in pages also keep preferences such as language, layout and unsent drafts in your browser’s local storage on your device.

**PH**: title `Cookies and similar technologies`. Paragraphs 1 and 3 are the same as UK. Paragraph 2:
2. With your consent, given through the cookie banner as the Data Privacy Act requires, our public pages (never your signed-in workspace) use Google Tag Manager to load Google Analytics. It sets _ga and cookies beginning _ga_ for up to 2 years to count visits and show us how the pages are used. Google receives your IP address and device information when it loads. We do not use advertising cookies.

**KR**: title `쿠키 등 개인정보 자동 수집 장치의 설치·운영 및 거부` (PIPA Art. 30: purpose, how to refuse, effect of refusing)
1. 아이러브로이어는 서비스 제공에 꼭 필요한 쿠키를 사용합니다. refreshToken과 hasSession은 로그인 상태를 유지하며, 브라우저를 닫을 때까지 또는 ‘세션 기억하기’를 선택한 경우 30일간 보관됩니다. tenant-code-hint는 이용 중인 지역 사이트를 기억하며 브라우저를 닫으면 삭제됩니다. cookie-consent는 쿠키 선택을 12개월간 기억합니다. 요금제나 AI 크레딧을 결제할 때는 결제대행사 Stripe가 부정 거래 방지를 위해 __stripe_mid(1년)와 __stripe_sid(30분)를 설정합니다.
2. 동의한 경우에만 공개 페이지(로그인 후 업무 화면 제외)에서 Google 태그 관리자를 통해 Google 애널리틱스를 실행하며, 방문 통계를 위해 _ga 및 _ga_로 시작하는 쿠키를 최대 2년간 저장합니다. 이때 IP 주소와 기기 정보가 Google에 전달됩니다. 광고 목적의 쿠키는 사용하지 않습니다.
3. 쿠키 배너에서 ‘동의’ 또는 ‘거부’를 선택할 수 있고, 공개 페이지 하단의 ‘쿠키 설정’에서 언제든지 변경할 수 있습니다. 브라우저에서 쿠키 저장을 거부할 수도 있습니다(Chrome: 설정 > 개인정보 보호 및 보안 > 서드 파티 쿠키, Edge: 설정 > 쿠키 및 사이트 권한, Safari: 설정 > 개인정보 보호). 필수 쿠키를 거부하면 로그인 등 일부 서비스를 이용할 수 없습니다. 로그인 후 화면은 언어, 화면 배치, 작성 중인 초안 등의 설정을 이용자 기기의 브라우저 로컬 저장소에 보관합니다.

- [ ] **Step 5: Run the tests and check that they pass**

Run: `pnpm --filter web test -- config/privacy`
Expected: PASS. The existing tests still pass too: no brackets, a unique notice per site, and the version starts with `<site>-lawyer-`.

- [ ] **Step 6: Verify the page.** On each of `uk-local`, `ph-local` and `kr-local`, `/privacy#cookies` scrolls to the new section, and the banner's "Cookie details" link lands there.

- [ ] **Step 7: Stop for review.**

---

## Rollout (outside this repo; owner noted)

1. **Before merge (user or marketing):** confirm that containers `GTM-WPPH2K6G` (UK), `GTM-WCL68JPB` (PH) and `GTM-MN536M8Z` (KR) fire only GA4, with no Ads, remarketing or other pixels. If anything else fires, its cookies must be added to `COOKIES` and to all three notices. Optionally, set the GA4 cookie domain to the host, so one site's consent doesn't put `_ga` on `.ilovelawyer.com` for the others.
2. **After deploy (API env):** set `PRIVACY_NOTICE_VERSION_UK_LAWYER`, `_PH_LAWYER` and `_KR_LAWYER` to the new versions. Until then, `reviewableVersion` returns null and signed-in lawyers aren't asked to review again.
3. **Copy review:** the KR text goes to counsel with #1000. Counsel should also check whether sending GA data to Google needs an overseas-transfer disclosure under PIPA. The `tl` banner strings need a native speaker. The UK and PH text needs the same counsel sign-off as the rest of the interim notices.
