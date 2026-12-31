"use client"

import { useState } from "react"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { useTranslation } from "react-i18next"
import {
  SAVED_PROMPT_BODY_MAX,
  SAVED_PROMPT_TITLE_MAX,
  suggestedPromptTitle,
  useCreateSavedPrompt,
  useUpdateSavedPrompt,
  type SavedPrompt,
  type SavedPromptScope,
} from "@/lib/saved-prompts/queries"

/**
 * Save a new prompt (from a message the lawyer sent, or from scratch) or edit one. `canShare`
 * shows the "share with my firm" box: false in a personal workspace, where there is no firm.
 * Sharing an existing prompt is the author's call, so the box is hidden when editing someone
 * else's firm prompt.
 */
export function SavedPromptDialog({
  open,
  onOpenChange,
  initialBody,
  prompt,
  canShare,
  currentUserId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialBody?: string
  prompt?: SavedPrompt
  canShare: boolean
  currentUserId?: string
}) {
  const { t } = useTranslation("homepage")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {prompt ? t("savedPrompts.editTitle") : t("savedPrompts.saveTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("savedPrompts.saveDescription")}
          </DialogDescription>
        </DialogHeader>
        {/* Mounted per opening, so each one starts from the prompt or message it was opened for. */}
        {open && (
          <SavedPromptForm
            key={prompt?.id ?? "new"}
            prompt={prompt}
            initialBody={initialBody}
            canShare={canShare}
            currentUserId={currentUserId}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function SavedPromptForm({
  prompt,
  initialBody,
  canShare,
  currentUserId,
  onDone,
}: {
  prompt?: SavedPrompt
  initialBody?: string
  canShare: boolean
  currentUserId?: string
  onDone: () => void
}) {
  const { t } = useTranslation("homepage")
  const create = useCreateSavedPrompt()
  const update = useUpdateSavedPrompt()
  const startBody = (prompt?.body ?? initialBody ?? "").slice(
    0,
    SAVED_PROMPT_BODY_MAX
  )
  const [title, setTitle] = useState(
    () =>
      prompt?.title ??
      suggestedPromptTitle(startBody).slice(0, SAVED_PROMPT_TITLE_MAX)
  )
  const [body, setBody] = useState(startBody)
  const [shared, setShared] = useState(prompt?.scope === "FIRM")
  const [error, setError] = useState<string | null>(null)

  const isAuthor = !prompt || prompt.author.id === currentUserId
  const showShare = canShare && isAuthor
  const pending = create.isPending || update.isPending
  const valid = title.trim().length > 0 && body.trim().length > 0

  const submit = async () => {
    if (!valid || pending) return
    setError(null)
    const scope: SavedPromptScope =
      showShare && shared
        ? "FIRM"
        : prompt && !showShare
          ? prompt.scope
          : "PERSONAL"
    try {
      if (prompt)
        await update.mutateAsync({
          id: prompt.id,
          title: title.trim(),
          body,
          scope,
        })
      else
        await create.mutateAsync({
          title: title.trim(),
          body,
          scope,
          use: "CHAT",
        })
      onDone()
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : t("savedPrompts.saveError")
      )
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
        {t("savedPrompts.nameLabel")}
        <Input
          value={title}
          maxLength={SAVED_PROMPT_TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
        {t("savedPrompts.textLabel")}
        <textarea
          value={body}
          maxLength={SAVED_PROMPT_BODY_MAX}
          onChange={(e) => setBody(e.target.value)}
          rows={7}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        />
        <span className="text-xs font-normal text-muted-foreground">
          {t("savedPrompts.textHint", {
            count: body.length,
            max: SAVED_PROMPT_BODY_MAX,
          })}
        </span>
      </label>
      {showShare && (
        <label className="flex items-start gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={shared}
            onChange={(e) => setShared(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            {t("savedPrompts.shareLabel")}
            <span className="block text-xs text-muted-foreground">
              {t("savedPrompts.shareHint")}
            </span>
          </span>
        </label>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          onClick={onDone}
          disabled={pending}
        >
          {t("savedPrompts.cancel")}
        </Button>
        <Button type="submit" variant="accent" disabled={!valid || pending}>
          {pending ? t("savedPrompts.saving") : t("savedPrompts.save")}
        </Button>
      </DialogFooter>
    </form>
  )
}
