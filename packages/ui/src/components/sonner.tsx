"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AlertTriangle, CheckCircle2, Info, Loader2, OctagonAlert } from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, toast, useSonner, type ToastT, type ToasterProps } from "sonner"
import { holdToasts } from "@workspace/ui/lib/held-toasts"

// Wraps each lucide icon in a soft tinted chip rather than tinting the whole toast body —
// keeps the toast itself on the app's one neutral surface (--popover/--border, same as
// tooltips/dropdowns) and reserves color for the one thing that needs to signal severity.
function ToastIcon({ icon: Icon, tone }: { icon: typeof OctagonAlert; tone: "danger" | "warn" | "ok" | "muted" }) {
  const toneClasses = {
    danger: "bg-danger/12 text-danger",
    warn: "bg-warn/15 text-warn",
    ok: "bg-ok/12 text-ok",
    muted: "bg-muted text-muted-foreground",
  }[tone]

  return (
    <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${toneClasses}`}>
      <Icon className="size-3.5" aria-hidden="true" />
    </span>
  )
}

type AppToasterProps = ToasterProps & {
  /** While true, toasts are kept out of sight and shown, in order, once it turns false — e.g. while
   * a product tour has the screen, so nothing lands on top of its spotlight. */
  hold?: boolean
}

const Toaster = ({ hold = false, ...props }: AppToasterProps) => {
  const { resolvedTheme } = useTheme()
  const { toasts } = useSonner()
  const wasHeld = useRef(false)

  // Sonner 2.0.8 replays its active records when the renderer subscribes. Keep the
  // original IDs live while the renderer is unmounted so updates and dismissals still
  // work. Apply the queue limit before its passive subscription, including notifications
  // emitted in the same event as the tour's exit (useSonner delivers those later).
  useLayoutEffect(() => {
    if (hold || wasHeld.current) {
      const active = toast.getToasts().filter((t): t is ToastT => !("dismiss" in t) && t.toasterId === props.id)
      const keep = new Set(holdToasts([], active).map((t) => t.id))
      for (const t of active) if (!keep.has(t.id)) toast.dismiss(t.id)
    }
    wasHeld.current = hold
  }, [hold, toasts, props.id])
  // Bottom-right (desktop default) sits right over the composer's attach/mic controls on a
  // narrow phone screen — top-center keeps it clear of that whole bottom cluster there. Tracked
  // via matchMedia (not just a CSS position override) since sonner positions each toast with a
  // fixed-position wrapper keyed to this prop, not something a later className can relocate.
  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    const mql = window.matchMedia("(max-width: 639px)")
    setIsMobile(mql.matches)
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  if (hold) return null

  return (
    <Sonner
      theme={resolvedTheme as ToasterProps["theme"]}
      position={isMobile ? "top-center" : "bottom-right"}
      closeButton
      gap={10}
      className="toaster group"
      icons={{
        error: <ToastIcon icon={OctagonAlert} tone="danger" />,
        warning: <ToastIcon icon={AlertTriangle} tone="warn" />,
        success: <ToastIcon icon={CheckCircle2} tone="ok" />,
        info: <ToastIcon icon={Info} tone="muted" />,
        loading: <Loader2 className="size-4.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />,
      }}
      toastOptions={{
        unstyled: false,
        classNames: {
          toast:
            "rounded-2xl! border! border-border! bg-popover! shadow-[0_8px_30px_-6px_rgba(0,0,0,0.18)]! px-4! py-3.5! pr-8! gap-3! font-['Inter']! items-start!",
          title: "text-[13px]! font-medium! leading-snug! text-popover-foreground!",
          description: "text-[12px]! text-muted-foreground! mt-0.5!",
          icon: "mt-0.5!",
          closeButton:
            "size-5! bg-popover! border! border-border! text-muted-foreground! hover:text-foreground! hover:bg-card! shadow-sm!",
        },
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          // Default sonner close button hangs half off the top-left corner of the toast —
          // pulled inside to sit inline in the top-right, in line with the rest of the app's
          // dialog/tooltip close buttons.
          "--toast-close-button-start": "unset",
          "--toast-close-button-end": "8px",
          "--toast-close-button-transform": "translate(0, 8px)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
