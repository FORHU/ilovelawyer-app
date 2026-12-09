"use client"

import { useEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"

interface Notice {
  audience: "clients" | "lawyers"
  model: string
  effectiveAfter: string
  active: boolean
}

export function PhAiModelNotice({ userId }: { userId: string }) {
  const { data } = useQuery({
    queryKey: ["ph-ai-model-notices", "lawyers", userId],
    queryFn: () => apiFetch<{ notices: Notice[] }>("/api/users/me/ai-model-notices"),
    refetchInterval: 30_000,
  })
  const notices = data?.notices.filter((notice) => notice.audience === "lawyers")
  const ref = useRef<HTMLElement>(null)

  // GlobalHeader is `fixed top-0`, so anything in normal flow starts at viewport y=0 with its
  // first 64px covered by it. Pin this notice just below the header instead, and publish its
  // own rendered height here so every page that offsets content to clear the header (pt-16,
  // top-16, ...) can clear this notice too, in one place, instead of each hardcoding a second
  // gap on top of the one this already occupies. Resets to 0px whenever there's no notice.
  useEffect(() => {
    const el = ref.current
    if (!el) {
      document.documentElement.style.setProperty("--ph-notice-h", "0px")
      return
    }
    // offsetHeight (border-box), not ResizeObserver's own contentRect (content-box only) —
    // this has px-4 py-2 padding and a border-b that contentRect would leave uncounted,
    // undercounting by exactly that much and letting fixed panels below clip its tail end.
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty("--ph-notice-h", `${el.offsetHeight}px`)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
      document.documentElement.style.setProperty("--ph-notice-h", "0px")
    }
  }, [notices?.length])

  if (!notices?.length) return null
  return <aside ref={ref} aria-label="AI provider notice" className="fixed top-16 inset-x-0 z-30 border-b bg-amber-50 px-4 py-2 text-sm text-slate-900 print:hidden">
    <strong>AI provider notice for Philippine lawyers</strong>
    <ul>{notices.map((notice) => <li key={notice.model}>
      {notice.active ? `${notice.model} is enabled.` : `${notice.model} may be enabled on or after ${new Date(notice.effectiveAfter).toLocaleString()}.`}
    </li>)}</ul>
    <p>When an enabled DeepSeek model is used, your prompts and relevant case or document text may be sent to DeepSeek in China. <a href="/privacy" className="underline">Read the privacy notice</a>.</p>
  </aside>
}
