"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"

interface Notice {
  audience: "clients" | "lawyers"
  model: string
  effectiveAfter: string
  active: boolean
}

const ACK_KEY = "ilovelawyer-app:ph-ai-model-notice-acked"

/** The exact notice set a lawyer last clicked OK on, read once per mount (not on every
 * render — localStorage is synchronous but there's no reason to hit it more than once). A
 * changed set (a model added, a date passed) has a different signature, so it re-prompts. */
function ackedSignature(): string | null {
  try {
    return window.localStorage.getItem(ACK_KEY)
  } catch {
    return null
  }
}

export function PhAiModelNotice({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ["ph-ai-model-notices", "lawyers", userId],
    queryFn: () => apiFetch<{ notices: Notice[] }>("/api/users/me/ai-model-notices"),
    refetchInterval: 30_000,
  })
  const notices = data?.notices.filter((notice) => notice.audience === "lawyers")
  const signature = notices?.length ? JSON.stringify(notices) : null
  const [acked, setAcked] = useState<string | null>(() => ackedSignature())

  if (!notices?.length || !signature || signature === acked) return null

  function acknowledge() {
    try {
      window.localStorage.setItem(ACK_KEY, signature!)
    } catch {
      // Not remembered across reloads, but acknowledged for this session.
    }
    setAcked(signature)
  }

  return (
    <aside
      role="dialog"
      aria-label="AI provider notice"
      className="fixed right-4 bottom-24 z-(--z-sidebar) flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-2 rounded-xl border border-amber-500/40 bg-card px-4 py-3 text-xs text-foreground shadow-2xl print:hidden"
    >
      <strong className="text-[13px]">AI provider notice for Philippine lawyers</strong>
      <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">{notices.map((notice) => <li key={notice.model}>
        {notice.active ? `${notice.model} is enabled.` : `${notice.model} may be enabled on or after ${new Date(notice.effectiveAfter).toLocaleString()}.`}
      </li>)}</ul>
      <p className="text-muted-foreground">When an enabled DeepSeek model is used, your prompts and relevant case or document text may be sent to DeepSeek in China. <a href="/privacy" className="underline text-foreground">Read the privacy notice</a>.</p>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={acknowledge}
          className="cursor-pointer rounded-full bg-brand-navy-900 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white transition-colors hover:bg-brand-navy-800"
        >
          OK
        </button>
      </div>
    </aside>
  )
}
