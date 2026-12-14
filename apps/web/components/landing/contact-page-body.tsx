"use client";

import { useTranslation } from "react-i18next";
import { CONTACT_EMAIL, ContactForm } from "@/components/landing/contact-form";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold";

/** The /contact page between the navbar and footer, in the visitor's display language. */
export function ContactPageBody() {
  const { t } = useTranslation("landing");
  return (
    <main
      id="contact-main"
      className="mx-auto grid w-[calc(100%-2.5rem)] max-w-280 flex-1 items-start gap-8 py-9 leading-[1.65] md:w-[calc(100%-4rem)] md:pt-14 md:pb-16 min-[60rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] min-[60rem]:gap-16 min-[60rem]:pt-19"
    >
      <div>
        <h1 className="max-w-[14ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
          {t("contact.heading")}
        </h1>
        <p className="mt-5 max-w-[48ch] text-foreground/75 md:text-lg md:leading-[1.65]">{t("contact.intro")}</p>
        <p className="mt-6 text-sm text-foreground/75">
          {t("contact.emailInstead")}{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={`rounded-sm font-semibold text-foreground underline underline-offset-4 ${FOCUS}`}>
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
      <ContactForm />
    </main>
  );
}
