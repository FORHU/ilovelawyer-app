# MCLE Compliance Number Cap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lawyers enter the MCLE period and number separately (period first, number digits only, max 10), and admins see them joined as `VII-0012345`.

**Architecture:** The two DB columns stay as they are. The API tightens validation, returns a read-only `mcleComplianceNo`, and a data migration splits old `VII-0012345` values. The lawyer app replaces the two mismatched fields with one labelled row, and the admin app shows the combined value.

**Tech Stack:** Express + Joi + Prisma + mocha/chai (`ilovelawyer-api`); Next.js + React + i18next + vitest (`ilovelawyer-app/apps/web`); Next.js (`ilovelawyer-admin`).

**Spec:** The MCLE ticket pasted into the planning session. Its rules and acceptance criteria are copied under Global Constraints.

## Global Constraints

- MCLE compliance number: digits only, max 10 (`DIGITS_PATTERN`, `NUMBER_MAX_DIGITS`), for typing and paste.
- MCLE compliance period: Roman numerals only, max 5.
- Both fields stay optional, and the same rules apply on Apply and Profile.
- The API enforces the same rules with clear field errors.
- Period comes first, then number, in one row at the same height, on desktop and mobile.
- Helper text and example in EN, KO and TL.
- The dash is added by the backend, never stored in the number.
- Admins see `VII-0012345`; a number without a period shows just the number.
- Do not create branches, commit, push or open PRs. The user does all of that. Leave changes uncommitted.
- Do not run `prisma migrate` (or anything else that writes to a database) without asking first. Never use the real DB as a shadow database.
- Both Next.js repos: read the relevant guide in `node_modules/next/dist/docs/` before writing code.
- `ilovelawyer-api` was checked out on `fix/invalid-email-with-friendly-message` at planning time. Ask the user to switch to a fresh branch from `main` before Task 1.

## Corrections to the ticket's suggested fix

1. **Do not add `mcleComplianceNo` in the repository's `flatten`.** `registrationWrites` spreads that same `ph` object into the Prisma upsert, so an extra key would break every PH save. Add it in the service's `registrationDto` instead.
2. **`maxLength={10}` alone breaks paste splitting.** The browser cuts `VII-0012345` (11 characters) before `onChange` sees it, so the split must happen in `onPaste`.
3. **Old values would block saves.** Save sends the whole registration, so a stored `VII-0012345` would fail the new rule even when the lawyer only edits their bio. The app splits it on load, and the migration fixes the rows.

## Review Focus

1. A legacy `VII-0012345` row where the lawyer only edits something else: it must save (Task 3).
2. A legacy junk value (`000000000000000000000000`): it shows a field error, and is never silently truncated (Task 3).
3. Pasting `vii – 0012345` into the number box: it splits into both fields (Task 3).
4. A row not yet migrated: admins must not see `VII-VII-0012345` (Task 1).
5. A stored period that disagrees with the number's prefix (`VII-0001`, period `VIII`): nothing is overwritten, and an admin can spot it (Tasks 2, 3, 5).

**Release order:** app (Tasks 3–4), then API (Tasks 1–2), then admin (Task 5). The new app works against the old API, but the old app would be rejected by the new API when a lawyer types a dash. The admin needs the new API field.

---

### Task 1: API validation and combined number

**Files (in `ilovelawyer-api`):**
- Modify: `src/constants/field-rules.ts` (around lines 21–24)
- Modify: `src/validation/lawyer-profile.validation.ts` (lines 40–41)
- Modify: `src/services/lawyer-profile.service.ts` (`registrationDto`)
- Modify: `src/swagger-client-handoff.ts` (lines 357–358)
- Modify: `prisma/schema.prisma` (comments on `mcleNumber` / `mclePeriod` only)
- Test: `test/field-rules.spec.ts`, `test/lawyer-profile.spec.ts`, `test/lawyer-verification.spec.ts`

**Interfaces:**
- Produces: `MCLE_PERIOD_MAX_LENGTH = 5` (constants); `mcleComplianceNo(period: string | null, number: string | null): string | null` exported from `lawyer-profile.service.ts`; PH `registration.mcleComplianceNo` in both the profile and admin responses.

- [ ] **Step 1: Write the failing tests**

In `test/field-rules.spec.ts`, inside `describe("a Lawyer Application")`, change the existing PH case's `mcleNumber` to `"0012345"`, replace its two MCLE failure lines, and add:

