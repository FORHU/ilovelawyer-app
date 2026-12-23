"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { accountAiAllowanceKey } from "@/lib/account/ai-allowance";
import { unlimitedAiCountdown } from "@/lib/user/invited-trial";

/** How often the countdown is redrawn while the menu is open. */
const TICK_MS = 30 * 1000;

/**
 * The profile menu's AI balance for an invited lawyer: no limit until their trial ends
 * (`unlimitedUntil`), so no meter. More than a day out it gives the date; in the last 24 hours it
 * warns, with the time left and the exact time it ends. Once that's passed it says so and fetches
 * the allowance again, which then shows what applies now.
 */
export function UnlimitedAiBalance({ unlimitedUntil }: { unlimitedUntil: string }) {
  const { t, i18n } = useTranslation("common");
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const countdown = unlimitedAiCountdown(unlimitedUntil, now);
  useEffect(() => {
    if (countdown.state === "ended") void queryClient.invalidateQueries({ queryKey: accountAiAllowanceKey });
  }, [countdown.state, queryClient]);

  const ends = new Date(unlimitedUntil);
  const time = ends.toLocaleTimeString(i18n.language, { hour: "numeric", minute: "2-digit" });
  let label: string;
  if (countdown.state === "ended") label = t("userMenu.aiUnlimitedEnded");
  else if (countdown.state === "running") label = t("userMenu.aiUnlimitedUntil", { date: ends.toLocaleDateString(i18n.language, { year: "numeric", month: "long", day: "numeric" }) });
  else if ("hours" in countdown) label = t("userMenu.aiUnlimitedEndsInHours", { hours: countdown.hours, time });
  else label = t("userMenu.aiUnlimitedEndsInMinutes", { minutes: countdown.minutes, time });

  return (
    <div className="px-4 py-2.5 border-b border-border">
      <p className="text-[10px] uppercase tracking-[1px] text-muted-foreground">{t("userMenu.aiBalanceLabel")}</p>
      <p
        role={countdown.state === "ending" ? "status" : undefined}
        className={`mt-1 text-[11px] ${countdown.state === "running" ? "text-foreground" : "font-medium text-amber-600 dark:text-amber-400"}`}
      >
        {label}
      </p>
    </div>
  );
}
