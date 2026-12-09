"use client";

import Link from "next/link";
import { LawyerAddendumLink } from "@/components/account/lawyer-addendum";
import { useTranslation } from "react-i18next";
import { PageShell } from "@/components/page-shell";
import { Logo } from "@/components/logo";
import { LegalPageBackButton } from "@/components/legal-page-back-button";
import { useTenantCodeHint } from "@/components/tenant-code-provider";
import { privacyNoticeFor } from "@/config/privacy";

// Public (outside (protected)), so a lawyer can read it before signing up. The notice is the host's
// own (config/privacy), or "being prepared" — never another site's text.
export default function PrivacyPage() {
  const { t } = useTranslation("term");
  const notice = privacyNoticeFor(useTenantCodeHint());
  const sections = notice?.sections ?? [{ title: t("privacyPage.preparingTitle"), paragraphs: [t("privacyPage.preparingBody")] }];

  return (
    <PageShell className="bg-gradient-to-b from-slate-100 via-slate-300 to-[#3d4763] dark:from-background dark:via-muted dark:to-brand-navy-950">
      <main className="mx-auto max-w-5xl px-4 pb-20 pt-12 sm:px-6 sm:pt-20">
        <div className="mb-8 flex flex-col items-start gap-1">
          <Link href="/" aria-label="ilovelawyer" className="inline-block">
            <Logo forBackground="current" size={28} className="text-foreground" />
          </Link>
          <LegalPageBackButton />
        </div>
        <article className="overflow-hidden rounded-2xl bg-card shadow-2xl ring-1 ring-border">
          <div className="px-6 pb-4 pt-10 sm:px-14 sm:pt-12">
            <p className="border-b border-border pb-2 text-xs font-medium uppercase tracking-[2px] text-primary/70">
              {t("legalGovernanceModule")}
            </p>
            <h1 className="mt-6 font-['Libre_Caslon_Text'] text-4xl font-normal tracking-[-0.6px] text-primary sm:text-5xl">
              {t("footerLinks.privacyPolicy")}
            </h1>
            <p className="mt-3 text-sm italic text-muted-foreground">{notice?.effectiveDate ?? t("privacyPage.comingSoon")}</p>
          </div>

          {sections.map((section) => (
            <section key={section.title} className="border-t border-border px-6 py-10 sm:px-14">
              <h2 className="font-['Libre_Caslon_Text'] text-xl font-normal text-primary">{section.title}</h2>
              <div className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
                {section.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}

          <nav className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-6 py-6 text-xs text-muted-foreground sm:px-14">
            <LawyerAddendumLink />
            <Link href="/terms" className="hover:text-foreground">
              {t("footerLinks.termsOfService")}
            </Link>
            <Link href="/privacy" className="font-semibold text-foreground">
              {t("footerLinks.privacyPolicy")}
            </Link>
          </nav>
        </article>
      </main>
    </PageShell>
  );
}
