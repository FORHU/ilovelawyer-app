import { describe, expect, it } from "vitest";
import { lawyerNotificationHref } from "../link";

describe("lawyerNotificationHref", () => {
  it("sends an old client-app case link to the lawyer's case", () => {
    expect(lawyerNotificationHref("/cases/case-1")).toBe("/homepage/case-portfolio/case-1");
  });

  it("sends old client-request links to the lawyer's requests, keeping the id and query", () => {
    expect(lawyerNotificationHref("/client-requests/req-1")).toBe("/homepage/client-requests/req-1");
    expect(lawyerNotificationHref("/client-requests?view=history")).toBe("/homepage/client-requests?view=history");
    expect(lawyerNotificationHref("/client-requests")).toBe("/homepage/client-requests");
  });

  it("leaves lawyer-app links and look-alikes alone", () => {
    expect(lawyerNotificationHref("/homepage/client-requests/req-1")).toBe("/homepage/client-requests/req-1");
    expect(lawyerNotificationHref("/homepage/calendar?date=2026-12-03")).toBe("/homepage/calendar?date=2026-12-03");
    expect(lawyerNotificationHref("/client-requests-archive")).toBe("/client-requests-archive");
  });
});
