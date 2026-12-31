import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import type { SupportedLanguage } from "@/lib/i18n/languages"
import { UK_FAQ_ITEMS } from "@/lib/seo/uk-faq"

type FaqAnswerPart = string | { href: string; label: string }

export interface FaqItem {
  question: string
  /** The visible answer, with optional inline links. */
  answer: string | readonly FaqAnswerPart[]
  /** Optional supporting detail, shown beneath the lead. */
  detail?: string
}

// Single source of truth for the visible FAQ section AND its FAQPage JSON-LD — Google and
// answer engines expect the markup to match the on-page text, so both are built from this.
// Questions are phrased the way people ask them; answers are answer-first and entity-rich
// (product, jurisdiction, named sources). Only claims the product actually supports (see
// public/llms.txt) — no invented stats, pricing, rankings or ratings.

const SHARED: FaqItem[] = [
  {
    question: "What is ilovelawyer?",
    answer:
      "ilovelawyer (also written “I Love Lawyer”) is an AI legal intelligence platform for lawyers. It combines case management, an AI assistant that answers with cited case law, a research library and a configurable Legal Terminal in one workspace.",
    detail:
      "It is available as separate jurisdiction-specific sites for the Philippines, the United Kingdom and South Korea.",
  },
  {
    question: "Is ilovelawyer a law firm, and does it give legal advice?",
    answer:
      "No. ilovelawyer is a software application used by legal professionals — it is not a law firm and does not provide legal advice or legal services to the public.",
    detail: "Its output is a research and drafting aid and should be reviewed by a qualified lawyer before it is relied on.",
  },
  {
    question: "Can AI legal research be trusted? How does ilovelawyer prevent made-up citations?",
    answer:
      "ilovelawyer checks every authority the assistant quotes against a real source document before showing it, which reduces hallucinated citations.",
    detail:
      "Related case law is listed alongside each answer with its title, citation, source link and excerpt, marked as vetted or unvetted. A contradiction scan also flags inconsistencies across a case's documents and testimony.",
  },
  {
    question: "Can I upload my own case documents and ask questions about them?",
    answer:
      "Yes. Attach a document to a consultation and the ilovelawyer assistant searches inside it, and documents added to a case become Sources the case's chat and Studio can draw on.",
    detail: "Case files and deadline tracking are managed per case in the same workspace.",
  },
  {
    question: "What is the ilovelawyer Legal Terminal?",
    answer:
      "The Legal Terminal is a configurable litigation cockpit where you arrange panes of case intelligence, save the layout and reload it on any machine.",
    detail:
      "Panes include Red Team (the argument the opposing side will likely make), Case Reconstruction (client, court and opposing narratives of the same case), Decisions (the conclusions the AI reached, the rule applied and the evidence for and against), Visual Strategy Map, Mind Map and Timeline.",
  },
  {
    question: "What can the ilovelawyer Case Workspace generate?",
    answer:
      "The Case Workspace combines Sources, Chat and Studio in one view, and Studio generates a Mind Map, Timeline, Data Table, Audio Overview and a downloadable Word or PDF Case Brief.",
    detail: "Each artifact is built on demand from that case's own chat and documents.",
  },
  {
    question: "Can a whole law firm or team use ilovelawyer?",
    answer:
      "Yes. ilovelawyer offers multi-user firm accounts on Solo, Professional and Enterprise plans, with role-based invites for Owners, Admins and Members.",
  },
  {
    question: "Which countries and jurisdictions does ilovelawyer cover?",
    answer:
      "ilovelawyer currently serves the Philippines, the United Kingdom and South Korea, as separate jurisdiction-specific sites: ph.ilovelawyer.com, uk.ilovelawyer.com and kr.ilovelawyer.com.",
    detail: "The UK site covers England and Wales, Scotland and Northern Ireland.",
  },
  {
    question: "Can ilovelawyer find contradictions in my case documents?",
    answer:
      "Yes. ilovelawyer's contradiction scan flags inconsistencies across a case's documents and testimony.",
  },
  {
    question: "Can ilovelawyer generate a case brief?",
    answer:
      "Yes. The ilovelawyer Case Workspace can generate a downloadable Word or PDF Case Brief from the case's current snapshot.",
  },
  {
    question: "Does ilovelawyer include a case calendar?",
    answer:
      "Yes. ilovelawyer includes document management, and deadline and calendar tracking tied to each case.",
  },
  {
    question: "Is ilovelawyer the same as “I Love Lawyers” merchandise or a lawyer community?",
    answer:
      "No. ilovelawyer is legal software for case management, cited AI research and litigation analysis — it is not an apparel brand, social account or networking group.",
  },
]

