import type { Metadata } from "next";
import { headers } from "next/headers";
import { LandingNavbar } from "@/components/landing/navbar";
import { ScrollSmootherProvider } from "@/components/landing/scroll-smoother-provider";
import { NeutralLandingSplash } from "@/components/landing/neutral-splash";
import { CapabilitiesSection } from "@/components/landing/capabilities-section";
import { LandingLocaleProvider } from "@/components/landing/landing-locale-provider";
import { CaseWorkflowSection } from "@/components/landing/case-workflow-section";
import { HeroSectionBase } from "@/components/landing/hero-section-base";
import { FirmQuoteSectionBase } from "@/components/landing/firm-quote-section-base";
import { TerminalShowcaseSectionBase } from "@/components/landing/terminal-showcase-section-base";
import { ConsultationSectionBase } from "@/components/landing/consultation-section-base";
import { FirmsSectionBase } from "@/components/landing/firms-section-base";
import { FooterSectionBase } from "@/components/landing/footer-section-base";
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint";
import { getRequestOrigin } from "@/lib/tenant-code/get-request-origin";
import { getTenantCodeConfig } from "@/config/tenant-codes";
import { hostForTenantCode, protocolForHost } from "@/lib/tenant-code/resolve-host";
import type { TenantCode } from "@/lib/tenant-code/resolve-host";
import { FaqSection } from "@/components/landing/faq-section";
import { BRAND_ORIGIN, brandJsonLd } from "@/lib/seo/brand";
import { getFaqHeading, getFaqItems, getFaqLede } from "@/lib/seo/faq";

// The testimonial section is switched off until there are real client quotes to show (the UK
// one is still a placeholder). Flip to true to bring it back on both tenants.
const SHOW_TESTIMONIALS = false;

// Tenant-branching SEO copy for generateMetadata (title/description/OG/Twitter) below —
// hardcoded here rather than routed through i18next since metadata is generated server-side
// before any client-side language state exists (<html lang="en"> is already hardcoded, no
// cookie/header carries the in-app language choice to the server).
const TENANT_SEO: Record<TenantCode, { title: string; description: string }> = {
  UK: {
    title: "AI legal research & case preparation for UK solicitors | ilovelawyer",
    description: "AI legal research and a Legal Terminal for UK solicitors: compare a contract clause with a UK Supreme Court judgment and record the differences before drafting advice.",
  },
  PH: {
    title: "AI legal research & case preparation for Philippine lawyers | ilovelawyer",
    description: "AI legal research and a Legal Terminal for Philippine lawyers: organise a case timeline, read a Supreme Court decision and check which facts still need evidence.",
  },
  KR: {
    title: "변호사를 위한 AI 법률 리서치와 사건 관리 | ilovelawyer 코리아",
    description: "변호사를 위한 AI 법률 리서치와 리걸 터미널. 임대차 사건 예시로 사건 일지를 정리하고, 대법원 판결문 원문에서 가압류와 주택 양도의 순서를 대조해 보세요.",
  },
};

// ISO 3166-1 alpha-2, per schema.org's `areaServed` convention — not the tenant code itself
// ("UK" isn't the ISO country code; "GB" is). KR happens to match.
const AREA_SERVED: Record<TenantCode, string> = { UK: "GB", PH: "PH", KR: "KR" };

// Per-site link-preview image (Open Graph/Twitter, plus the structured data's `image`) — a
// localized headline over that site's own hero photo. app/opengraph-image.png stays the
// fallback for every other route.
const OG_IMAGE: Record<TenantCode, string> = { UK: "/og/uk.jpg", PH: "/og/ph.jpg", KR: "/og/kr.jpg" };

