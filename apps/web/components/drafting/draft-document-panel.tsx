"use client"

import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Loader2 } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { ErrorState } from "@/components/error-state"
import { useCaseDocumentsQuery } from "@/lib/cases/mutations"
import {
  DRAFTING_AREA_ORDER,
  filledFields,
  initialFieldValues,
  missingRequiredFields,
  useDraftingTemplatesQuery,
  useRequestDraftMutation,
  type DraftingArea,
  type DraftingTemplate,
} from "@/lib/drafting/queries"

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50"

/** Studio › Draft a document (PH lawyer features plan, feature 11): pick a template by area of law,
 * fill what the case doesn't already give, choose the documents to draw on, and send. The draft is
 * written in the case chat (a new consultation), where its document card appears as it does today;
 * `onDrafted` opens that consultation so the lawyer watches it arrive. */
export function DraftDocumentPanel({ caseId, onDrafted }: { caseId: string; onDrafted: (consultationId: string) => void }) {
  const { t, i18n } = useTranslation("case-portfolio")
  const templatesQuery = useDraftingTemplatesQuery(caseId)
  const documentsQuery = useCaseDocumentsQuery(caseId)
  const requestDraft = useRequestDraftMutation(caseId)
  const templates = useMemo(() => templatesQuery.data?.templates ?? [], [templatesQuery.data])
  const areas = DRAFTING_AREA_ORDER.filter((area) => templates.some((tpl) => tpl.area === area))
  const [area, setArea] = useState<DraftingArea | null>(null)
  const activeArea = area ?? areas[0] ?? null
  const [selected, setSelected] = useState<DraftingTemplate | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [documentIds, setDocumentIds] = useState<string[] | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const readyDocuments = (documentsQuery.data ?? []).filter((doc) => doc.ragStatus === "READY")
  const chosenDocuments = documentIds ?? readyDocuments.map((doc) => doc.id)

  function pick(template: DraftingTemplate) {
    setSelected(template)
    setValues(initialFieldValues(template, templatesQuery.data?.caseValues ?? {}))
    setShowMissing(false)
  }

  function toggleDocument(id: string) {
    setDocumentIds(chosenDocuments.includes(id) ? chosenDocuments.filter((d) => d !== id) : [...chosenDocuments, id])
  }

  const missing = selected ? missingRequiredFields(selected, values) : []

  function submit() {
    if (!selected) return
    if (missing.length) {
      setShowMissing(true)
      return
    }
    requestDraft.mutate(
      {
        templateKey: selected.key,
        fields: filledFields(values),
        documentIds: chosenDocuments,
        uiLanguage: ["en", "tl", "ko"].includes(i18n.language) ? i18n.language : undefined,
      },
      { onSuccess: ({ consultationId }) => onDrafted(consultationId) }
    )
  }

  if (templatesQuery.isLoading) {
    return (
      <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        {t("drafting.loading")}
      </p>
    )
  }
  if (templatesQuery.isError) {
    return <ErrorState message={t("drafting.loadError")} retryLabel={t("drafting.retry")} onRetry={() => templatesQuery.refetch()} />
  }
  if (!templates.length) return <p className="text-[13px] text-muted-foreground">{t("drafting.none")}</p>

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted-foreground">{t("drafting.intro")}</p>

      <div role="tablist" aria-label={t("drafting.areasLabel")} className="flex flex-wrap gap-1.5">
        {areas.map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            aria-selected={a === activeArea}
            onClick={() => setArea(a)}
            className={`rounded-full px-3 py-1 text-[12px] ${a === activeArea ? "bg-foreground font-semibold text-background" : "border border-border bg-background text-foreground hover:bg-muted"}`}
          >
            {t(`drafting.areas.${a}`)}
          </button>
        ))}
      </div>

      <ul className="flex flex-col gap-1.5" aria-label={t("drafting.templatesLabel")}>
        {templates
          .filter((tpl) => tpl.area === activeArea)
          .map((tpl) => (
            <li key={tpl.key}>
              <button
                type="button"
                aria-pressed={selected?.key === tpl.key}
                onClick={() => pick(tpl)}
                className={`w-full rounded-lg border px-3 py-2 text-left ${selected?.key === tpl.key ? "border-brand-gold bg-brand-gold/10" : "border-border bg-background hover:bg-muted"}`}
              >
                <span className="block text-[13px] font-semibold text-foreground">{t(`drafting.templates.${tpl.key}`)}</span>
                <span className="text-[12px] text-muted-foreground">{t(tpl.kind === "FORM" ? "drafting.kindForm" : "drafting.kindPleading")}</span>
              </button>
            </li>
          ))}
      </ul>

      {selected && (
        <form
          className="flex flex-col gap-3 rounded-xl border border-border bg-background p-3"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <p className="text-[13px] font-semibold text-foreground">{t("drafting.formHeading", { name: t(`drafting.templates.${selected.key}`) })}</p>
          {selected.fields.map((field) => {
            const id = `draft-field-${field.name}`
            const invalid = showMissing && missing.includes(field.name)
            return (
              <div key={field.name} className="flex flex-col gap-1">
                <label htmlFor={id} className="text-[12px] font-medium text-foreground">
                  {t(`drafting.fields.${field.name}`)}
                  {field.required ? " *" : ""}
                  {field.caseField && <span className="ml-1 font-normal text-muted-foreground">{t("drafting.fromCase")}</span>}
                </label>
                {field.multiline ? (
                  <textarea
                    id={id}
                    rows={3}
                    value={values[field.name] ?? ""}
                    aria-invalid={invalid}
                    onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
                    className={inputClass}
                  />
                ) : (
                  <input
                    id={id}
                    value={values[field.name] ?? ""}
                    aria-invalid={invalid}
                    onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
                    className={inputClass}
                  />
                )}
                {invalid && <p className="text-[11px] text-red-600 dark:text-red-400">{t("drafting.required")}</p>}
              </div>
            )
          })}

          {readyDocuments.length > 0 && (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-[12px] font-medium text-foreground">{t("drafting.documentsLabel")}</legend>
              {readyDocuments.map((doc) => (
                <label key={doc.id} className="flex items-center gap-2 text-[13px] text-foreground">
                  <input type="checkbox" checked={chosenDocuments.includes(doc.id)} onChange={() => toggleDocument(doc.id)} />
                  <span className="truncate">{doc.name}</span>
                </label>
              ))}
            </fieldset>
          )}

          {requestDraft.isError && <p className="text-[12px] text-red-600 dark:text-red-400">{t("drafting.sendError")}</p>}
          <Button type="submit" variant="accent" className="h-10" disabled={requestDraft.isPending}>
            {requestDraft.isPending ? t("drafting.sending") : t("drafting.submit")}
          </Button>
          <p className="text-[11px] text-muted-foreground">{t("drafting.reviewNote")}</p>
        </form>
      )}
    </div>
  )
}
