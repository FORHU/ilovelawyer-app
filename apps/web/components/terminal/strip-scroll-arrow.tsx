"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"

// The ‹ › buttons at the ends of a sideways-scrolling tab strip (layout tabs, Focus pane tabs).
// Callers render them only while the strip overflows, and disable the one at an end.
export function StripScrollArrow({
  direction,
  disabled,
  label,
  onClick,
  className = "",
}: {
  direction: "left" | "right"
  disabled: boolean
  label: string
  onClick: () => void
  className?: string
}) {
  const Icon = direction === "left" ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`flex h-6 w-6 shrink-0 items-center justify-center self-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-overlay-hover ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  )
}
