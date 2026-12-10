# Calendar Notify-Email Friendly Error Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An invalid notify email in the Calendar add/edit appointment form is caught before anything is sent and shown as a friendly inline message under a visibly labelled field; raw API text (including the internal name `clientEmail`) never reaches the user.

**Architecture:** Two pure helpers in a new `lib/calendar/validation.ts` (an email check that mirrors the API's Joi rule, and a classifier for save failures) carry the logic and are unit-tested. `calendar/page.tsx` uses them: validate in `submitForm` next to the existing required-field check, render an inline error with `aria-invalid`, and replace the raw `err.message` banner with a classified, translated message. An optional, independent API change adds a machine-readable code so other clients stop receiving the internal field name.

**Tech Stack:** Next.js app in `apps/web` (see AGENTS.md: this Next has breaking changes, but this plan touches no Next APIs, only a client component, a lib module and i18n JSON), React 19, react-i18next, Vitest (node env, `**/__tests__/**/*.test.ts` only, so no component tests).

**Spec:** Ticket "FE – Show a Friendly Error for an Invalid Notify Email in the Calendar" (pasted in the conversation; no spec file). Its acceptance criteria are copied under Global Constraints.

## Global Constraints

- Entering an invalid email and saving shows a friendly message under the email field, and **no request is sent** (this includes the overlap-check GET in `findOverlappingAppointments`).
- The internal field name `clientEmail` never appears to the user.
- An empty email still saves (the field is optional); whitespace-only counts as empty (the form already `.trim()`s it).
- The email field has a visible label, so its purpose is clear when filled.
- Works for adding **and** editing an appointment, in `en`, `ko` and `tl`.
- New message `errors.invalidEmail` = "Enter a valid email address, like name@example.com." in all three locales.
- Validation rule is the API's: `Joi.string().email({ tlds: false }).allow("")` (`ilovelawyer-api/src/validation/event.validation.ts`). Joi's default needs at least 2 domain segments, so `a@b` is invalid.
- Anything the save path can't classify falls back to `errors.appointmentSaveFailed`, never `err.message`.
- Repo rules (user memory): do **not** commit, branch or push. Leave all changes uncommitted in the current checkout; the user commits. Hence no commit steps below.

## Review Focus

- Whitespace-only email (`"   "`) behaves as empty and saves (Task 1 test, Task 2 manual check).
- Email with surrounding spaces (`" name@example.com "`) is valid, because the form already trims it before sending (Task 1 test).
- The client check is looser than Joi on some input (e.g. `a@b..com`), so the API rejects it: the user sees the same inline error, not the banner (Task 1 classifier tests, Task 2 manual check with the API).
- Editing an appointment and clearing a previously saved email sends `""` and saves (Task 2 manual check).
- The inline error doesn't linger: typing in the field, switching to the Note tab, closing the modal or starting another edit clears it (Task 2 manual checks).
- Email invalid *and* title empty: both errors show and focus goes to the first field in the DOM, i.e. the title (Task 2 manual check).

---

### Task 1: Email and save-error helpers

**Files:**
- Create: `apps/web/lib/calendar/validation.ts`
- Test: `apps/web/lib/calendar/__tests__/validation.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces (Task 2 imports both):
  - `export function isValidNotifyEmail(value: string): boolean`: true for empty or whitespace-only, else true only for an address Joi's `email({ tlds: false })` accepts.
  - `export type AppointmentSaveErrorKind = "invalidEmail" | "generic"`
  - `export function appointmentSaveErrorKind(err: unknown): AppointmentSaveErrorKind`

- [ ] **Step 1: Write the failing tests** in `validation.test.ts`, following the style of `lib/client-requests/__tests__/plan-errors.test.ts`:
  - `isValidNotifyEmail` accepts: `""`, `"   "`, `"name@example.com"`, `" name@example.com "`, `"a.b+tag@sub.example.co"`.
  - `isValidNotifyEmail` rejects: `"mamamamma"`, `"a@b"`, `"a@"`, `"@b.com"`, `"a b@c.com"`, `"a@@b.com"`.
  - `appointmentSaveErrorKind` returns `"invalidEmail"` for: `{ status: 400, message: '"clientEmail" must be a valid email' }`; `{ status: 400, message: '"client_email" must be a valid email' }`; `{ status: 400, code: "INVALID_EMAIL", message: "anything" }` (the code the optional Task 3 adds, accepted now so deploy order doesn't matter).
  - It returns `"generic"` for: `{ status: 400, message: '"title" is not allowed to be empty' }`; `{ status: 500, message: '"clientEmail" must be a valid email' }`; `new Error("Failed to fetch")`; `null`; `"boom"`.
  - Build the error objects with `Object.assign(new Error(message), { status, code })`, matching what `throwIfNotOk` in `lib/fetch.ts` throws.

- [ ] **Step 2: Run to verify failure**

Run (from `apps/web`): `npx vitest run lib/calendar`
Expected: FAIL, cannot resolve `../validation`.

- [ ] **Step 3: Implement `isValidNotifyEmail` and `appointmentSaveErrorKind` in `validation.ts`**
  - `isValidNotifyEmail`: trim; empty → true; otherwise one regex requiring `local@label(.label)+` with no whitespace, no second `@`, no empty labels (so no `..`). Document that it mirrors Joi `email({ tlds: false })` and may be looser; the classifier below is the backstop.
  - `appointmentSaveErrorKind`: `"invalidEmail"` only when `err` is an object with `status === 400` **and** (`code === "INVALID_EMAIL"` **or** `message` contains `"clientEmail"` / `"client_email"` including the quotes Joi adds). Everything else `"generic"`. Comment why a message sniff is needed: the API's 400 carries only `message` (`event.controller.ts` `new HttpError(error.message, 400)`).

- [ ] **Step 4: Cross-check the regex against the real rule**

Run (from `c:\Users\Admin\Documents\GitHub\ilovelawyer-api`): `node -e "const J=require('joi');const s=J.string().email({tlds:false}).allow('');for(const v of ['mamamamma','a@b','a@','@b.com','a b@c.com','a@@b.com','a@b..com','name@example.com','a.b+tag@sub.example.co'])console.log(JSON.stringify(v),!s.validate(v).error)"`
Expected: every value in Step 1's accept/reject lists matches Joi's answer. If any differs, fix the regex or the test (Joi is the source of truth). `a@b..com` may be accepted by the client regex only if it genuinely passes Joi; the plan wants the client to be *no looser* than Joi, so tighten the regex until it isn't.

- [ ] **Step 5: Run to verify pass**

Run: `npx vitest run lib/calendar`
Expected: PASS.

---

### Task 2: Inline error, visible label and friendly banner in the form

**Files:**
- Modify: `apps/web/app/(protected)/homepage/calendar/page.tsx` (state ~line 293-309; reset effect ~447; `startEdit` ~410; `resetAppointmentFields`; `submitForm` ~486 and ~574; status-change catch ~432; email input ~974-981)
- Modify: `apps/web/locales/en/calendar.json`, `apps/web/locales/ko/calendar.json`, `apps/web/locales/tl/calendar.json`

**Interfaces:**
- Consumes: `isValidNotifyEmail(value: string): boolean`, `appointmentSaveErrorKind(err: unknown): "invalidEmail" | "generic"` from `@/lib/calendar/validation` (Task 1).
- Produces: nothing for later tasks.

- [ ] **Step 1: Add copy to all three locale files.** New keys, top level unless noted:
  - `errors.invalidEmail`: en "Enter a valid email address, like name@example.com."; ko and tl are translations of the same sentence (keep `name@example.com` untranslated).
  - `notifyEmailLabel`: en "Notify email (optional)"; ko "알림 받을 이메일 (선택 사항)"; tl "Email na paalalahanan (opsyonal)" (the strings currently in `notifyEmailPlaceholder`).
  - `notifyEmailPlaceholder`: change to the example address `name@example.com` in all three, since it is now a hint and no longer the field's name.
  - Keep key order/indentation consistent with each file; the JSON must still parse.

- [ ] **Step 2: Add `emailInvalid` state** (`const [emailInvalid, setEmailInvalid] = React.useState(false)`) next to `showRequired`. Clear it wherever `showRequired` is reset (the effect at ~447 keyed on `modalOpen, entryType, editingId, editingNoteId`), in `startEdit` (~410, where `setNotifyEmail` runs) and in `resetAppointmentFields`.

- [ ] **Step 3: Validate in `submitForm`.** At the existing `if (!title.trim() || !startTime || !endTime)` block (~486), compute `const emailBad = !isValidNotifyEmail(notifyEmail)` and extend the condition so a bad email takes the same early-return path: `setShowRequired(true); setEmailInvalid(emailBad); focusFirstInvalid(formRef.current); return`. This sits before the overlap check, so no request of any kind is made. `focusFirstInvalid` picks the first `aria-invalid="true"` field in DOM order, so title/time errors win when they co-occur.

- [ ] **Step 4: Replace the raw-message catches.**
  - Save catch (~574): if `appointmentSaveErrorKind(err) === "invalidEmail"`, `setEmailInvalid(true); focusFirstInvalid(formRef.current)`; otherwise `setFormError(t("errors.appointmentSaveFailed"))`. No `err.message` anywhere on this path.
  - Status-change catch (~432, cancel/restore/complete from the list): `setFormError(t("errors.appointmentSaveFailed"))` only. That path never sends an email, so there is nothing to classify.
  - Out of scope: the note save/delete catches (~443, ~481) still show raw messages; the ticket is about the appointment flow. Note it in the final report.
  - Server-side business refusals (past appointment, cancelled, reminder in the past) already have translated client-side pre-checks above the request, so falling back to the generic message for the rare race is intended by the ticket.

- [ ] **Step 5: Label and error markup for the email field (~974).** Wrap in `<div className="flex flex-col gap-1">`, copying the Start time label pattern:
  - `<label htmlFor="cal-notify-email" className="text-xs font-medium text-foreground">{t("notifyEmailLabel")}</label>` (no `RequiredMark`: it's optional).
  - Input gets `id="cal-notify-email"`, `placeholder={t("notifyEmailPlaceholder")}`, **no** `aria-label` (the label names it), `aria-invalid={emailInvalid}`, `aria-describedby={emailInvalid ? "cal-notify-email-error" : undefined}`, `cn(..., emailInvalid && "border-danger")` mirroring the title input, and `onChange` that also does `setEmailInvalid(false)`.
  - Below it, when `emailInvalid`: `<p id="cal-notify-email-error" role="alert" className="text-xs text-danger">{t("errors.invalidEmail")}</p>`.
  - Keep `type="email"`; `noValidate` on the form already prevents the browser's own bubble.

- [ ] **Step 6: Static checks**

Run (from `apps/web`): `npm run typecheck && npm run lint && npx vitest run lib/calendar`
Expected: all pass, no new warnings in `page.tsx`.

- [ ] **Step 7: Manual verification** (start the web app and API; use the `run` skill if helpful). With the browser's network tab open, for **add** and then **edit**, in **en**, then spot-check **ko** and **tl**:
  - Type `mamamamma`, save: inline message under the labelled field, field outlined red and focused, **zero** requests (no POST/PUT, no `/api/events?...` overlap GET), no banner, `clientEmail` nowhere on screen.
  - Keep typing: message disappears. Fix to `name@example.com`, save: saves.
  - Leave the field empty (and then spaces only): saves.
  - Edit an appointment that has an email, clear it, save: saves and the email is gone on reopen.
  - Title empty plus bad email: both messages show, focus lands on Title.
  - Bad email, then switch to the Note tab and back (and separately close/reopen the modal): error is gone.
  - Backstop: temporarily make the client check accept everything (or send `a@b..com` if the client regex lets it through), save: the API's 400 produces the same inline error, not the banner. Revert the temporary change.
  - Stop the API, save a valid appointment: banner shows "Failed to save appointment." (translated in ko/tl), not "Failed to fetch".

---

### Task 3 (optional, separate PR in `ilovelawyer-api`): Stop leaking the internal field name

**Files:**
- Modify: `c:\Users\Admin\Documents\GitHub\ilovelawyer-api\src\controllers\event.controller.ts:35-36,43-44` (and the Google-id variant at ~53 if it shares the schema)
- Modify: `c:\Users\Admin\Documents\GitHub\ilovelawyer-api\src\validation\event.validation.ts` (`clientEmail` / `client_email` in the three schemas)
- Test: the API repo's existing controller/validation test location, if one exists for events (check first; if none, add a small schema test beside the other `validation` tests)

**Interfaces:**
- Consumes: nothing from Tasks 1-2. It works with or without them.
- Produces: a 400 whose body is `{ message: "Enter a valid email address, like name@example.com.", code: "INVALID_EMAIL" }` when the failing Joi detail is `string.email`. Task 1's `appointmentSaveErrorKind` already accepts `code === "INVALID_EMAIL"`.

- [ ] **Step 1: Write the failing test:** posting/validating an event with `clientEmail: "mamamamma"` yields status 400, `code: "INVALID_EMAIL"`, and a message that does not contain `clientEmail`. Include a non-email failure (e.g. empty `title`) that keeps its existing message and has no `code`.
- [ ] **Step 2: Run it and see it fail** with the API's own test command.
- [ ] **Step 3: Implement.** Add `.messages({ "string.email": "Enter a valid email address, like name@example.com." })` to the six email keys; in the controller, when `error.details[0]?.type === "string.email"`, throw `new HttpError(error.message, 400, "INVALID_EMAIL")`, otherwise unchanged. Prefer a small shared helper over repeating this in create/update.
- [ ] **Step 4: Run the test and the API's event tests; expect PASS.**
- [ ] **Step 5: Re-run Task 2 Step 7's "backstop" check against this API** to confirm the code path (not the message sniff) now drives the inline error. Deploying this before or after the frontend change is safe.

---

## Self-Review

- **Spec coverage:** validate before save, inline error, `aria-invalid`, focus → Task 2 Steps 3/5 · new `errors.invalidEmail` in en/ko/tl → Task 2 Step 1 · visible label → Task 2 Steps 1/5 · map known 400s, generic fallback, add and edit flows → Task 1 classifier + Task 2 Step 4 · optional BE → Task 3 · empty email still saves → Task 1 tests, Task 2 Step 7 · no request sent → Task 2 Step 3 (runs before the overlap GET).
- **Type consistency:** `isValidNotifyEmail`, `appointmentSaveErrorKind`, `AppointmentSaveErrorKind`, `emailInvalid`, `cal-notify-email(-error)` and `INVALID_EMAIL` are spelled the same in every task.
- **Known limit:** the message sniff for `"clientEmail"` is a stopgap that depends on Joi's wording; Task 3 replaces it with a code. Only the email case is mapped, as the ticket asks, and everything else is generic by design.
