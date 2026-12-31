"use client";

import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { getTenantCodeConfig } from "@/config/tenant-codes";
import i18n from "@/lib/i18n/i18n";
import { isSupportedLanguage } from "@/lib/i18n/languages";
import { getStoredLanguage, useLanguageStore } from "@/lib/store/language.store";
import type { TenantCode } from "@/lib/tenant-code/resolve-host";

export function LandingLocaleProvider({
  tenantCode,
  children,
  className = "flex flex-col min-h-screen w-full bg-background",
}: {
  tenantCode: TenantCode;
  children?: ReactNode;
  className?: string;
}) {
  const { languages, defaultLanguage } = getTenantCodeConfig(tenantCode);
  const language = useSyncExternalStore(useLanguageStore.subscribe, () => {
    const saved = getStoredLanguage();
    return isSupportedLanguage(saved) && languages.includes(saved) ? saved : defaultLanguage;
  }, () => defaultLanguage);

  // A delayed hydration boundary must still see the same language as its server render,
  // even if the application-wide i18n instance has already loaded a browser preference.
  const translations = useMemo(() => i18n.cloneInstance({ lng: language }), [language]);
  return (
    <I18nextProvider i18n={translations}>
      <div lang={language} className={className}>{children}</div>
    </I18nextProvider>
  );
}
