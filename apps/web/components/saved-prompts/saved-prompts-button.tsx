"use client"

import { useMemo, useState } from "react"
import { BookMarked } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import { useTranslation } from "react-i18next"
import { filterSavedPrompts, useSavedPromptsQuery, type SavedPrompt } from "@/lib/saved-prompts/queries"
import { SavedPromptList } from "./saved-prompt-list"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog"
import { SavedPromptsManager } from "./saved-prompts-manager"

/**
 * Composer button that opens the lawyer's own and their firm's saved prompts. Picking one puts
 * its text in the message box for the lawyer to edit and send: nothing is sent on a pick.
 */
export function SavedPromptsButton({
  disabled,
  onPick,
  className,
  canShare,
  currentUserId,
}: {
  disabled?: boolean
  onPick: (prompt: SavedPrompt) => void
  className?: string
  canShare: boolean
  currentUserId?: string
}) {
  const { t } = useTranslation("homepage")
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  // Fetched only once the picker has been opened, so a chat that never uses it costs nothing.
  const [wanted, setWanted] = useState(false)
  const [managing, setManaging] = useState(false)
  const prompts = useSavedPromptsQuery({ use: "CHAT" }, wanted)
  const shown = useMemo(() => filterSavedPrompts(prompts.data ?? [], query), [prompts.data, query])

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setWanted(true)
        else setQuery("")
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label={t("savedPrompts.open")}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted dark:hover:bg-overlay-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50 ${className ?? ""}`}
            >
              <BookMarked className="h-4 w-4" aria-hidden="true" />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{t("savedPrompts.open")}</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" side="top" className="w-80 p-0">
        <div className="border-b border-border p-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("savedPrompts.search")}
            aria-label={t("savedPrompts.search")}
            className="w-full rounded-md bg-muted px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
            autoFocus
          />
        </div>
        <SavedPromptList
          prompts={shown}
          loading={prompts.isLoading}
          error={prompts.isError}
          query={query}
          onPick={(p) => {
            onPick(p)
            setOpen(false)
            setQuery("")
          }}
        />
        <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
          <p className="text-[11px] text-muted-foreground">{t("savedPrompts.hint")}</p>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              setManaging(true)
            }}
            className="shrink-0 text-[11px] font-medium text-foreground underline-offset-2 hover:underline"
          >
            {t("savedPrompts.manage")}
          </button>
        </div>
      </PopoverContent>
      <Dialog open={managing} onOpenChange={setManaging}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("savedPrompts.sectionTitle")}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[70vh] overflow-y-auto">
            <SavedPromptsManager canShare={canShare} currentUserId={currentUserId} />
          </div>
        </DialogContent>
      </Dialog>
    </Popover>
  )
}
