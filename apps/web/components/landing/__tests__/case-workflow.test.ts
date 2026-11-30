import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useTranslation } from "react-i18next";
import { LandingLocaleProvider } from "../landing-locale-provider";
import { CaseWorkflowSection } from "../case-workflow-section";

function NavCopy() {
  const { t } = useTranslation("landing");
  return createElement("span", null, t("navbar.links.capabilities"));
}

const examples = [
  ["PH", "Prepare a case with Philippine sources", "gr_189871_2013.html", "en", "Capabilities"],
  ["UK", "Review a contract clause against a UK judgment", "uksc-2013-0280#judgment-details", "en", "Capabilities"],
  ["KR", "사건 자료 정리와 판례 검토", "2011다49523", "ko", "기능"],
] as const;

describe("lawyer case-preparation examples", () => {
  it.each(examples)("renders the %s example and its local judgment in the initial HTML", (tenantCode, heading, source, language, navLabel) => {
    const html = renderToStaticMarkup(createElement(LandingLocaleProvider, { tenantCode },
      createElement(NavCopy), createElement(CaseWorkflowSection, { tenantCode }),
    ));
    expect(html).toContain(`lang="${language}"`);
    expect(html).toContain(`<span>${navLabel}</span>`);
    expect(html).toContain('id="case-workflow"');
    expect(html).toContain(heading);
    expect(html.match(/href="([^"]+)"/)?.[1]).toContain(source);
    expect(html).not.toContain("casePreparation.");
  });
});
