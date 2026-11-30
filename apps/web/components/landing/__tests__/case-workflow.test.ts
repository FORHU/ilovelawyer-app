import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import "@/lib/i18n/i18n";
import { CaseWorkflowSection } from "../case-workflow-section";

const examples = [
  ["PH", "Prepare a case with Philippine sources", "gr_189871_2013.html"],
  ["UK", "Review a contract clause against a UK judgment", "uksc-2013-0280#judgment-details"],
  ["KR", "사건 자료 정리와 판례 검토", "2011다49523"],
] as const;

describe("lawyer case-preparation examples", () => {
  it.each(examples)("renders the %s example and its local judgment in the initial HTML", (tenantCode, heading, source) => {
    const html = renderToStaticMarkup(createElement(CaseWorkflowSection, { tenantCode }));
    expect(html).toContain('id="case-workflow"');
    expect(html).toContain(heading);
    expect(html.match(/href="([^"]+)"/)?.[1]).toContain(source);
    expect(html).not.toContain("casePreparation.");
  });
});
