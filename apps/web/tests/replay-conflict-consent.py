"""Synthetic Chromium replay of #1118 against a local Next dev server.

Run `pnpm --filter web dev`, then `python apps/web/tests/replay-conflict-consent.py`.
Requires Python Playwright and its Chromium (`python -m playwright install chromium`).
Set PORT or CHROMIUM_EXECUTABLE to override the defaults; SCREENSHOTS saves the waiting states.
"""

import json
import os
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


REQUEST = "/api/client-requests/fixture1118"
LOCALES = Path(__file__).resolve().parents[1] / "locales"
SITE = f"http://kr.localhost:{os.getenv('PORT', '3002')}"


def labels(language):
    def direct(lang):
        return json.loads((LOCALES / lang / "client-request.json").read_text("utf8"))["direct"]
    return {**direct("en"), **direct(language)}


class Fixture:
    def __init__(self, consent):
        self.consent = consent
        self.generation = "generation-1"
        self.status = "CLAIMED"
        self.outcome = None
        self.approvals = []
        self.releases = []
        self.detail_reads = 0
        self.fail_parties = False
        self.refuse = False
        self.connected = False
        self.poll = None
        self.packets = []

    def detail(self):
        detail = {
            "id": "fixture1118", "workflow": "KR_DIRECT", "status": self.status,
            "claim": {"byMe": True, "outcome": self.outcome},
            "approvalConsented": self.consent == "VALID", "engagement": None, "brief": None,
        }
        if self.generation and self.consent != "MISSING":
            detail["approvalConsentState"] = {
                "mode": "SCOPED_V1", "generationId": self.generation, "status": self.consent,
            }
        return detail

    def packet(self, data):
        self.packets.append(data)
        if self.poll:
            route, self.poll = self.poll, None
            self.reply(route, self.packets.pop(0))

    def update(self, consent, generation):
        self.consent, self.generation = consent, generation
        self.packet('42' + json.dumps(["client-request:updated", {
            "requestId": "fixture1118", "status": "CLAIMED", "updatedAt": "2026-01-01T00:00:00Z",
        }]))

    @staticmethod
    def reply(route, data, status=200):
        text = isinstance(data, str)
        route.fulfill(status=status, content_type="text/plain" if text else "application/json",
                      body=data if text else json.dumps(data), headers={
                          "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Credentials": "true",
                          "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "*",
                      })

    def handle(self, route):
        req = route.request
        url = urlsplit(req.url)
        path = url.path
        if req.method == "OPTIONS":
            return self.reply(route, "", 204)
        if path == "/socket.io/":
            # Socket.IO over Engine.IO polling. The held GET delivers an event to the real app listener.
            if "sid" not in parse_qs(url.query):
                return self.reply(route, '0{"sid":"synthetic","upgrades":[],"pingInterval":60000,"pingTimeout":60000}')
            if req.method == "POST":
                if (req.post_data or "").startswith("40"):
                    self.packet('40{"sid":"lawyer"}')
                    self.connected = True
                return self.reply(route, "ok")
            if self.packets:
                return self.reply(route, self.packets.pop(0))
            self.poll = route
            return
        if not path.startswith("/api/"):
            return route.continue_() if url.netloc == urlsplit(SITE).netloc else route.abort()
        if path == REQUEST:
            self.detail_reads += 1
            return self.reply(route, self.detail())
        if path == REQUEST + "/parties":
            if self.fail_parties:
                return self.reply(route, {"message": "Synthetic parties error"}, 503)
            return self.reply(route, {"parties": [{"name": "Synthetic Party"}]})
        if path == REQUEST + "/approve" and req.method == "POST":
            self.approvals.append(req.post_data_json)
            if self.refuse:
                self.consent = "STALE"
                return self.reply(route, {"code": "CONSULTATION_SCOPE_STALE"}, 409)
            self.status = "ENGAGED"
            self.outcome = "ENGAGED"
            return self.reply(route, self.detail())
        if path == REQUEST + "/release" and req.method == "POST":
            self.releases.append(req.post_data_json)
            self.status = "ROUTED"
            self.outcome = "RELEASED"
            return self.reply(route, {})
        responses = {
            "/api/auth/refresh": {"accessToken": "synthetic"},
            "/api/users/me": {"id": "lawyer", "email": "lawyer@example.test", "name": "Synthetic Lawyer",
                              "approvalStatus": "ACTIVE", "planGate": "OPEN", "setupCompletedAt": "2026-01-01",
                              "tenant": {"code": "KR"}},
            "/api/organizations": [{"id": "org", "name": "Synthetic Firm", "slug": "synthetic",
                                    "tenant": {"code": "KR"}, "role": "MEMBER", "isPersonal": False}],
            "/api/organizations/invites/me": None,
            "/api/organizations/portfolio": {"own": True, "role": "OWNER", "tenant": {"code": "KR"}, "copies": []},
            "/api/client-requests": {"total": 0, "data": []},
        }
        if path in responses:
            return self.reply(route, responses[path])
        if "tour/" in path:
            return self.reply(route, {"status": "COMPLETED", "doneSteps": []})
        if "notifications" in path:
            return self.reply(route, {"count": 0, "notifications": []})
        return self.reply(route, {"message": "Unconfigured fixture route"}, 404)


