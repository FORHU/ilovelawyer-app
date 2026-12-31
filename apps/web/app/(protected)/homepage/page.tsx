"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { PageShell } from "@/components/page-shell";
import ConsultationChat from "@/components/chat/consultation-chat";
import { ApplicationReminderBanner } from "@/components/account/application-reminder-banner";
import { siteVariantKey } from "@/lib/i18n/site-variant-key";
import { useAuthStore } from "@/lib/store/auth.store";

export default function AiConsultationPage() {
  const { t, i18n } = useTranslation("homepage");
  const user = useAuthStore((s) => s.user);
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode);
  const firstName = user?.name?.split(" ")[0] ?? user?.username;

  // Fallback pool ConsultationChat draws a random handful from whenever the user has no
  // consultation history yet to suggest from instead (see suggestedPrompts in
  // consultation-chat.tsx) — kept as a list rather than a fixed four so the empty state doesn't
  // show the exact same pills to every first-time user every time. Follows the language picked in
  // the switcher, not the site's: the UK, KR and default (PH) practice wording lives in the
  // `emptyState.prompts` / `prompts_UK` / `prompts_KR` keys of each language's homepage.json.
  const prompts = useMemo(
    () => t(siteVariantKey("homepage", "emptyState.prompts", tenantCode ?? "PH"), { returnObjects: true }) as string[],
    // i18n.language is a dependency so the pills re-draw in the new language on a switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, i18n.language, tenantCode],
  );

  return (
    <PageShell className="h-screen overflow-hidden">
      <ApplicationReminderBanner />
      <ConsultationChat
        basePath="/homepage"
        enableFileChips
        emptyStateHeading={firstName ? t("emptyState.greeting", { name: firstName }) : undefined}
        emptyStateHeroImage="/consultation/hero-2.jpg"
        emptyStatePrompts={Array.isArray(prompts) ? prompts : []}
      />
    </PageShell>
  );
}
