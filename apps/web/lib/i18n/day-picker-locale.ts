import { useTranslation } from "react-i18next"
import { ko } from "react-day-picker/locale"
import type { Locale } from "react-day-picker"

/** react-day-picker's locale for the display language. Its Korean locale carries Korean month
 * captions, weekday names and screen-reader labels ("이전 달로 이동", "오늘, …, 선택됨"); without
 * one the picker falls back to US English on the Korean site. English keeps the default. */
export function dayPickerLocaleFor(language: string | undefined): Locale | undefined {
  return language?.startsWith("ko") ? ko : undefined
}

export function useDayPickerLocale(): Locale | undefined {
  const { i18n } = useTranslation()
  return dayPickerLocaleFor(i18n.language)
}
