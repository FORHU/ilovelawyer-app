"use client";

import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { getTenantCodeConfig } from "@/config/tenant-codes";
import { useLanguageStore } from "@/lib/store/language.store";
import type { TenantCode } from "@/lib/tenant-code/resolve-host";

const JUDGMENTS: Record<TenantCode, string> = {
  PH: "https://lawphil.net/judjuris/juri2013/aug2013/gr_189871_2013.html",
  UK: "https://supremecourt.uk/cases/uksc-2013-0280#judgment-details",
  KR: "https://www.law.go.kr/판례/(2011다49523)",
};

export function useCasePreparation(tenantCode: TenantCode) {
  const { languages, defaultLanguage } = getTenantCodeConfig(tenantCode);
  // The initial HTML and hydration must use the host language even before a saved preference loads.
  const language = useSyncExternalStore(useLanguageStore.subscribe, () => useLanguageStore.getState().language, () => defaultLanguage);
  const { t } = useTranslation("landing", {
    lng: languages.includes(language) ? language : defaultLanguage,
    keyPrefix: `casePreparation.${tenantCode}`,
  });
  return t;
}

export function CaseWorkflowSection({ tenantCode }: { tenantCode: TenantCode }) {
  const copy = useCasePreparation(tenantCode);
  return (
    <section id="case-workflow" aria-labelledby="case-workflow-title" tabIndex={-1} className="scroll-mt-20 bg-brand-navy-950 px-6 py-16 text-white md:px-16 md:py-20">
      <div className="mx-auto grid max-w-[1176px] gap-6 border-b border-white/20 pb-12 lg:grid-cols-2 lg:gap-16">
        <h2 id="case-workflow-title" className="font-display text-[clamp(30px,3.4vw,46px)] font-normal leading-[1.15] tracking-[-0.02em]">
          {copy("workflow")}
        </h2>
        <div className="max-w-prose space-y-4 text-base leading-relaxed text-white/85">
          <p>{copy("document")}</p>
          <p>{copy("review")}</p>
          <a href={JUDGMENTS[tenantCode]} className="inline-block rounded-sm font-medium text-brand-gold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
            {copy("source")}
          </a>
        </div>
      </div>
    </section>
  );
}
