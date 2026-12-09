"use client"

import { useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { ConversationScope } from "@/lib/client-requests/case-conversation"
import { FileText, MessageSquare, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@workspace/ui/components/sheet"
import { cn } from "@workspace/ui/lib/utils"
import { useDateLocale } from "@/lib/i18n/date-locale"
import type { EngagementMessage } from "@/lib/client-handoff"
import { apiFetchRaw, isNotFoundError } from "@/lib/fetch"
import FilePreviewModal from "@/components/chat/file-preview-modal"
import type { MessageAttachment } from "@/components/chat/message-attachments"
import {
  useEngagementMessagesQuery,
  useMarkEngagementMessagesReadMutation,
  usePostEngagementMessageMutation,
} from "@/lib/client-requests/messages"

const MESSAGE_MAX_LENGTH = 5000
const MAX_PREVIEW_BYTES = 25 * 1024 * 1024

type SharedEvidenceCardProps = {
  attachment: NonNullable<EngagementMessage["attachment"]>
  requestId: string
  locale?: string
  label?: string
  status?: string
  onUnavailable: () => void
}

export function SharedEvidenceCard(props: SharedEvidenceCardProps) {
  const { requestId, attachment } = props
  return <SharedEvidenceCardContent key={`${requestId}:${attachment.shareId}:${attachment.availability}`} {...props} />
}

function SharedEvidenceCardContent({ attachment, requestId, locale, label, status, onUnavailable }: SharedEvidenceCardProps) {
  const { t } = useTranslation(["client-request", "homepage"])
  const [preview, setPreview] = useState<(MessageAttachment & { plainText?: string }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const inFlight = useRef<AbortController | null>(null)

  useEffect(() => () => inFlight.current?.abort(), [])
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url) }, [preview])

  async function openFile(download: boolean) {
    if (!attachment.filename || inFlight.current) return
    const controller = new AbortController()
    inFlight.current = controller
    setBusy(true)
    try {
      const path = `/api/client-requests/${requestId}/evidence/${attachment.shareId}/file`
      const options = { signal: controller.signal, redirect: "error" as const }
      const info = await apiFetchRaw(path, { ...options, method: "HEAD" })
      const mediaType = (info.headers.get("content-type") ?? "").split(";", 1)[0]?.trim().toLowerCase() ?? ""
      const safeInline = /^(?:application\/pdf|image\/(?:png|jpeg|webp|gif)|text\/plain)$/.test(mediaType)
      const size = Number(info.headers.get("content-length") ?? Infinity)
      if (!download && (!safeInline || size > MAX_PREVIEW_BYTES)) {
        toast.error(t("messages.previewUnavailable"))
        return
      }
      const response = await apiFetchRaw(`${path}${download ? "?download=1" : ""}`, options)
      const file = await response.blob()
      if (controller.signal.aborted) return
      if (!download && file.size > MAX_PREVIEW_BYTES) {
        toast.error(t("messages.previewUnavailable"))
        return
      }
      if (!download && mediaType === "text/plain") {
        const plainText = await file.text()
        if (!controller.signal.aborted) {
          setPreview({ id: attachment.shareId, name: attachment.filename, mimeType: mediaType, url: null, plainText })
        }
        return
      }
      const url = URL.createObjectURL(file)
      if (download) {
        const link = document.createElement("a")
        link.href = url
        link.download = attachment.filename
        document.body.append(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      } else {
        setPreview({ id: attachment.shareId, name: attachment.filename, mimeType: file.type, url })
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isNotFoundError(error)) {
          setUnavailable(true)
          setPreview(null)
          onUnavailable()
        }
        toast.error(t(isNotFoundError(error) ? "messages.evidenceUnavailable" : "loadError"))
      }
    } finally {
      inFlight.current = null
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card px-3 py-2">
      {label && <p className="text-[11px] text-muted-foreground">{label}</p>}
      <p className="break-words text-[13px] font-semibold">{unavailable ? t("messages.evidenceUnavailable") : attachment.filename ?? t("messages.evidenceUnavailable")}</p>
      {!unavailable && attachment.sharedBy && (
        <p className="text-[11px] text-muted-foreground">{t("messages.sharedBy", {
          name: attachment.sharedBy.name, date: new Date(attachment.sharedAt).toLocaleDateString(locale),
        })}</p>
      )}
      {!unavailable && status && <p className="text-xs text-muted-foreground" role="status">{status}</p>}
      {!unavailable && attachment.availability === "available" && (
        <div className="mt-1 flex flex-wrap gap-2">
          {attachment.actions.includes("open") && (
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void openFile(false)}>{t("messages.previewFile")}</Button>
          )}
          {attachment.actions.includes("download") && (
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void openFile(true)}>{t("homepage:attachment.download")}</Button>
          )}
        </div>
      )}
      {preview && attachment.availability === "available" && <FilePreviewModal attachment={preview} plainText={preview.plainText} onClose={() => setPreview(null)} hideFileLinks />}
    </div>
  )
}

