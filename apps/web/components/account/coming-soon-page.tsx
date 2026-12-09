"use client"

import { useTranslation } from "react-i18next"
import { PageShell } from "@/components/page-shell"

export function ComingSoonPage() {
  const { t } = useTranslation("common")
  return (
    <PageShell>
      <main className="mx-auto px-6 py-20">
        <h1 className="font-display text-3xl">{t("userMenu.comingSoon")}</h1>
      </main>
    </PageShell>
  )
}