```ts
it("takes an MCLE number of up to 10 digits and a period of up to 5 Roman numerals", () => {
  expect(ph({ mcleNumber: "1234567890", mclePeriod: "XVIII" }).error).to.equal(undefined);
  expect(ph({ mcleNumber: "", mclePeriod: null }).error).to.equal(undefined);
  for (const mcleNumber of ["12345678901", "VII-0012345", "VII/1", "12 34"]) {
    expect(ph({ mcleNumber }).error?.message, mcleNumber).to.equal("MCLE compliance number must be digits only, up to 10");
  }
  for (const mclePeriod of ["XXXVII", "2022"]) {
    expect(ph({ mclePeriod }).error?.message, mclePeriod).to.equal("MCLE compliance period must be Roman numerals, up to 5");
  }
});
```

In `test/lawyer-profile.spec.ts`:

```ts
it("joins the MCLE period and number with a dash", () => {
  expect(mcleComplianceNo("VII", "0012345")).to.equal("VII-0012345");
  expect(mcleComplianceNo(null, "0012345")).to.equal("0012345");
  expect(mcleComplianceNo("VII", null)).to.equal(null);
  // Not migrated, or didn't fit: shown as stored, never prefixed twice.
  expect(mcleComplianceNo("VII", "VII-0012345")).to.equal("VII-0012345");
});
```

Add `mcleComplianceNo: null` to the PH `registration` deep-equals (`lawyer-profile.spec.ts` ~228, `lawyer-verification.spec.ts` ~195 and ~323).

- [ ] **Step 2: Run the tests and confirm they fail**

These do not touch a database: the grep skips the DB-backed suites in `field-rules.spec.ts`, and the other two files stub the repositories.

```bash
export NODE_ENV=development
M="npx mocha --require ts-node/register --require test/support/security-audit-test-double.ts --require test/support/llm-usage-test-double.ts --require test/support/s3-head-test-double.ts"
$M test/field-rules.spec.ts --grep "a Lawyer Application"
$M test/lawyer-profile.spec.ts test/lawyer-verification.spec.ts
```

Expected: FAIL (`mcleComplianceNo` is not exported; long and dashed numbers are accepted).

- [ ] **Step 3: Implement**

- Constants: delete `MCLE_NUMBER_PATTERN`, add `MCLE_PERIOD_MAX_LENGTH = 5`.
- Validation: `mcleNumber: registrationNumber()` and `mclePeriod: registrationText(MCLE_PERIOD_MAX_LENGTH, ROMAN_NUMERAL_PATTERN, "Roman numerals")`, each with `.messages()` mapping `string.max` and `string.pattern.name` to the exact strings in the test.
- Service: `mcleComplianceNo` returns `null` without a number, the number unchanged unless it matches `DIGITS_PATTERN` and there is a period, else `` `${period}-${number}` ``. Add it to the PH branch of `registrationDto`.
- Swagger: `mcleNumber` `maxLength: 10`, `pattern: "^[0-9]+$"`; `mclePeriod` `maxLength: 5`; add `mcleComplianceNo: { type: "string", nullable: true, readOnly: true, description: "e.g. VII-0012345" }`.

- [ ] **Step 4: Run the Step 2 commands again, then `npx tsc --noEmit`**

Expected: all pass, no type errors.

### Task 2: API data migration for existing values

**Files (in `ilovelawyer-api`):**
- Create: `prisma/migrations/20261210120000_split_mcle_compliance_number/migration.sql`

- [ ] **Step 1: Write the SQL by hand** (do not generate it with `prisma migrate dev`)

```sql
-- Split "VII-0012345" into period and number. Rows that don't fit, or whose stored period
-- disagrees with the prefix, are left as they are for an admin to check.
UPDATE "LawyerPhRegistration"
SET "mclePeriod" = substring(upper(trim("mcleNumber")) from '^[IVXLCDM]+'),
    "mcleNumber" = substring(trim("mcleNumber") from '[0-9]+$')
WHERE trim("mcleNumber") ~* '^[IVXLCDM]{1,5}-?[0-9]{1,10}$'
  AND (coalesce(trim("mclePeriod"), '') = ''
       OR upper(trim("mclePeriod")) = substring(upper(trim("mcleNumber")) from '^[IVXLCDM]+'));
```

- [ ] **Step 2: Ask the user before running anything against a database**

Offer this read-only preview first, which shows each row and whether it would be split:

