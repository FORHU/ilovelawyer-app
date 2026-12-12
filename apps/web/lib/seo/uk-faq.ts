import type { FaqItem } from "@/lib/seo/faq"

export const UK_PILOT_DOCUMENT_POLICY =
  "Use only the fictional materials supplied for the ilovelawyer UK pilot. You cannot upload your own case files for the pilot."

export const UK_FAQ_TOPICS = [
  { id: "about-ilovelawyer", title: "About ilovelawyer" },
  { id: "research-and-review", title: "Research and review" },
  { id: "working-with-matters", title: "Working with matters" },
  { id: "firm-access", title: "Firm access" },
] as const

type UkFaqItem = FaqItem & {
  topic: (typeof UK_FAQ_TOPICS)[number]["id"]
}

// The homepage keeps its question order. Help filters the same entries by topic.
export const UK_FAQ_ITEMS: UkFaqItem[] = [
  {
    topic: "research-and-review",
    question: "What can I use AI-assisted research for in the UK lawyer pilot?",
    answer: [
      "Use AI-assisted research to frame a question and identify points to check. Open and read the original authorities before relying on a response. See ",
      { href: "/ai-legal-consultation", label: "AI Legal Consultation" },
      " for a fictional example.",
    ],
  },
  {
    topic: "working-with-matters",
    question: "How should I check a CPR deadline during the pilot?",
    answer:
      "Check any applicable rule, practice direction or order against the facts of your matter. Verify the date independently before relying on it.",
  },
  {
    topic: "about-ilovelawyer",
    question: "What is ilovelawyer?",
    answer:
      "ilovelawyer is a workspace for lawyers to prepare cases and explore research questions with AI assistance. The UK lawyer pilot is open to invited lawyers.",
  },
  {
    topic: "about-ilovelawyer",
    question: "Is ilovelawyer a law firm, and does it give legal advice?",
    answer:
      "ilovelawyer provides software for legal professionals. It is not a law firm and does not provide legal advice. A qualified lawyer should review any research or draft before relying on it.",
  },
  {
    topic: "research-and-review",
    question: "How should I check citations in an AI response?",
    answer:
      "Treat AI output as a starting point. Check that each authority exists, read the original passage and decide whether it supports the point in your matter.",
  },
  {
    topic: "working-with-matters",
    question: "What files can I use in the UK lawyer pilot?",
    answer: UK_PILOT_DOCUMENT_POLICY,
  },
  {
    topic: "working-with-matters",
    question: "What is the ilovelawyer Legal Terminal?",
    answer: [
      "The ",
      { href: "/legal-terminal", label: "Legal Terminal showcase" },
      " uses a fictional matter to illustrate views for reviewing facts, evidence, arguments and questions to check.",
    ],
  },
  {
    topic: "working-with-matters",
    question: "How can I prepare for a matter review?",
    answer: [
      "Decide what the review needs to resolve, list the checks that could change your view and record the next step. See ",
      { href: "/case-workspace", label: "Case Workspace" },
      " for a fictional walkthrough.",
    ],
  },
  {
    topic: "firm-access",
    question: "How should my firm coordinate access to the pilot?",
    answer: [
      "The UK lawyer pilot is open to invited lawyers. Each invited colleague should use their own invitation email. Confirm firm workspace membership and matter access separately with the person coordinating the pilot. See ",
      { href: "/invite-your-team", label: "Invite your team" },
      " and ",
      { href: "/roles-and-permissions", label: "Roles and permissions" },
      ".",
    ],
  },
  {
    topic: "about-ilovelawyer",
    question: "Which country sites does ilovelawyer operate?",
    answer:
      "ilovelawyer has separate sites for the United Kingdom, the Philippines and South Korea. For research, check the jurisdiction and source relevant to the matter before relying on it.",
  },
  {
    topic: "research-and-review",
    question: "How should I review conflicting evidence?",
    answer: [
      "Compare the original documents, note where the accounts differ and record what would help resolve the difference. See ",
      { href: "/case-files", label: "Case Files" },
      " for a fictional example.",
    ],
  },
  {
    topic: "working-with-matters",
    question: "What should I include in a case brief?",
    answer:
      "Summarise the issue, key facts and evidence, then record the questions that are still open. Review the brief against the original material before using it.",
  },
  {
    topic: "working-with-matters",
    question: "How should I handle notes and dates during the pilot?",
    answer:
      "Follow your pilot instructions for the material you can use. Record dates and their sources in your usual matter workflow, and verify deadlines independently.",
  },
  {
    topic: "about-ilovelawyer",
    question: "Is ilovelawyer the same as “I Love Lawyers” merchandise or a lawyer community?",
    answer: "No. ilovelawyer is software for legal professionals working on case preparation and research.",
  },
]