const BY_TENANT: Record<TenantCode, FaqItem[]> = {
  PH: [
    {
      question: "Is there AI legal research software built for Philippine lawyers?",
      answer:
        "Yes. ilovelawyer Philippines answers legal questions with cited Philippine jurisprudence and includes a Philippine statutory code library, so research stays grounded in Philippine sources.",
      detail: "It also tracks case deadlines and calendars, and every quoted authority is checked against a real source document.",
    },
    ...SHARED,
  ],
  UK: UK_FAQ_ITEMS,
  // In Korean: the KR site opens in Korean, and this is server-rendered before any language choice
  // is known. Only what the KR site offers today — the SHARED answers describe AI features KR
  // doesn't have yet; translate and add them when Korean AI ships.
  KR: [
    {
      question: "한국 변호사를 위한 AI 법률 소프트웨어가 있나요?",
      answer:
        "네. ilovelawyer Korea는 한국 법률 실무를 위한 서비스입니다. 사건 기록과 문서를 한곳에서 관리하고, 한국 법령·자치법규와 법원 판결을 직접 찾아 근거로 답하는 AI 상담을 이용할 수 있습니다.",
      detail: "답변은 법령명과 조문, 사건번호로 근거를 밝힙니다. 한국어와 영어로 사용할 수 있습니다.",
    },
    {
      question: "ilovelawyer는 법률사무소인가요? 법률 자문을 제공하나요?",
      answer:
        "아닙니다. ilovelawyer는 법률 전문가가 사용하는 소프트웨어입니다. 법률사무소가 아니며, 일반인에게 법률 자문이나 법률 서비스를 제공하지 않습니다.",
      detail: "결과물은 조사와 서면 작성을 돕는 자료이므로, 활용하기 전에 변호사가 검토해야 합니다.",
    },
    {
      question: "법무법인이나 팀 전체가 함께 사용할 수 있나요?",
      answer:
        "네. Solo, Professional, Enterprise 요금제에서 여러 사용자가 함께 쓰는 법무법인 계정을 제공하며, 소유자·관리자·멤버 역할별로 팀원을 초대할 수 있습니다.",
    },
    {
      question: "어떤 국가와 관할을 지원하나요?",
      answer:
        "ilovelawyer는 필리핀, 영국, 대한민국을 위한 별도의 사이트를 운영합니다. 한국 사이트는 kr.ilovelawyer.com입니다.",
    },
  ],
}

export function getFaqItems(tenantCode: TenantCode): FaqItem[] {
  return BY_TENANT[tenantCode]
}

const LEDE: Record<TenantCode, string> = {
  PH: "Short, direct answers about ilovelawyer Philippines: cited Philippine jurisprudence, the statutory code library, and how citations are checked.",
  UK: "Answers about ilovelawyer research, case preparation and UK lawyer pilot access.",
  KR: "ilovelawyer Korea에 대한 짧고 명확한 답변: AI 상담의 근거, 사건 관리, 이용할 수 있는 곳.",
}

export function getFaqLede(tenantCode: TenantCode): string {
  return LEDE[tenantCode]
}

/** The section heading, in the same language as that site's FAQ items. */
const HEADING: Record<TenantCode, string> = {
  PH: "Frequently asked questions",
  UK: "Frequently asked questions",
  KR: "자주 묻는 질문",
}

export function getFaqHeading(tenantCode: TenantCode): string {
  return HEADING[tenantCode]
}

export interface FaqContent {
  heading: string
  lede: string
  items: FaqItem[]
}

