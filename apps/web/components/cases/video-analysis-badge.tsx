"use client"

import { useState } from "react"
import { AlertCircle, Clapperboard, Clock, Loader2, PauseCircle, RotateCcw } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import LegalMarkdown from "@/components/library/legal-markdown"
import type { UserDocument } from "@/lib/cases/mutations"
import { lastVideoStage, useRetryVideoAnalysis, useVideoAnalysis, viewOf } from "@/lib/cases/video-analysis"

const CHIP = "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase"

/** A video's analysis, beside its indexing badge: progress while the parts are read, why it's
 * waiting, or (once done) a button that opens the analysis. Shows nothing for a document that
 * isn't a video, or a video that is transcribed only. */
export function VideoAnalysisBadge({ doc }: { doc: UserDocument }) {
  const { t } = useTranslation("case-portfolio")
  const [open, setOpen] = useState(false)
  const { data } = useVideoAnalysis(doc.caseId, doc)
  const view = viewOf(data, lastVideoStage(doc.id))
  const retry = useRetryVideoAnalysis(doc.caseId, doc.id)

  if (view.kind === "hidden") return null

  if (view.kind === "failed") {
    const { icon, label, hint, tone } = describe(view, t)
    return (
      <span className="inline-flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className={`${CHIP} ${tone}`}>
              {icon}
              {label}
            </span>
          </TooltipTrigger>
          <TooltipContent>{retry.isError ? t("detail.videoRetryError", { defaultValue: "Couldn't start the analysis again. Try again in a moment." }) : hint}</TooltipContent>
        </Tooltip>
        <button
          type="button"
          disabled={retry.isPending}
          onClick={(e) => {
            e.stopPropagation()
            retry.mutate()
          }}
          className={`${CHIP} bg-muted text-foreground hover:bg-muted/70 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30`}
        >
          {retry.isPending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-3 w-3" aria-hidden="true" />}
          {t("detail.videoRetry", { defaultValue: "Try again" })}
        </button>
      </span>
    )
  }

  if (view.kind === "done") {
    return (
      <>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setOpen(true)
              }}
              className={`${CHIP} bg-brand-gold/10 text-brand-gold hover:bg-brand-gold/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30`}
            >
              <Clapperboard className="h-3 w-3" aria-hidden="true" />
              {t("detail.videoAnalyzed", { defaultValue: "Video analysed" })}
            </button>
          </TooltipTrigger>
          <TooltipContent>{t("detail.videoAnalyzedHint", { defaultValue: "Chat can answer about what this video shows. Open the analysis." })}</TooltipContent>
        </Tooltip>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
            <DialogTitle>{t("detail.videoAnalysisTitle", { defaultValue: "Video analysis: {{name}}", name: doc.name })}</DialogTitle>
            <DialogDescription>
              {t("detail.videoAnalysisNote", {
                defaultValue: "Written by AI from the video's picture and sound. It may be imperfect: check each moment against the video.",
              })}
            </DialogDescription>
            {data?.analysis ? (
              <div className="text-sm text-foreground">
                <LegalMarkdown content={data.analysis} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t("detail.videoAnalysisLoading", { defaultValue: "Loading the analysis…" })}</p>
            )}
          </DialogContent>
        </Dialog>
      </>
    )
  }

  const { icon, label, hint, tone } = describe(view, t)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={`${CHIP} ${tone}`}>
          {icon}
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  )
}

function describe(view: Exclude<ReturnType<typeof viewOf>, { kind: "hidden" } | { kind: "done" }>, t: (key: string, options: Record<string, unknown>) => string) {
  const muted = "bg-muted text-muted-foreground"
  const spinner = <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
  switch (view.kind) {
    case "queued":
      return {
        icon: <Clock className="h-3 w-3" aria-hidden="true" />,
        label: t("detail.videoQueued", { defaultValue: "Video analysis queued" }),
        hint: t("detail.videoQueuedHint", { defaultValue: "Chat can already search the transcript. The video's analysis starts soon." }),
        tone: muted,
      }
    case "running":
      return {
        icon: spinner,
        label: t("detail.videoRunning", { defaultValue: "Analysing video {{done}}/{{total}}", done: view.done, total: view.total }),
        hint: t("detail.videoRunningHint", { defaultValue: "Each part is added for chat as it finishes. The whole-video analysis comes last." }),
        tone: muted,
      }
    case "final":
      return {
        icon: spinner,
        label: t("detail.videoFinal", { defaultValue: "Writing video analysis" }),
        hint: t("detail.videoFinalHint", { defaultValue: "Every part is read. The analysis of the whole video is being written." }),
        tone: muted,
      }
    case "waiting":
      return {
        icon: <Clock className="h-3 w-3" aria-hidden="true" />,
        label: t("detail.videoWaiting", { defaultValue: "Video analysis retrying" }),
        hint: t("detail.videoWaitingHint", { defaultValue: "Part of the analysis didn't finish. It will try again shortly." }),
        tone: muted,
      }
    case "held":
      return {
        icon: <PauseCircle className="h-3 w-3" aria-hidden="true" />,
        label: t("detail.videoHeld", { defaultValue: "Video analysis waiting" }),
        hint:
          view.reason === "consent"
            ? t("detail.videoHeldConsent", { defaultValue: "AI processing is switched off in your account settings. Turn it on to analyse this video." })
            : view.reason === "big"
              ? t("detail.videoHeldBig", { defaultValue: "This video is over about an hour, so it waits until an admin allows long videos." })
              : t("detail.videoHeldLimit", { defaultValue: "This month's video analysis limit is reached. It continues next month." }),
        tone: "bg-amber-500/10 text-amber-700 dark:bg-amber-400/10 dark:text-amber-400",
      }
    case "failed":
      return {
        icon: <AlertCircle className="h-3 w-3" aria-hidden="true" />,
        label: t("detail.videoFailed", { defaultValue: "Video analysis failed" }),
        hint: t("detail.videoFailedHint", { defaultValue: "Chat can still search the transcript. Press Try again to run the analysis again." }),
        tone: "bg-red-500/10 text-red-600 dark:bg-red-400/10 dark:text-red-400",
      }
  }
}