```sql
SELECT "userId", "mclePeriod", "mcleNumber",
       trim("mcleNumber") ~* '^[IVXLCDM]{1,5}-?[0-9]{1,10}$'
       AND (coalesce(trim("mclePeriod"), '') = ''
            OR upper(trim("mclePeriod")) = substring(upper(trim("mcleNumber")) from '^[IVXLCDM]+')) AS will_split
FROM "LawyerPhRegistration"
WHERE "mcleNumber" IS NOT NULL AND "mcleNumber" !~ '^[0-9]{1,10}$';
```

Apply it locally only if the user says so. The deploy workflows already run `prisma migrate deploy`; the UK one only when its migrate input is on.

### Task 3: App input rules and form mapping

**Files (in `ilovelawyer-app/apps/web`):**
- Modify: `lib/forms/field-rules.ts` (around lines 26–30)
- Modify: `lib/client-requests/profile-form.ts` (lines 64–65, `formFromProfile`, `validateForm`)
- Test: `lib/forms/__tests__/field-rules.test.ts`, `lib/client-requests/__tests__/profile-form.test.ts`

**Interfaces:**
- Produces: `MCLE_PERIOD_MAX_LENGTH = 5` and `splitMcleNumber(v: string): { mclePeriod: string; mcleNumber: string } | null` from `lib/forms/field-rules.ts`.

- [ ] **Step 1: Write the failing tests**

In `field-rules.test.ts`, remove the `keepMcleNumber` import and assertion, and add:

```ts
it("splits a pasted MCLE number into period and number", () => {
  expect(splitMcleNumber("VII-0012345")).toEqual({ mclePeriod: "VII", mcleNumber: "0012345" })
  expect(splitMcleNumber(" vii – 0012345 ")).toEqual({ mclePeriod: "VII", mcleNumber: "0012345" })
  expect(splitMcleNumber("0012345")).toBeNull()
  expect(splitMcleNumber("VII-12345678901")).toBeNull()
})
```

In `profile-form.test.ts`:

```ts
it("splits a stored VII-0001 so it saves under the digits-only rule", () => {
  const form = formFromProfile(phProfile)
  expect(form).toMatchObject({ mclePeriod: "VII", mcleNumber: "0001" })
  expect(validateForm(form)).toEqual({})
})

it("leaves an MCLE value it can't split as stored, and says what's wrong", () => {
  const stored = (mcleNumber: string, mclePeriod: string | null) =>
    formFromProfile({ ...phProfile, registration: { ...phProfile.registration, country: "PH", mcleNumber, mclePeriod } as typeof phProfile.registration })
  const junk = stored("000000000000000000000000", null)
  expect(junk.mcleNumber).toBe("000000000000000000000000")
  expect(Object.keys(validateForm(junk))).toEqual(["mcleNumber"])
  const conflict = stored("VII-0001", "VIII")
  expect(conflict).toMatchObject({ mclePeriod: "VIII", mcleNumber: "VII-0001" })
  expect(Object.keys(validateForm(conflict))).toEqual(["mcleNumber"])
})
```

Update the existing patch expectation (~line 79) to `mcleNumber: "0001"`.

- [ ] **Step 2: Run and confirm failure**

Run: `pnpm exec vitest run lib/forms lib/client-requests/__tests__/profile-form.test.ts`
Expected: FAIL (`splitMcleNumber` is not a function).

- [ ] **Step 3: Implement**

- `field-rules.ts`: add `MCLE_PERIOD_MAX_LENGTH` and `splitMcleNumber` (anchored pattern: 1–5 Roman numerals, a hyphen or en/em dash with optional spaces, 1–10 digits; period upper-cased). Delete `keepMcleNumber` in Task 4, with its last use.
- `TEXT_MAX_LENGTH`: `mcleNumber: NUMBER_MAX_DIGITS`, `mclePeriod: MCLE_PERIOD_MAX_LENGTH`.
- `formFromProfile`: use the split only when the stored period is empty or matches the prefix.
- `validateForm`, PH only, when the field is non-empty: not `^\d{1,10}$` gives `"Use digits only, 10 or fewer."`; not 1–5 Roman numerals gives `"Use Roman numerals, 5 characters or fewer."`.

- [ ] **Step 4: Run the Step 2 command again**

Expected: PASS.

### Task 4: App field layout and copy

**Files (in `ilovelawyer-app/apps/web`):**
- Create: `components/account/mcle-compliance-fields.tsx`
- Modify: `components/account/lawyer-application-fields.tsx` (lines 329–346 and the import on line 24)
- Modify: `lib/forms/field-rules.ts` and its test (remove `keepMcleNumber`)
- Modify: `locales/en/profile.json`, `locales/ko/profile.json`, `locales/tl/profile.json`

