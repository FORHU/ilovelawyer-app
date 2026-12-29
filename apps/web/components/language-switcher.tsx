"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown, Globe } from "lucide-react"
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from "@/lib/i18n/languages"
import { useLanguageStore } from "@/lib/store/language.store"
import { useTenantLanguages } from "@/lib/i18n/use-tenant-languages"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import { useTranslation } from "react-i18next"

/**
 * Display Language switcher. Styling is intentionally minimal (inherits
 * currentColor/text sizing from wherever it's placed) so it can be dropped
 * into either header without fighting that header's own theme.
 *
 * `variant="inline"` renders the option list in normal document flow below
 * the trigger (pushing whatever comes after it down) instead of floating it
 * as an absolutely-positioned popover — used in the mobile drawer, where an
 * absolute popover has no safe side to overflow toward.
 */
export function LanguageSwitcher({
  align = "right",
  variant = "dropdown",
  collapseLabel = false,
}: {
  align?: "left" | "right"
  variant?: "dropdown" | "inline"
  /** Below xl (1280px) show only the globe and chevron, the name of the language hidden (the
   * tooltip and aria-label still say what it is). The desktop header passes it to save room. */
  collapseLabel?: boolean
}) {
  const language = useLanguageStore((state) => state.language)
  const setLanguage = useLanguageStore((state) => state.setLanguage)
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const languages = useTenantLanguages()
  const { t } = useTranslation("common")

  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [isOpen])

  // Nothing to switch between (the UK site is English-only).
  if (languages.length <= 1) return null

  const optionButtonClass = (lang: (typeof SUPPORTED_LANGUAGES)[number], inline: boolean) =>
    `block w-full text-left text-[10px] tracking-[1px] uppercase transition-colors ${
      inline ? "py-1.5" : "px-4 py-2.5"
    } ${
      language === lang
        ? `text-black dark:text-foreground font-bold ${inline ? "" : "bg-black/5 dark:bg-overlay-hover"}`
        : `text-black/60 dark:text-muted-foreground hover:text-black dark:hover:text-foreground ${
            inline ? "" : "hover:bg-black/5 dark:hover:bg-overlay-hover"
          }`
    }`

  const trigger = (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          // Never wraps ("한국 / 어" in the header). In the header, Korean drops the Latin uppercase +
          // letter-spacing, which pulls Hangul apart; the mobile drawer (inline) keeps its look.
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap ${
            variant === "dropdown" && language === "ko" ? "text-[11px] tracking-normal normal-case" : "text-[10px] tracking-[1px] uppercase"
          } opacity-60 hover:opacity-100 transition-opacity cursor-pointer`}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-label={t("languageSwitcher.label")}
        >
          <Globe className="w-4 h-4" aria-hidden="true" />
          <span className={collapseLabel ? "hidden xl:inline" : undefined}>{LANGUAGE_LABELS[language]}</span>
          <ChevronDown
            className={`w-3 h-3 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      </TooltipTrigger>
      <TooltipContent>{t("languageSwitcher.label")}</TooltipContent>
    </Tooltip>
  )

  if (variant === "inline") {
    return (
      <div className="w-full" ref={menuRef}>
        {trigger}

        {isOpen && (
          <div role="menu" className="mt-2 flex flex-col gap-1">
            {languages.map((lang) => (
              <button
                key={lang}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLanguage(lang)
                  setIsOpen(false)
                }}
                className={optionButtonClass(lang, true)}
              >
                {LANGUAGE_LABELS[lang]}
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="relative" ref={menuRef}>
      {trigger}

      {isOpen && (
        <div
          role="menu"
          className={`absolute top-full mt-3 w-32 bg-white dark:bg-card border border-black/10 dark:border-border rounded-sm shadow-xl py-1 z-(--z-modal) ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          {languages.map((lang) => (
            <button
              key={lang}
              type="button"
              role="menuitem"
              onClick={() => {
                setLanguage(lang)
                setIsOpen(false)
              }}
              className={optionButtonClass(lang, false)}
            >
              {LANGUAGE_LABELS[lang]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
