"use client"

import { useState } from "react"
import { Building2, Pencil, Plus, User } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useTranslation } from "react-i18next"
import {
  useArchiveSavedPrompt,
  useSavedPromptsQuery,
  useUpdateSavedPrompt,
  type SavedPrompt,
} from "@/lib/saved-prompts/queries"
import { SavedPromptDialog } from "./saved-prompt-dialog"

/**
 * The lawyer's own and their firm's saved prompts, with what each may do to them: the author
 * edits, shares, unshares and archives their own; a firm owner or admin also edits, removes from
 * the firm and archives the firm's (the API's SavedPromptSvc.canEdit). A firm starts with none.
 */
export function SavedPromptsManager({ canShare, currentUserId }: { canShare: boolean; currentUserId?: string }) {
  const { t } = useTranslation("homepage")
  const query = useSavedPromptsQuery({ use: "CHAT" })
  const [editing, setEditing] = useState<SavedPrompt | null>(null)
  const [creating, setCreating] = useState(false)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">{t("savedPrompts.managerSubtitle")}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => setCreating(true)}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {t("savedPrompts.new")}
        </Button>
      </div>
      {query.isLoading && (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-2/3" />
        </div>
      )}
      {query.isError && <p className="text-sm text-destructive">{t("savedPrompts.loadError")}</p>}
      {query.data && (
        <SavedPromptRows
          prompts={query.data}
          canShare={canShare}
          currentUserId={currentUserId}
          onEdit={setEditing}
        />
      )}
      <SavedPromptDialog
        open={creating || !!editing}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false)
            setEditing(null)
          }
        }}
        prompt={editing ?? undefined}
        canShare={canShare}
        currentUserId={currentUserId}
      />
    </div>
  )
}

/** The rows, pure apart from the share and archive mutations. */
export function SavedPromptRows({
  prompts,
  canShare,
  currentUserId,
  onEdit,
}: {
  prompts: SavedPrompt[]
  canShare: boolean
  currentUserId?: string
  onEdit: (prompt: SavedPrompt) => void
}) {
  const { t } = useTranslation("homepage")
  const update = useUpdateSavedPrompt()
  const archive = useArchiveSavedPrompt()
  const [confirmArchive, setConfirmArchive] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (prompts.length === 0) return <p className="py-2 text-sm text-muted-foreground">{t("savedPrompts.managerEmpty")}</p>

  const run = (p: Promise<unknown>) =>
    p.then(
      () => setError(null),
      (e: unknown) => setError(e instanceof Error && e.message ? e.message : t("savedPrompts.saveError")),
    )

  return (
    <>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
        {prompts.map((p) => {
          const mine = p.author.id === currentUserId
          return (
            <li key={p.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  {p.scope === "FIRM" ? (
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  ) : (
                    <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <span className="truncate">{p.title}</span>
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{p.body}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {p.scope === "FIRM"
                    ? t("savedPrompts.sharedBy", { name: mine ? t("savedPrompts.you") : p.author.name ?? t("savedPrompts.someone") })
                    : t("savedPrompts.onlyYou")}
                </p>
              </div>
              {p.canEdit && (
                <div className="flex shrink-0 flex-wrap items-center gap-1">
                  <Button type="button" size="sm" variant="ghost" onClick={() => onEdit(p)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("savedPrompts.edit")}
                  </Button>
                  {p.scope === "PERSONAL" && mine && canShare && (
                    <Button type="button" size="sm" variant="ghost" disabled={update.isPending} onClick={() => void run(update.mutateAsync({ id: p.id, scope: "FIRM" }))}>
                      {t("savedPrompts.share")}
                    </Button>
                  )}
                  {p.scope === "FIRM" && (
                    <Button type="button" size="sm" variant="ghost" disabled={update.isPending} onClick={() => void run(update.mutateAsync({ id: p.id, scope: "PERSONAL" }))}>
                      {mine ? t("savedPrompts.unshare") : t("savedPrompts.removeFromFirm")}
                    </Button>
                  )}
                  {confirmArchive === p.id ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={archive.isPending}
                      onClick={() => void run(archive.mutateAsync(p.id).finally(() => setConfirmArchive(null)))}
                    >
                      {t("savedPrompts.confirmArchive")}
                    </Button>
                  ) : (
                    <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmArchive(p.id)}>
                      {t("savedPrompts.archive")}
                    </Button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
