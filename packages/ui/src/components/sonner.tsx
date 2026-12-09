"use client"

import { useEffect, useRef, useState } from "react"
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

/** Shows a held toast again, as the kind it was. */
function showAgain(held: ToastT) {
  // Left out: what a fresh toast doesn't take (id, jsx...) or has to get from the kind below.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, type, title, jsx, delete: deleting, promise, toasterId, ...options } = held
  const message = typeof title === "function" ? title() : title
  switch (type) {
    case "success":
      return toast.success(message, options)
    case "error":
      return toast.error(message, options)
    case "warning":
      return toast.warning(message, options)
    case "info":
      return toast.info(message, options)
    default:
      return toast(message, options)
  }
}

type AppToasterProps = ToasterProps & {
  /** While true, toasts are kept out of sight and shown, in order, once it turns false — e.g. while
   * a product tour has the screen, so nothing lands on top of its spotlight. */
  hold?: boolean
}

const Toaster = ({ hold = false, ...props }: AppToasterProps) => {
  const { resolvedTheme } = useTheme()
  const { toasts } = useSonner()
  const held = useRef<ToastT[]>([])

  // On hold: take each toast that shows up off the screen and keep it. Hold over: show them again.
  // Dismissed rather than just hidden, so a toast's own timer can't run out unseen behind the tour.
  useEffect(() => {
    if (hold) {
      const arrived = toasts.filter((t) => !t.delete)
      if (!arrived.length) return
      held.current = holdToasts(held.current, arrived)
      for (const t of arrived) toast.dismiss(t.id)
    } else if (held.current.length) {
      const waiting = held.current
      held.current = []
      for (const t of waiting) showAgain(t)
    }
  }, [hold, toasts])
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
          // Nothing shows for the frame or two between a toast arriving and being held back.
          ...(hold ? { display: "none" } : null),
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