function MessageBubble({ message, locale, onUnavailable, inWorkspace }: {
  message: EngagementMessage; locale: string | undefined; onUnavailable: () => void; inWorkspace?: boolean
}) {
  const { t } = useTranslation("client-request")
  const mine = message.author.side === "LAWYER"
  const when = new Date(message.createdAt).toLocaleString(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
  // Before the client hires them, the API leaves out who the client is (no id, no name).
  const client = message.author.id ? `${message.author.name} · ${t("messages.client")}` : t("messages.client")
  return (
    <li className={cn("flex max-w-[85%] flex-col gap-1", mine ? "self-end items-end" : "self-start items-start")}>
      <span className="text-[11px] text-muted-foreground">
        {mine ? t("messages.you") : client} · {when}
      </span>
      {message.body && (
        <p
          className={cn(
            "whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed",
            mine ? "bg-foreground text-background" : "bg-muted text-foreground",
            inWorkspace && (mine
              ? "rounded-tr-sm bg-brand-gold/15 text-foreground dark:bg-[#343126]"
              : "rounded-tl-sm dark:bg-[#2b2b29]")
          )}
        >
          {message.body}
        </p>
      )}
      {message.document && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2">
          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-foreground">{message.document.filename}</p>
            <p className="text-[11px] text-muted-foreground">
              {t("messages.sharedBy", {
                name: message.document.submittedBy.name,
                date: new Date(message.document.submittedAt).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }),
              })}
            </p>
          </div>
        </div>
      )}
      {message.attachment && <SharedEvidenceCard attachment={message.attachment} requestId={message.requestId} locale={locale} onUnavailable={onUnavailable} />}
    </li>
  )
}

/**
 * The lawyer's thread with the client (FORHU/ilovelawyer-app#887, ilovelawyer-api#517): a Messages
 * button with the unread count, opening a right-side drawer with the participants, the thread
 * (documents the client shared show who shared them and when) and a composer. Opening it, or a new
 * message arriving while it's open, marks the thread read. Since phase 5b it opens when the lawyer
 * joins (`beforeHire`: the client isn't named, and a hint asks them not to share contact details).
 * Read-only once the engagement is closed (`closed`) or their claim has ended (`ended`).
 */
interface EngagementMessagesProps {
  requestId: string
  /** Who the client is; left out before hire, when they aren't named. */
  clientName?: string
  closed?: boolean
  ended?: boolean
  beforeHire?: boolean
  workspace?: { scope: ConversationScope; caseName: string; launcher: HTMLElement }
}

export function EngagementMessages(props: EngagementMessagesProps) {
  const key = props.workspace ? JSON.stringify([props.requestId, props.workspace.scope]) : undefined
  return <EngagementThread key={key} {...props} />
}

