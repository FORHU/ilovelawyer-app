"use client";

import { useRef, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/fetch";
import { useTranslation } from "react-i18next";
import { useDateLocale } from "@/lib/i18n/date-locale";

export function PrivacyComplaintForm({ site }: { site: "UK" | "PH" }) {
  const { t } = useTranslation("profile");
  const locale = useDateLocale();
  const [message, setMessage] = useState("");
  const [receipt, setReceipt] = useState<{ id: string; dueAt: string | null } | null>(null);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const submission = useRef<{ requestId: string; message: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (busy.current || !text) return;
    busy.current = true;
    setSending(true);
    setFailed(false);
    try {
      // A lost response can be retried without opening a second ticket.
      if (submission.current?.message !== text) submission.current = { requestId: crypto.randomUUID(), message: text };
      const result = await apiFetch<{ id: string; dueAt: string | null }>("/api/users/me/privacy-complaints", {
        method: "POST", body: JSON.stringify(submission.current),
      });
      setReceipt({ id: result.id, dueAt: result.dueAt });
      submission.current = null;
      setMessage("");
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 border-b px-6 py-5 md:px-8 text-sm">
      <h2 className="text-[15px] font-semibold">{site === "UK" ? t("privacyComplaint.uk") : t("privacyComplaint.ph")}</h2>
      {receipt ? (
        <p role="status">
          {t("privacyComplaint.receipt")} <span className="break-all">{receipt.id}</span>
          {site === "UK" && receipt.dueAt && <> {t("privacyComplaint.dueBy", { date: new Date(receipt.dueAt).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) })}</>}
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col items-start gap-3">
          {site === "UK" && <p>{t("privacyComplaint.deadline")}</p>}
          <label className="flex w-full flex-col gap-1">{t("privacyComplaint.label")}
            <textarea className="w-full rounded-md border border-border bg-background p-2" rows={4} maxLength={4000} required disabled={sending} value={message} onChange={(event) => setMessage(event.target.value)} />
          </label>
          {failed && <p role="alert">{t("privacyComplaint.failed")}</p>}
          <button className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50" type="submit" disabled={sending || !message.trim()}>{sending ? t("privacyComplaint.sending") : t("privacyComplaint.send")}</button>
        </form>
      )}
    </section>
  );
}
