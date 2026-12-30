"use client"

import { ArrowUpRight, Check, PencilLine, RotateCcw, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  formatEditValue,
  humanize,
  paneFieldKey,
  paneValueKey,
  useProposedEditStep,
  type ProposedEdit,
  type ProposedEditStep,
} from "@/lib/chat/proposed-edit"
import { panelTitle } from "@/lib/terminal/panel-titles"

/**
 * The confirm card under a case chat reply that offers a Terminal edit. Nothing changes until the
 * lawyer presses Apply; once applied it offers Undo, and an Open link to the pane. A refused step
 * (the item changed elsewhere since) says why and leaves the card as it was.
 */
export function ProposedEditCard({
  edit,
  consultationId,
  messageId,
  caseId,
  onOpenPane,
}: {
  edit: ProposedEdit
  consultationId: string
  messageId: string
  caseId?: string
  onOpenPane?: (panelId: string) => void
}) {
  const { t } = useTranslation("terminal")
  const step = useProposedEditStep(consultationId, messageId, caseId)
  const pane = panelTitle(t, edit.pane)
  const busy =
    step.isPending || edit.status === "applying" || edit.status === "undoing"
  const run = (next: ProposedEditStep) => {
    if (!busy) step.mutate(next)
  }
  const fieldName = (field: string) => {
    const key = paneFieldKey(edit.target, field)
    return t(`proposedEdit.fields.${key}`, { defaultValue: humanize(key) })
  }
  // In the pane's own words where it has them ("Incomplete", "High"), else the value humanized.
  const value = (field: string, v: ProposedEdit["changes"][number]["to"]) => {
    const key = paneValueKey(edit.target, field, v)
    return key
      ? t(key)
      : formatEditValue(v, t("proposedEdit.yes"), t("proposedEdit.no"))
  }
  const settled =
    edit.status === "applied" ||
    edit.status === "undone" ||
    edit.status === "dismissed"

  return (
    <section
      aria-label={t("proposedEdit.title")}
      className="mt-3 rounded-[14px] border border-brand-gold/40 bg-card text-[12px]"
      data-proposed-edit-status={edit.status}
    >
      <header className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
        <PencilLine
          className="h-3.5 w-3.5 text-brand-gold"
          aria-hidden="true"
        />
        <span className="text-[10px] font-semibold tracking-[1px] text-muted-foreground uppercase">
          {t("proposedEdit.title")} · {pane}
        </span>
      </header>

      <div className="px-3.5 py-3">
        <p className="text-foreground">
          {edit.action === "added" && edit.parentLabel
            ? t("proposedEdit.action.addedTo", {
                label: edit.label,
                parent: edit.parentLabel,
              })
            : t(`proposedEdit.action.${edit.action}`, { label: edit.label })}
        </p>
        {edit.changes.length > 0 && (
          <ul className="mt-2 space-y-1">
            {edit.changes.map((c) => (
              <li
                key={c.field}
                className="flex flex-wrap items-baseline gap-x-1.5 text-muted-foreground"
              >
                <span className="font-medium text-foreground">
                  {fieldName(c.field)}:
                </span>
                {edit.action === "edited" && (
                  <>
                    <span
                      className="line-clamp-3 break-words line-through decoration-muted-foreground/60"
                      title={value(c.field, c.from)}
                    >
                      {value(c.field, c.from)}
                    </span>
                    <span aria-label={t("proposedEdit.changesTo")}>→</span>
                  </>
                )}
                <span
                  className="line-clamp-3 break-words text-foreground"
                  title={value(c.field, c.to)}
                >
                  {value(c.field, c.to)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {edit.action === "removed" && edit.status === "proposed" && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {t("proposedEdit.restoresAll")}
          </p>
        )}

        {step.error && (
          <p role="alert" className="mt-2 text-destructive">
            {step.error.message}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {edit.status === "proposed" || edit.status === "applying" ? (
            <>
              <button
                type="button"
                onClick={() => run("apply")}
                disabled={busy}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-brand-gold px-3 text-[10px] font-semibold tracking-[1px] text-brand-gold-foreground uppercase transition-colors hover:bg-brand-gold/85 disabled:opacity-60"
              >
                <Check className="h-3 w-3" aria-hidden="true" />
                {busy ? t("proposedEdit.applying") : t("proposedEdit.apply")}
              </button>
              <button
                type="button"
                onClick={() => run("dismiss")}
                disabled={busy}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-3 text-[10px] font-semibold tracking-[1px] text-muted-foreground uppercase transition-colors hover:text-foreground disabled:opacity-60"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                {t("proposedEdit.dismiss")}
              </button>
              <span className="text-[11px] text-muted-foreground">
                {t("proposedEdit.nothingYet")}
              </span>
            </>
          ) : (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground"
            >
              {edit.status === "applied" && (
                <Check className="h-3 w-3 text-brand-gold" aria-hidden="true" />
              )}
              {t(`proposedEdit.status.${edit.status}`)}
            </span>
          )}
          {(edit.status === "applied" || edit.status === "undoing") && (
            <button
              type="button"
              onClick={() => run("undo")}
              disabled={busy}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-3 text-[10px] font-semibold tracking-[1px] text-foreground uppercase transition-colors hover:bg-muted disabled:opacity-60"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              {busy ? t("proposedEdit.undoing") : t("proposedEdit.undo")}
            </button>
          )}
          {settled && edit.status !== "dismissed" && onOpenPane && (
            <button
              type="button"
              onClick={() => onOpenPane(edit.pane)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-gold hover:underline"
            >
              {t("proposedEdit.openPane", { pane })}
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
