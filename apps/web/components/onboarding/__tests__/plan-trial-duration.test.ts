import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import en from "@/locales/en/onboarding.json";
import ko from "@/locales/ko/onboarding.json";
import { PlanStep } from "../plan-step";

const { paymentPlans } = vi.hoisted(() => ({ paymentPlans: vi.fn() }));
vi.mock("@/lib/account/payment-plans", () => ({ usePaymentPlansQuery: paymentPlans }));
vi.mock("@/components/account/plan-picker", () => ({
  PlanPicker: ({ footer }: { footer: ReactNode }) => footer,
}));

async function trialCopy(language: string, data?: { planTrialDays: number; trialEndsAt?: string }) {
  paymentPlans.mockReturnValue({ data });
  const i18n = createInstance();
  await i18n.init({ lng: language, resources: { en: { onboarding: en }, ko: { onboarding: ko } } });
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n },
    createElement(PlanStep, { trial: true, onDone: () => {} }),
  ));
}

describe("solo lawyer trial duration", () => {
  it("uses the site duration in both languages, including a one-day trial", async () => {
    expect(await trialCopy("en", { planTrialDays: 1 })).toContain("1 day of the cheapest plan");
    expect(await trialCopy("ko", { planTrialDays: 23 })).toContain("23일 동안");
  });

  it("shows the existing end date when the new trial duration differs", async () => {
    const html = await trialCopy("en", { planTrialDays: 23, trialEndsAt: "2027-06-07T12:00:00Z" });
    expect(html).toContain("2027");
    expect(html).not.toContain("23 days");
    expect(html).not.toContain(en.plan.skipTrial);
  });

  it("does not promise a duration when the API has not supplied one", async () => {
    expect(await trialCopy("en")).toContain(en.plan.skipNoteTrialPending);
  });
});
