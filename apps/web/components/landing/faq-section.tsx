import { buildFaqJsonLd, type FaqContent, type FaqItem } from "@/lib/seo/faq"
import { FaqList } from "@/components/landing/faq-list"
import type { SupportedLanguage } from "@/lib/i18n/languages"

// The section and its JSON-LD render on the server: every answer must be in the initial HTML for
// crawlers and AI fetchers (most don't run JS), so both use the site's default language.
// <details> keeps collapsed answers in the DOM and gives native keyboard + screen-reader
// behaviour. The first item renders open so the page's headline answer is visible without a
// click. `translations` lets the visible list follow the visitor's display language.
export function FaqSection({
  items,
  heading = "Frequently asked questions",
  lede = "Short, direct answers about what ilovelawyer is, how it checks its citations, and where it applies.",
  translations = {},
}: {
  items: FaqItem[]
  heading?: string
  lede?: string
  translations?: Partial<Record<SupportedLanguage, FaqContent>>
}) {
  return (
    <section id="faq" className="bg-background border-t border-border py-24 md:py-32 px-6 md:px-16 scroll-mt-20">
      {/* Safe: built only from the hardcoded FAQ data in lib/seo/faq.ts. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildFaqJsonLd(items)) }} />
      <FaqList content={{ heading, lede, items }} translations={translations} />
    </section>
  )
}
