import i18next from "i18next"
import { dateLocale } from "@/lib/i18n/date-locale"

/** Compact relative time ("5m ago", "2h ago", "3d ago" in English; "5분 전" in Korean) in the reader's
 * language — date-fns's formatDistanceToNow produces "5 minutes ago", too long for a dense list.
 * Falls back to a short date once it's more than a week old, since "12d ago" stops being useful. */
export function formatRelativeTime(isoDate: string, now: number = Date.now()): string {
  const date = new Date(isoDate)
  const diffSec = Math.round((now - date.getTime()) / 1000)
  const locale = dateLocale()

  if (diffSec < 60) return i18next.t("notifications.justNow", { ns: "common" })

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "narrow" })
  const diffMin = Math.round(diffSec / 60)
  if (diffMin < 60) return rtf.format(-diffMin, "minute")

  const diffHour = Math.round(diffMin / 60)
  if (diffHour < 24) return rtf.format(-diffHour, "hour")

  const diffDay = Math.round(diffHour / 24)
  if (diffDay < 7) return rtf.format(-diffDay, "day")

  return date.toLocaleDateString(locale, { month: "short", day: "numeric" })
}

/** Event notifications are written server-side as "<title> — <date/time>", but the API formats
 * that time in the server's own timezone (UTC), not the lawyer's — e.g. a 12:00 PM Manila
 * appointment read "4:00 AM". The link carries the exact instant (`?date=<ISO>`), so re-render
 * the time part from it in the viewer's timezone. Anything that doesn't fit that shape (other
 * types, older links without a date) is shown as stored. */
export function formatNotificationMessage(notification: { type: string; message: string; link: string | null }): string {
  const { type, message, link } = notification
  if (type !== "EVENT_REMINDER" || !link) return message

  const separator = " — "
  const cut = message.lastIndexOf(separator)
  if (cut === -1) return message

  const iso = new URLSearchParams(link.split("?")[1] ?? "").get("date")
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return message

  return `${message.slice(0, cut)}${separator}${date.toLocaleString(dateLocale(), { dateStyle: "full", timeStyle: "short" })}`
}