**Interfaces:**
- Consumes: `splitMcleNumber`, `TEXT_MAX_LENGTH` (Task 3).
- Produces: `McleComplianceFields({ form, set, errors }: { form: ProfileForm; set: (patch: Partial<ProfileForm>) => void; errors: ProfileFormErrors })`

- [ ] **Step 1: Build the component**

One group label, one shared helper, then one row, so both boxes start at the same height by construction:

```
MCLE COMPLIANCE NO.
As on your certificate, e.g. VII – 0012345. Optional.
[ period 6rem ]  –  [ number, fills the rest ]
(errors, if any)
```

- `role="group"` labelled by the visible label; label, helper and error styles copied from `TextField` (`packages/ui/src/components/input.tsx`). As there, the helper hides when there is an error.
- Two `Input`s from the same package, each with `aria-label` (`mclePeriod`, `mcleNumber`), `invalid` and `aria-describedby` for its own error.
- Row: `grid grid-cols-[6rem_auto_1fr] items-center gap-2`; the dash is `aria-hidden`. The number cell needs `min-w-0` for narrow phones.
- Period: `keepRomanNumeral`, `maxLength={TEXT_MAX_LENGTH.mclePeriod}`.
- Number: `inputMode="numeric"`, `keepDigits`, `maxLength={TEXT_MAX_LENGTH.mcleNumber}`, and `onPaste`: if `splitMcleNumber(clipboard text)` matches, `preventDefault()` and `set` both fields.

- [ ] **Step 2: Use it in `lawyer-application-fields.tsx`** in place of the old `grid-cols-[1fr_8rem]` block, and remove `keepMcleNumber` everywhere.

- [ ] **Step 3: Update `clientRequests.fields` in the three locales**

Remove `mclePeriodHelp`.

| key | en | ko | tl |
|---|---|---|---|
| `mcleComplianceNo` | MCLE compliance no. | MCLE 이수 번호 | MCLE compliance no. |
| `mcleHelp` | As on your certificate, e.g. VII – 0012345. Optional. | 이수증에 적힌 대로 입력하세요. 예: VII – 0012345. 선택 사항입니다. | Gaya ng nakasulat sa iyong sertipiko, hal. VII – 0012345. Opsyonal. |
| `mcleNumber` | MCLE compliance number | MCLE 이수 번호 | Numero ng MCLE compliance |
| `mclePeriod` | MCLE compliance period | MCLE 이수 기간 | Panahon ng MCLE compliance |

`tl/profile.json` has no `clientRequests` section today, so add `clientRequests.fields` with just these four keys. The rest of the form stays English on Tagalog.

- [ ] **Step 4: Verify**

Run: `pnpm exec vitest run && pnpm run typecheck && pnpm run lint`
Expected: all pass.

Then run `pnpm run dev:https:ph` and, on both the onboarding Apply step and Profile → client request dialog, check at desktop and 375px width: both boxes level; letters can't go in the number box; pasting `VII-0012345` fills both; an 11th digit is refused; switching language changes the label and helper.

### Task 5: Admin shows the combined number

**Files (in `ilovelawyer-admin`):**
- Modify: `src/lib/lawyers/queries.ts` (`PhRegistration`, ~line 104)
- Modify: `src/components/lawyers/columns.tsx` (lines 161–173)
- Modify: `src/components/lawyers/lawyer-application-details.tsx` (line 117)

**Interfaces:**
- Consumes: `registration.mcleComplianceNo: string | null` (Task 1).
- Produces: `mcleDisplay(r: PhRegistration): { text: string | null; needsCheck: boolean }` in `queries.ts`.

- [ ] **Step 1: Add the field and the helper**

`text` is `mcleComplianceNo`, else `Period VII` when only a period was given (so it isn't lost), else `null`. `needsCheck` is true when `mcleNumber` exists and is not `^\d{1,10}$`.

- [ ] **Step 2: Use it in both views**

Show `text` (mono in the table) and, when `needsCheck`, a short amber "Check format" note. This is how the values the migration could not split get flagged.

- [ ] **Step 3: Verify**

Run: `pnpm run typecheck && pnpm run lint`
Expected: pass. Then check one lawyer with period and number, one with number only, and one with an unsplittable old value in the queue table and the details view.
