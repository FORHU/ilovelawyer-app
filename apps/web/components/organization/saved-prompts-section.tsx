"use client"

import { useTranslation } from "react-i18next"
import { SavedPromptsManager } from "@/components/saved-prompts/saved-prompts-manager"

/** Organization page: the firm's shared prompts (and the member's own), for every member. */
export function SavedPromptsSection({ currentUserId }: { currentUserId?: string }) {
  const { t } = useTranslation("homepage")
  return (
    <section className="rounded-2xl border border-border bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/[0.06] overflow-hidden">
      <div className="px-6 md:px-8 py-5 border-b border-border">
        <h2 className="font-['Libre_Caslon_Text',serif] text-[20px] text-foreground">{t("savedPrompts.sectionTitle")}</h2>
      </div>
      <div className="px-6 md:px-8 py-5">
        <SavedPromptsManager canShare currentUserId={currentUserId} />
      </div>
    </section>
  )
}