function EngagementThread({
  requestId, clientName, closed = false, ended = false, beforeHire = false, workspace,
}: EngagementMessagesProps) {
  const { t } = useTranslation("client-request")
  const locale = useDateLocale()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const thread = useEngagementMessagesQuery(requestId, true, open, workspace?.scope)
  const post = usePostEngagementMessageMutation(requestId, workspace?.scope)
  const { mutate: markRead, isPending: marking } = useMarkEngagementMessagesReadMutation(requestId, workspace?.scope)
  const endRef = useRef<HTMLDivElement>(null)

  const launcherRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const drawerId = useId()
  const attemptedRead = useRef<number | undefined>(undefined)
  useEffect(() => { if (open) closeRef.current?.focus() }, [open])

  function closeDrawer() {
    setOpen(false)
    launcherRef.current?.focus()
  }

  const unread = thread.data?.unread ?? 0
  const messages = thread.data?.data ?? []

  // Reading the drawer reads the thread: on opening, and whenever something new arrives while open.
  useEffect(() => {
    if (!open) attemptedRead.current = undefined
    if (!open || !unread || marking) return
    if (workspace && (!thread.isSuccess || attemptedRead.current === thread.dataUpdatedAt)) return
    attemptedRead.current = thread.dataUpdatedAt
    markRead()
  }, [open, unread, marking, markRead, workspace, thread.isSuccess, thread.dataUpdatedAt])

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end" })
  }, [open, messages.length])

  function send(e: React.FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || post.isPending || closed || ended || (workspace && !thread.isSuccess)) return
    post.mutate(body, {
      onSuccess: () => setDraft(""),
      onError: (err) => toast.error(err instanceof Error ? err.message : t("loadError")),
    })
  }

  const unreadBadge = unread > 0 && (
    <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-semibold text-white" aria-label={t("messages.unread", { count: unread })}>
      {unread}
    </span>
  )

  const content = <>
    <div className={cn("min-h-0 flex-1 overflow-y-auto", workspace ? "overscroll-contain px-4 py-3" : "px-5 py-4")}>
      {thread.isLoading ? (
        <p className="text-[13px] text-muted-foreground">{t("messages.loading")}</p>
      ) : thread.isError ? (
        <p className="text-[13px] text-red-600">{t("loadError")}</p>
      ) : messages.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          {clientName ? t("messages.empty", { client: clientName }) : t("messages.emptyBeforeHire")}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} locale={locale} onUnavailable={() => void thread.refetch()} inWorkspace={!!workspace} />
          ))}
        </ul>
      )}
      <div ref={endRef} />
    </div>

    <div className="border-t border-border px-5 py-4">
      {closed || ended ? (
        <p className="text-[12px] text-muted-foreground">{t(ended ? "messages.ended" : "messages.closed")}</p>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-2">
          {workspace && <label htmlFor={`${drawerId}-draft`} className="break-words text-xs font-semibold">{t("messages.recipient", { client: clientName })}</label>}
          {beforeHire && <p className="text-[12px] text-muted-foreground">{t("messages.contactHint")}</p>}
          <textarea
            id={`${drawerId}-draft`}
            value={draft}
            disabled={post.isPending}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e)
            }}
            maxLength={MESSAGE_MAX_LENGTH}
            rows={3}
            placeholder={t("messages.placeholder")}
            aria-label={workspace ? undefined : t("messages.placeholder")}
            className="w-full resize-none rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-foreground"
          />
          <Button type="submit" variant="accent" className="self-end" isPending={post.isPending} disabled={!draft.trim() || (!!workspace && !thread.isSuccess)}>
            {t(workspace ? "messages.sendToClient" : "messages.send")}
          </Button>
        </form>
      )}
    </div>
  </>

  if (workspace) {
    return <>
      {createPortal(
        <button type="button" ref={launcherRef} aria-expanded={open} aria-controls={open ? drawerId : undefined}
          onClick={() => open ? closeDrawer() : setOpen(true)}
          className="-mt-1 mb-2 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-brand-gold/50 bg-brand-gold/10 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-brand-gold/20 focus-visible:ring-2 focus-visible:ring-brand-gold">
          <MessageSquare className="size-3.5" aria-hidden="true" />{t("messages.caseLauncher")}{unreadBadge}
        </button>, workspace.launcher)}
      {open && <section id={drawerId} role="dialog" aria-labelledby={`${drawerId}-title`}
        onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); closeDrawer() } }}
        className="absolute right-2 top-2 bottom-[min(7rem,15%)] z-20 flex w-[345px] max-w-[calc(100%-1rem)] flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl dark:border-[#48453d] dark:bg-[#1a1a19]">
        <header className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="break-words text-[11px] text-muted-foreground">{t("messages.caseLauncher")} · {workspace.caseName}</p>
            <h2 id={`${drawerId}-title`} className="break-words text-base font-semibold">{clientName}</h2>
          </div>
          <button type="button" ref={closeRef} onClick={closeDrawer} aria-label={t("messages.closeDrawer")} className="rounded-md p-1 text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-brand-gold"><X className="size-4" /></button>
        </header>
        {content}
      </section>}
    </>
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} className="relative">
        <MessageSquare className="size-4" aria-hidden="true" />{t("messages.open")}{unreadBadge}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b border-border px-5 py-4">
            <SheetTitle>{t("messages.title")}</SheetTitle>
            <SheetDescription>
              {clientName ? t("messages.participants", { client: clientName }) : t("messages.participantsBeforeHire")}
            </SheetDescription>
          </SheetHeader>
          {content}
        </SheetContent>
      </Sheet>
    </>
  )
}