// This is a SaaS product used BY lawyers, not a provider of legal services to the public —
// deliberately `SoftwareApplication`, not schema.org's `LegalService` type, so the structured
// data doesn't misrepresent ilovelawyer itself as a law firm/legal service provider. Only
// facts we can actually stand behind go in here (no invented ratings/pricing/address).
function buildStructuredData(tenantCode: TenantCode, origin: string) {
  const { description } = TENANT_SEO[tenantCode];
  const config = getTenantCodeConfig(tenantCode);

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "ilovelawyer",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: `${origin}/`,
    image: `${origin}${OG_IMAGE[tenantCode]}`,
    description,
    areaServed: AREA_SERVED[tenantCode],
    inLanguage: config.locale,
    publisher: { "@id": `${BRAND_ORIGIN}/#organization` },
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint();

  if (tenantCode === null) {
    // Bare apex / app.ilovelawyer.com: the neutral splash is a two-link jurisdiction picker
    // with no unique content of its own — keep it out of search entirely (matches this
    // host's blanket robots.txt disallow).
    return { robots: { index: false, follow: false } };
  }

  const { title, description } = TENANT_SEO[tenantCode];
  const config = getTenantCodeConfig(tenantCode);

  const headersList = await headers();
  const host = headersList.get("host") ?? "";
  const protocol = protocolForHost(host);
  const ukUrl = `${protocol}://${hostForTenantCode("UK", host)}/`;
  const krUrl = `${protocol}://${hostForTenantCode("KR", host)}/`;
  const phUrl = `${protocol}://${hostForTenantCode("PH", host)}/`;

  return {
    title: { absolute: title }, // bypass the root layout's "%s · ilovelawyer" template —
    // this is the homepage, it gets the full brand title as-is
    description,
    alternates: {
      canonical: "/", // resolves against the root layout's per-request metadataBase to
      // this host's own absolute URL — must stay self-referencing per host, never collapsed
      // onto one canonical domain, since PH and UK are different content at the same
      // relative path
      languages: {
        "en-GB": ukUrl,
        "en-PH": phUrl,
        "ko-KR": krUrl,
        // Tells Google which version to fall back to for a searcher whose locale matches
        // neither annotated variant — points at PH since getTenantCodeConfig() already
        // treats PH as the display default when a tenant is unresolved.
        "x-default": phUrl,
      },
    },
    openGraph: {
      title,
      description,
      url: "/",
      siteName: "ilovelawyer",
      locale: config.locale,
      type: "website",
      images: [{ url: OG_IMAGE[tenantCode], width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE[tenantCode]],
    },
    robots: { index: true, follow: true }, // overrides the root layout's default-deny
  };
}

export default async function LandingPage() {
  const tenantCode = await getTenantCodeHint();

  // Unresolved host — the bare apex (ilovelawyer.com) and app.ilovelawyer.com alike (the
  // latter is no longer treated as a special standalone entry point, see
  // app/(protected)/layout.tsx) — gets a neutral splash instead of silently defaulting to
  // either tenant's design.
  if (tenantCode === null) {
    const headersList = await headers();
    const host = headersList.get("host") ?? "";
    return (
      <div className="flex flex-col min-h-screen w-full bg-background">
        <LandingNavbar overHero={false} sectionLinks={false} />
        {/* The redesigned navbar is `fixed` (it floats transparently over the hero video on
            the tenant pages below) so it no longer reserves layout space — this page has no
            hero to sit under it, so it needs its own top offset instead. */}
        <div className="pt-16 flex-1 flex flex-col">
          <NeutralLandingSplash currentHost={host} />
        </div>
      </div>
    );
  }

  const origin = await getRequestOrigin();
  const structuredData = buildStructuredData(tenantCode, origin);
  // dangerouslySetInnerHTML is safe here — structuredData is built entirely from this file's
  // own hardcoded TENANT_SEO/config values, never from user input.
  // Includes the brand Organization/WebSite entity (same @id as on the apex) so every host
  // reinforces one "ilovelawyer" entity.
  const jsonLdScript = (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify([structuredData, ...brandJsonLd(origin)]) }}
    />
  );
  const faqSection = <FaqSection items={getFaqItems(tenantCode)} heading={getFaqHeading(tenantCode)} lede={getFaqLede(tenantCode)} />;

  // One layout for every tenant: each section takes the tenant code and reads its own copy
  // (i18n `_UK` / `_KR` variants), assets and per-tenant data from it.
  return (
    <LandingLocaleProvider tenantCode={tenantCode}>
      {jsonLdScript}
      <LandingNavbar />
      {/* Portal target for the fixed, ScrollSmoother-safe footer (footer-reveal-portal.tsx)
          — a sibling of the navbar, outside ScrollSmootherProvider, same reason the navbar
          itself has to be outside it. */}
      <div id="footer-reveal-portal-target" />
      <ScrollSmootherProvider>
        {/* pointer-events-auto opts this real content back in — #smooth-content (its parent,
            see scroll-smoother-provider.tsx) is pointer-events-none so the empty footer-reveal
            gap below stays click-through to the portaled footer. */}
        <main className="flex-1 pointer-events-auto">
          <HeroSectionBase tenantCode={tenantCode} />
          <CaseWorkflowSection tenantCode={tenantCode} />
          <CapabilitiesSection />
          {SHOW_TESTIMONIALS && <FirmQuoteSectionBase tenantCode={tenantCode} />}
          <TerminalShowcaseSectionBase tenantCode={tenantCode} />
          <ConsultationSectionBase tenantCode={tenantCode} />
          <FirmsSectionBase tenantCode={tenantCode} />
          {faqSection}
        </main>
        <FooterSectionBase tenantCode={tenantCode} />
      </ScrollSmootherProvider>
    </LandingLocaleProvider>
  );
}
