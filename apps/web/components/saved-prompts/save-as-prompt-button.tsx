"use client"

import { useState } from "react"
import { BookmarkPlus } from "lucide-react"
import { useTranslation } from "react-i18next"
import { SavedPromptDialog } from "./saved-prompt-dialog"

/** "Save as prompt" under a message the lawyer sent: opens the save form with its text. */
export function SaveAsPromptButton({
  text,
  canShare,
  currentUserId,
}: {
  text: string
  canShare: boolean
  currentUserId?: string
}) {
  const { t } = useTranslation("homepage")
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
      >
        <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
        {t("savedPrompts.saveAsPrompt")}
      </button>
      {open && (
        <SavedPromptDialog open={open} onOpenChange={setOpen} initialBody={text} canShare={canShare} currentUserId={currentUserId} />
      )}
    </>
  )
}