// The same FAQ in the site's other display languages. The server renders the default-language FAQ
// above (and its JSON-LD); the visible list switches to one of these once the visitor's language
// is known in the browser. Keep each one in step with its default-language counterpart.
const TRANSLATIONS: Partial<Record<TenantCode, Partial<Record<SupportedLanguage, FaqContent>>>> = {
  PH: {
    tl: {
      heading: "Mga madalas itanong",
      lede: "Maikli at direktang sagot tungkol sa ilovelawyer Philippines: sinipi na Philippine jurisprudence, ang statutory code library, at kung paano sinusuri ang mga citation.",
      items: [
        {
          question: "May AI legal research software ba na ginawa para sa mga abogado sa Pilipinas?",
          answer:
            "Oo. Sinasagot ng ilovelawyer Philippines ang mga legal na tanong gamit ang sinipi na Philippine jurisprudence, at may kasama itong library ng Philippine statutory code, kaya nananatiling nakabatay sa mga source ng Pilipinas ang iyong research.",
          detail: "Sinusubaybayan din nito ang mga deadline at calendar ng kaso, at bawat siniping awtoridad ay sinusuri laban sa isang totoong source document.",
        },
        {
          question: "Ano ang ilovelawyer?",
          answer:
            "Ang ilovelawyer (isinusulat ding “I Love Lawyer”) ay isang AI legal intelligence platform para sa mga abogado. Pinagsasama nito ang case management, isang AI assistant na sumasagot gamit ang sinipi na case law, isang research library, at isang configurable na Legal Terminal sa iisang workspace.",
          detail: "May magkakahiwalay itong site para sa bawat hurisdiksyon: Pilipinas, United Kingdom, at South Korea.",
        },
        {
          question: "Law firm ba ang ilovelawyer, at nagbibigay ba ito ng legal advice?",
          answer:
            "Hindi. Ang ilovelawyer ay software application na ginagamit ng mga legal professional — hindi ito law firm at hindi ito nagbibigay ng legal advice o legal services sa publiko.",
          detail: "Ang output nito ay tulong sa research at drafting, at dapat itong suriin ng isang kwalipikadong abogado bago pagbatayan.",
        },
        {
          question: "Mapagkakatiwalaan ba ang AI legal research? Paano pinipigilan ng ilovelawyer ang mga gawa-gawang citation?",
          answer:
            "Sinusuri ng ilovelawyer ang bawat awtoridad na sinisipi ng assistant laban sa isang totoong source document bago ito ipakita, kaya nababawasan ang mga hallucinated na citation.",
          detail:
            "Nakalista ang kaugnay na case law kasama ng bawat sagot, may title, citation, source link, at excerpt, at may markang vetted o unvetted. Nagfa-flag din ang contradiction scan ng mga hindi pagkakatugma sa mga dokumento at testimonya ng isang kaso.",
        },
        {
          question: "Puwede ko bang i-upload ang sarili kong mga dokumento ng kaso at magtanong tungkol sa mga ito?",
          answer:
            "Oo. Mag-attach ng dokumento sa isang consultation at hahanapin ito ng ilovelawyer assistant, at ang mga dokumentong idinagdag sa isang kaso ay nagiging Sources na magagamit ng chat at Studio ng kasong iyon.",
          detail: "Pinamamahalaan ang mga case file at deadline tracking bawat kaso sa iisang workspace.",
        },
        {
          question: "Ano ang ilovelawyer Legal Terminal?",
          answer:
            "Ang Legal Terminal ay isang configurable na litigation cockpit kung saan mo inaayos ang mga pane ng case intelligence, sine-save ang layout, at binubuksan ito muli sa kahit anong computer.",
          detail:
            "Kasama sa mga pane ang Red Team (ang argumentong malamang gamitin ng kabilang panig), Case Reconstruction (ang salaysay ng kliyente, ng korte, at ng kabilang panig tungkol sa iisang kaso), Decisions (ang mga konklusyong naabot ng AI, ang rule na inilapat, at ang ebidensyang pabor at laban), Visual Strategy Map, Mind Map, at Timeline.",
        },
        {
          question: "Ano ang kayang gawin ng ilovelawyer Case Workspace?",
          answer:
            "Pinagsasama ng Case Workspace ang Sources, Chat, at Studio sa iisang view, at gumagawa ang Studio ng Mind Map, Timeline, Data Table, Audio Overview, at Case Brief na mada-download bilang Word o PDF.",
          detail: "Binubuo ang bawat artifact kapag kailangan, mula sa sariling chat at mga dokumento ng kasong iyon.",
        },
        {
          question: "Puwede bang gamitin ng buong law firm o team ang ilovelawyer?",
          answer:
            "Oo. Nag-aalok ang ilovelawyer ng multi-user na firm account sa Solo, Professional, at Enterprise plan, na may role-based na imbitasyon para sa mga Owner, Admin, at Member.",
        },
        {
          question: "Aling mga bansa at hurisdiksyon ang sakop ng ilovelawyer?",
          answer:
            "Kasalukuyang nagsisilbi ang ilovelawyer sa Pilipinas, United Kingdom, at South Korea, bilang magkakahiwalay na site para sa bawat hurisdiksyon: ph.ilovelawyer.com, uk.ilovelawyer.com, at kr.ilovelawyer.com.",
          detail: "Sakop ng UK site ang England and Wales, Scotland, at Northern Ireland.",
        },
        {
          question: "Kaya bang hanapin ng ilovelawyer ang mga kontradiksyon sa mga dokumento ng kaso ko?",
          answer:
            "Oo. Nagfa-flag ang contradiction scan ng ilovelawyer ng mga hindi pagkakatugma sa mga dokumento at testimonya ng isang kaso.",
        },
        {
          question: "Kaya bang gumawa ng case brief ang ilovelawyer?",
          answer:
            "Oo. Kayang gumawa ng Case Workspace ng ilovelawyer ng Case Brief na mada-download bilang Word o PDF mula sa kasalukuyang snapshot ng kaso.",
        },
        {
          question: "May kasama bang case calendar ang ilovelawyer?",
          answer:
            "Oo. Kasama sa ilovelawyer ang document management, at deadline at calendar tracking na nakatali sa bawat kaso.",
        },
        {
          question: "Pareho ba ang ilovelawyer sa “I Love Lawyers” na merchandise o isang komunidad ng mga abogado?",
          answer:
            "Hindi. Ang ilovelawyer ay legal software para sa case management, AI research na may citation, at litigation analysis — hindi ito apparel brand, social account, o networking group.",
        },
      ],
    },
  },
  KR: {
    en: {
      heading: "Frequently asked questions",
      lede: "Short, direct answers about ilovelawyer Korea: what its AI consultation draws on, case management, and where it is available.",
      items: [
        {
          question: "Is there AI legal software built for Korean lawyers?",
          answer:
            "Yes. ilovelawyer Korea is built for Korean legal practice. Manage case records and documents in one place, and use an AI consultation that finds Korean statutes, local ordinances and court decisions directly and answers with them as its basis.",
          detail: "Answers cite the statute name and article, or the case number. You can use it in Korean or English.",
        },
        {
          question: "Is ilovelawyer a law firm? Does it give legal advice?",
          answer:
            "No. ilovelawyer is software used by legal professionals. It is not a law firm and does not provide legal advice or legal services to the public.",
          detail: "Its output is material that supports research and drafting, so a lawyer should review it before it is used.",
        },
        {
          question: "Can a law firm or a whole team use it together?",
          answer:
            "Yes. Solo, Professional and Enterprise plans offer law firm accounts shared by multiple users, and you can invite team members as Owners, Admins or Members.",
        },
        {
          question: "Which countries and jurisdictions does it support?",
          answer:
            "ilovelawyer runs separate sites for the Philippines, the United Kingdom and South Korea. The Korean site is kr.ilovelawyer.com.",
        },
      ],
    },
  },
}

export function getFaqTranslations(tenantCode: TenantCode): Partial<Record<SupportedLanguage, FaqContent>> {
  return TRANSLATIONS[tenantCode] ?? {}
}

/** The page sections whose heading is a question, as FAQ items. */
export function questionSections(
  sections: readonly { heading: string; body: FaqItem["answer"] }[],
): FaqItem[] {
  return sections
    .filter(({ heading }) => /[?？]$/.test(heading))
    .map(({ heading, body }) => ({
      question: heading,
      answer: typeof body === "string" ? body : body.map((part) => (typeof part === "string" ? part : part.label)).join("").trim(),
    }))
}

export function buildFaqJsonLd(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(({ question, answer, detail }) => {
      const text = typeof answer === "string"
        ? answer
        : answer.map((part) => typeof part === "string" ? part : part.label).join("")

      return {
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: detail ? `${text} ${detail}` : text },
      }
    }),
  }
}
