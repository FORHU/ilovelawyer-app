"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input, RequiredMark } from "@workspace/ui/components/input";
import { apiFetch } from "@/lib/fetch";
import { contactSubjectKey } from "@/lib/landing/contact-topic";

export const CONTACT_EMAIL = "ilovelawyer@forhu.ai";

// The API's limits (ilovelawyer-api/src/validation/contact.validation.ts), so the browser stops a
// message the server would refuse.
const LIMITS = { name: 120, email: 254, firm: 160, subject: 160, message: 5000 } as const;

type Fields = { name: string; email: string; firm: string; subject: string; message: string; website: string };
const EMPTY: Fields = { name: "", email: "", firm: "", subject: "", message: "", website: "" };

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold";
const LABEL = "text-sm font-semibold";

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: (id: string) => ReactNode }) {
  const { t } = useTranslation("landing");
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={LABEL}>
        {label}
        {required ? <RequiredMark srLabel={t("contact.form.required")} /> : hint && <span className="ml-1.5 font-normal text-muted-foreground">{hint}</span>}
      </label>
      {children(id)}
    </div>
  );
}

/** The lawyer site's contact form. Posts to the API, which emails it to the ilovelawyer inbox. */
export function ContactForm() {
  const { t } = useTranslation("landing");
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const sending = status.kind === "sending";

  // Read after mount, so the server's render and the first client render match. Never overwrites
  // a subject already typed.
  useEffect(() => {
    const key = contactSubjectKey(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is only readable after mount
    if (key) setFields((current) => (current.subject ? current : { ...current, subject: t(key) }));
  }, [t]);

  const set = (key: keyof Fields) => (event: { target: { value: string } }) =>
    setFields((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    setStatus({ kind: "sending" });
    try {
      await apiFetch("/api/contact", {
        method: "POST",
        body: JSON.stringify(fields),
        skipAuthRefresh: true,
      });
      setFields(EMPTY);
      setStatus({ kind: "sent" });
    } catch (err) {
      const httpStatus = (err as { status?: number }).status;
      setStatus({
        kind: "error",
        message: httpStatus === 429 ? t("contact.form.tooMany") : t("contact.form.failed"),
      });
    }
  };

  if (status.kind === "sent") {
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-card p-6 md:p-8">
        <CheckCircle2 aria-hidden className="size-8 text-emerald-600" />
        <div>
          <h2 className="text-xl font-semibold">{t("contact.sent.heading")}</h2>
          <p className="mt-2 max-w-[52ch] text-foreground/75">{t("contact.sent.body")}</p>
        </div>
        <button
          type="button"
          onClick={() => setStatus({ kind: "idle" })}
          className={`inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold hover:bg-muted ${FOCUS}`}
        >
          {t("contact.sent.another")}
        </button>
      </div>
    );
  }

  const textareaClass =
    "w-full min-h-40 resize-y rounded-xl border border-border bg-transparent px-3 py-2.5 text-base outline-none transition-colors hover:border-foreground/30 focus:border-foreground focus:ring-2 focus:ring-foreground/5 sm:text-sm";

  return (
    <form onSubmit={submit} className="relative flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 md:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("contact.form.name")} required>
          {(id) => <Input id={id} name="name" autoComplete="name" required maxLength={LIMITS.name} value={fields.name} onChange={set("name")} disabled={sending} />}
        </Field>
        <Field label={t("contact.form.email")} required>
          {(id) => (
            <Input id={id} name="email" type="email" autoComplete="email" required maxLength={LIMITS.email} value={fields.email} onChange={set("email")} disabled={sending} />
          )}
        </Field>
      </div>
      <Field label={t("contact.form.firm")} hint={t("contact.form.optional")}>
        {(id) => <Input id={id} name="firm" autoComplete="organization" maxLength={LIMITS.firm} value={fields.firm} onChange={set("firm")} disabled={sending} />}
      </Field>
      <Field label={t("contact.form.subject")} required>
        {(id) => <Input id={id} name="subject" required maxLength={LIMITS.subject} value={fields.subject} onChange={set("subject")} disabled={sending} />}
      </Field>
      <Field label={t("contact.form.message")} required>
        {(id) => (
          <textarea
            id={id}
            name="message"
            required
            maxLength={LIMITS.message}
            value={fields.message}
            onChange={set("message")}
            disabled={sending}
            className={textareaClass}
          />
        )}
      </Field>

      {/* Honeypot: hidden from people and screen readers; a bot that fills it is dropped by the API. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set("website")} />
        </label>
      </div>

      <p className="text-sm text-muted-foreground">{t("contact.form.privacy")}</p>

      {status.kind === "error" && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {status.message}{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={`font-semibold underline underline-offset-4 ${FOCUS}`}>
            {CONTACT_EMAIL}
          </a>
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={sending}
          aria-busy={sending || undefined}
          className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-gold px-7 font-semibold text-brand-gold-foreground transition-colors hover:bg-brand-gold/85 disabled:opacity-60 sm:w-auto ${FOCUS}`}
        >
          <Mail aria-hidden className="size-4" />
          {sending ? t("contact.form.sending") : t("contact.form.send")}
        </button>
      </div>
    </form>
  );
}
