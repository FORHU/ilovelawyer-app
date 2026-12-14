"use client"

import { useTranslation } from "react-i18next"
import { FaqAnswer } from "@/components/landing/faq-answer"
import type { SupportedLanguage } from "@/lib/i18n/languages"
import type { FaqContent } from "@/lib/seo/faq"

// The visible FAQ. It server-renders `content` (the site's default language, so crawlers get every
// answer in the initial HTML) and switches to a translation once the browser's display language
// is known — read from the surrounding LandingLocaleProvider.
export function FaqList({
  content,
  translations,
}: {
  content: FaqContent
  translations: Partial<Record<SupportedLanguage, FaqContent>>
}) {
  const { i18n } = useTranslation()
  const { heading, lede, items } = translations[i18n.language as SupportedLanguage] ?? content

  return (
    <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 lg:gap-20">
      <header className="lg:sticky lg:top-28 lg:self-start">
        <h2 className="font-display text-foreground text-[clamp(36px,4.6vw,60px)] font-light leading-[1] tracking-[-0.02em] text-balance">
          {heading}
        </h2>
        <p className="mt-6 text-muted-foreground text-[15px] leading-[1.65] max-w-[44ch]">{lede}</p>
      </header>

      <div className="border-t border-foreground/20">
        {items.map((item, i) => (
          <details key={i} open={i === 0} className="group border-b border-foreground/15">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-6 [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm">
              <h3 className="font-display text-foreground text-[clamp(20px,2vw,24px)] font-light leading-[1.25] tracking-[-0.01em] text-balance transition-colors duration-200 group-hover:text-brand-gold">
                {item.question}
              </h3>
              {/* Drawn plus/minus: the vertical bar collapses when open. */}
              <span
                aria-hidden
                className="relative mt-[0.55em] size-3.5 shrink-0 text-brand-gold before:absolute before:left-0 before:top-1/2 before:h-px before:w-full before:bg-current after:absolute after:left-1/2 after:top-0 after:h-full after:w-px after:bg-current after:origin-center after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.22,1,0.36,1)] group-open:after:scale-y-0"
              />
            </summary>
            <div className="pb-7 md:pr-10 max-w-[68ch]">
              <p className="text-foreground text-[16px] leading-[1.6]"><FaqAnswer answer={item.answer} /></p>
              {item.detail && <p className="mt-3 text-muted-foreground text-[15px] leading-[1.65]">{item.detail}</p>}
            </div>
          </details>
        ))}
      </div>
    </div>
  )
}
