"use client"

import { Building2, User } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { SavedPrompt } from "@/lib/saved-prompts/queries"

/**
 * The list inside the chat's saved-prompts picker (PH lawyer features plan, feature 15). Pure, so
 * it renders in a test without the query client: the button owns fetching and the search box.
 */
export function SavedPromptList({
  prompts,
  loading,
  error,
  query,
  onPick,
}: {
  prompts: SavedPrompt[]
  loading: boolean
  error: boolean
  query: string
  onPick: (prompt: SavedPrompt) => void
}) {
  const { t } = useTranslation("homepage")

  if (loading) return <p className="px-3 py-4 text-xs text-muted-foreground">{t("savedPrompts.loading")}</p>
  if (error) return <p className="px-3 py-4 text-xs text-destructive">{t("savedPrompts.loadError")}</p>
  if (prompts.length === 0) {
    return (
      <p className="px-3 py-4 text-xs text-muted-foreground">
        {query.trim() ? t("savedPrompts.noMatch") : t("savedPrompts.empty")}
      </p>
    )
  }

  return (
    <ul className="max-h-72 overflow-y-auto py-1" role="listbox" aria-label={t("savedPrompts.title")}>
      {prompts.map((p) => (
        <li key={p.id} role="option" aria-selected={false}>
          <button
            type="button"
            onClick={() => onPick(p)}
            className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
              {p.scope === "FIRM" ? (
                <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t("savedPrompts.firm")} />
              ) : (
                <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t("savedPrompts.personal")} />
              )}
              <span className="truncate">{p.title}</span>
            </span>
            <span className="line-clamp-2 text-xs text-muted-foreground">{p.body}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
