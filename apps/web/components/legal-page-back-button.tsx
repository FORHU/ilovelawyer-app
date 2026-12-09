"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { refreshAccessToken } from "@/lib/fetch";
import { useAuthStore } from "@/lib/store/auth.store";
import { canGoBackInApp, readHistoryHints } from "@/lib/navigation/can-go-back";

/**
 * "Back" for the public legal pages (/privacy, /terms), which people reach from many places — often
 * in a new tab. Returns to the previous in-app page; with none (new tab, direct visit) goes to the
 * homepage when signed in, else the landing page. Never leaves the site.
 */
export function LegalPageBackButton() {
  const { t } = useTranslation("term");
  const router = useRouter();

  async function goBack() {
    if (canGoBackInApp(readHistoryHints())) {
      router.back();
      return;
    }
    // A fresh tab has no in-memory access token even when signed in, so check the refresh cookie.
    if (useAuthStore.getState().accessToken) {
      router.push("/homepage");
      return;
    }
    try {
      await refreshAccessToken();
      router.push("/homepage");
    } catch {
      router.push("/");
    }
  }

  return (
    <button
      type="button"
      onClick={goBack}
      className="-ml-2 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <ArrowLeft className="size-5" aria-hidden="true" />
      {t("backButton")}
    </button>
  );
}