def replay(browser, scenario, language):
    legacy = scenario in ("release", "legacy-live")
    f = Fixture("MISSING" if legacy else "STALE" if scenario == "renew" else "VALID")
    if legacy:
        f.generation = None
    f.fail_parties = scenario == "upfront"
    ctx = browser.new_context()
    ctx.add_init_script(f"localStorage.setItem('displayLanguage', '{language}')")
    ctx.route("**/*", f.handle)
    page = ctx.new_page()
    text = labels(language)
    button = lambda key: page.get_by_role("button", name=text[key], exact=True)
    box = page.get_by_role("checkbox", name=text["consent"], exact=True)
    approve = button("approve")

    def waiting(key):
        expect(page.get_by_role("status").filter(has_text=text[key])).to_be_visible()
        expect(approve).to_have_accessible_description(text[key])
        expect(approve).to_be_disabled()
        expect(box).to_have_count(0)
        expect(button("conflict")).to_be_enabled()
        if directory := os.getenv("SCREENSHOTS"):
            Path(directory).mkdir(parents=True, exist_ok=True)
            page.locator("main").screenshot(path=Path(directory) / f"{language}-{scenario}-{key}.png")

    def acknowledge():
        expect(page.get_by_role("status").filter(has_text=text["waitingForConsent"])).to_have_count(0)
        expect(page.get_by_role("status").filter(has_text=text["waitingForUpdatedConsent"])).to_have_count(0)
        expect(box).to_be_enabled()
        expect(box).not_to_be_checked()
        expect(approve).to_be_disabled()
        box.check()
        expect(approve).to_be_enabled()

    try:
        page.goto(SITE + "/homepage/client-requests/fixture1118", wait_until="domcontentloaded")
        expect(approve).to_be_visible(timeout=90000)
        if scenario == "release":
            waiting("waitingForConsent")
            button("conflict").click()
            with page.expect_request(lambda req: req.url.endswith(REQUEST + "/release")):
                button("release").click()
            expect(page.get_by_role("heading", name=text["stages"]["ended"])).to_be_visible()
            assert f.releases == [{"reason": "CONFLICT"}] and not f.approvals
        elif scenario == "upfront":
            expect(box).to_be_disabled()
            expect(approve).to_be_disabled()
            expect(page.get_by_text(text["namesError"])).to_be_visible()
            f.fail_parties = False
            page.get_by_role("alert").get_by_role("button").click()
            acknowledge()
        elif scenario in ("legacy-live", "scoped-live"):
            if legacy:
                waiting("waitingForConsent")
                updates = [("VALID", None), ("MISSING", None), ("VALID", None)]
            else:
                acknowledge()
                updates = [("VALID", "replacement"), ("STALE", "replacement"), ("VALID", "renewed")]
            # No navigation or refresh clicks in this flow. Every transition needs a detail GET.
            for consent, generation in updates:
                reads = f.detail_reads
                assert f.connected
                f.update(consent, generation)
                if consent == "VALID":
                    acknowledge()
                else:
                    waiting("waitingForConsent" if legacy else "waitingForUpdatedConsent")
                assert f.detail_reads > reads
        else:
            waiting("waitingForUpdatedConsent")
            f.consent, f.generation = "VALID", "renewed"
            button("refresh").click()
            acknowledge()
            f.refuse = True
            approve.click()
            waiting("waitingForUpdatedConsent")
            assert f.approvals == [{"noConflict": True, "expectedGenerationId": "renewed"}]
            f.refuse, f.consent, f.generation = False, "VALID", "replacement"
            button("refresh").click()
            acknowledge()
            approve.click()
            expect(page.get_by_role("heading", name=text["stages"]["approved"])).to_be_visible()
            assert f.approvals[-1] == {"noConflict": True, "expectedGenerationId": "replacement"}
        print(f"PASS {language} {scenario}", flush=True)
    finally:
        if f.poll:
            f.poll.abort()
        ctx.unroute_all(behavior="ignoreErrors")
        ctx.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"))
        for scenario, language in [("release", "en"), ("renew", "ko"), ("legacy-live", "en"),
                                   ("scoped-live", "ko"), ("upfront", "en")]:
            replay(browser, scenario, language)
        browser.close()
