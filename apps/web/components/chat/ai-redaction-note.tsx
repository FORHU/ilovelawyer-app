"use client"

import { ShieldCheck } from "lucide-react"
import { useTranslation } from "react-i18next"
import { formatRedactionCounts } from "@/lib/ai-redactions/format"
import type { RedactionCounts } from "@/lib/ai-redactions/queries"

/** "Hidden before sending to AI: 2 TIN, 1 SSS" under a chat reply, when the API hid ID numbers from
 * that turn before it reached the model. Counts only: the numbers themselves are never shown or
 * stored. Renders nothing when nothing was hidden. */
export function AiRedactionNote({ counts }: { counts?: RedactionCounts | null }) {
  const { t } = useTranslation("case-portfolio")
  const list = formatRedactionCounts(counts, (type, count) => t(`aiRedactions.types.${type}`, { count }))
  if (!list) return null
  return (
    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {t("aiRedactions.hiddenLine", { list })}
    </p>
  )
}
