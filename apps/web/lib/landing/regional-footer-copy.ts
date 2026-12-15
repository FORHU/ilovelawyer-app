import type { RegionalFooterPage, RegionalFooterTenant } from "@/config/public-footer-pages"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { isSupportedLanguage, type SupportedLanguage } from "@/lib/i18n/languages"

type InlineLink = {
  href: `/forgot-password` | `mailto:${string}`
  label: string
}

type Section = {
  label?: string
  heading: string
  body: string | readonly (string | InlineLink)[]
  /** Showcase layout only: the Legal Terminal pane (its landing card key) previewed above this step. */
  pane?: string
}

type PageCopy = {
  heading: string
  title: string
  description: string
  intro: string
  sections: readonly Section[]
  related?: readonly RegionalFooterPage[]
  caption?: string
}

const contact: InlineLink = {
  href: "mailto:ilovelawyer@forhu.ai",
  label: "ilovelawyer@forhu.ai",
}

type PageUi = {
  signIn: string
  signUp: string
  resetPassword: string
  audience: string
  skip: string
}

export type RegionalFooterCopy = {
  ui: PageUi
  pages: Record<RegionalFooterPage, PageCopy>
}

const PH_EN: RegionalFooterCopy = {
  ui: {
    signIn: "Sign in",
    signUp: "Create an account",
    resetPassword: "Reset your password",
    audience: "For Philippine lawyers",
    skip: "Skip to content",
  },
  pages: {
    helpCentre: {
      heading: "ilovelawyer Philippines Help Center and FAQ",
      title: "Help Center and FAQ for Philippine Lawyers",
      description: "Answers for Philippine lawyers on signing in, resetting your password, finding a case in your firm workspace, and contacting ilovelawyer.",
      intro: "Find sign-in and password help, answers about your firm workspace, and how to contact us.",
      sections: [
        {
          heading: "How do I sign in?",
          body: "Use the email associated with your account.",
        },
        {
          heading: "What if I forgot my password?",
          body: [{ href: "/forgot-password", label: "Reset your password" }, "."],
        },
        {
          heading: "I can’t find a case. What should I check?",
          body: "Check that you signed in with the right email. Everyone in your firm workspace can view its cases unless a case is confidential, so ask an Owner or Admin to add you to it.",
        },
        {
          heading: "Is ilovelawyer a law firm, and does it give legal advice?",
          body: "No. ilovelawyer is software for lawyers. It is not a law firm and does not give legal advice, so review any research or draft before relying on it.",
        },
        {
          heading: "How do I contact ilovelawyer?",
          body: ["Email ", contact, " with the step you reached and any error message, with personal and case details removed. Keep passwords, client files, and private case details out of the email."],
        },
      ],
    },
    caseFiles: {
      heading: "Case file management that ties each document to the facts",
      title: "Case File Management for Philippine Lawyers",
      description: "Keep a case’s documents and key dates in one place, see which facts each document supports, and spot gaps or conflicting records. For Philippine lawyers.",
      intro: "For Philippine lawyers preparing a matter. Keep a case’s documents and key dates in one place, note what each document supports, and spot gaps or conflicting dates before your review.",
      sections: [
        {
          heading: "List the key documents.",
          body: "Add the documents for the case and note what each one relates to, such as an agreement, a notice, an email, or a receipt.",
        },
        {
          heading: "Connect documents to events.",
          body: "Record each key date, the document it came from, and whether it is confirmed. Flag any account that conflicts with another.",
        },
        {
          heading: "Ask about what they say.",
          body: "Documents added to a case can be used in that case’s chat, and ilovelawyer can flag inconsistencies across a case’s documents and testimony. Check each point against the document itself.",
        },
        {
          label: "Fictional example",
          heading: "Compare the records.",
          body: "In a fictional delivery dispute, the delivery note is dated March 12, but the buyer’s email of March 14 says the goods had not arrived. Mark which receipt or courier record you still need to find.",
        },
      ],
      related: ["caseWorkspace"],
    },
    caseWorkspace: {
      heading: "One case workspace for sources, AI chat, and work product",
      title: "Case Management Workspace for Philippine Lawyers",
      description: "Review a case with its documents, an AI chat grounded in them, and work product such as case briefs and timelines side by side. For Philippine law firms.",
      intro: "For Philippine lawyers preparing a matter. The Case Workspace puts a case’s sources, its chat, and its work product in one view, so you can decide what the review must resolve and leave with a next step.",
      sections: [
        {
          heading: "Define the decision.",
          body: "Write down what this review needs to decide, such as whether to accept a proposal or what to ask the other side for.",
        },
        {
          heading: "Work from the case’s own sources.",
          body: "Documents added to the case become its sources, and the case chat draws on them. Ask about one issue at a time and check each point against the document.",
        },
        {
          heading: "Generate what you need.",
          body: "Studio can build a mind map, timeline, data table, audio overview, or a downloadable Word or PDF case brief from the case’s chat and documents. Review each one before you use it.",
        },
        {
          label: "Fictional example",
          heading: "Set the next task.",
          body: "In a fictional dispute, a supplier proposes moving three deliveries back by two weeks. Check which orders the change covers and what the contract says about changing delivery dates, then record who will confirm the affected orders with the client.",
        },
      ],
      related: ["caseFiles"],
    },
    aiConsultation: {
      heading: "AI legal research with cited Philippine jurisprudence",
      title: "AI Legal Research for Philippine Lawyers",
      description: "Turn the facts of a case into a research question and get an AI answer that cites Philippine jurisprudence, with each source to check. For Philippine lawyers.",
      intro: "For Philippine lawyers preparing a matter. Set out the facts, ask one focused question and get an answer that cites Philippine jurisprudence, with the related cases listed beside it. Read the sources before relying on the answer. For advice about your own matter, speak with a qualified lawyer.",
      sections: [
        {
          heading: "Set out the facts.",
          body: "Write a short timeline of what happened. Note what is established, what is disputed, and which dates matter. You can attach a document, such as a contract, and ask about it.",
        },
        {
          heading: "Ask one focused question.",
          body: "Ask which issues to research, which rules may apply, or what records would prove a point. Take one issue at a time so you can test each answer against your facts.",
        },
        {
          heading: "Check before you rely on it.",
          body: "Open each cited case or statute and read the original. Confirm that it applies to your facts and is still good law. The workspace is for legal professionals.",
        },
        {
          label: "Fictional example",
          heading: "Start with one issue.",
          body: "In a fictional delivery dispute, the seller says it emailed a change of delivery date. Ask what records would show when the buyer received the notice, and whether the contract says how notice must be given.",
        },
      ],
      related: ["researchLibrary"],
    },
    calendar: {
      heading: "A legal calendar for hearings, deadlines, and case notes",
      title: "Legal Calendar for Philippine Lawyers",
      description: "Track hearings, deadlines, and case notes in the ilovelawyer calendar, link each date to its case, set reminders, and record where each date came from.",
      intro: "For Philippine lawyers. Add appointments and notes, link them to a case, and set a reminder. Verify any deadline independently before relying on it.",
      sections: [
        {
          heading: "Add the date to its case.",
          body: "Add an appointment or a note on the day and link it to the case. Note where the date came from, such as an order, correspondence, or your team’s review plan.",
        },
        {
          heading: "Set a reminder.",
          body: "Choose a reminder from one day to a week before. Mark an appointment done or cancelled once it’s settled.",
        },
        {
          label: "Fictional example",
          heading: "Confirm before you rely on it.",
          body: "If a fictional email proposes a meeting, keep it tentative until the parties confirm. Verify any deadline independently.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "Upload case documents and keep your folders in order",
      title: "Case Document Upload for Philippine Lawyers",
      description: "Upload PDFs, Word and Excel files, images, audio, and video to a case in ilovelawyer, keep your folder structure, and check what your firm allows you to share.",
      intro: "For Philippine lawyers. Add files or whole folders to a case, so your team reviews the right documents in the right version.",
      sections: [
        {
          heading: "What files can I upload?",
          body: "PDF, Word (DOC, DOCX), Excel (XLSX, XLSM, XLAM), and text files, images (JPG, PNG, WEBP, HEIC), and audio or video (MP3, MP4, M4A, WAV).",
        },
        {
          heading: "Can I upload a whole folder?",
          body: "Yes. Upload a folder and its subfolders keep their structure in the case, so evidence stays where your team expects it.",
        },
        {
          heading: "What should I check before I share a file?",
          body: "Confirm what your firm permits, that each document belongs to the right case, and that it’s the version to review. Keep client documents out of support emails.",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "Law firm workspace settings for your profile and your firm",
      title: "Firm Workspace Settings for Philippine Law Firms",
      description: "Know where to change your own profile, who manages your firm’s members and their roles, and who to ask when a change affects colleagues.",
      intro: "For Philippine law firms. Your profile covers your own account. Firm changes, such as who joins and with which role, are made by an Owner or Admin.",
      sections: [
        {
          heading: "Your own account.",
          body: "Sign in with the email associated with your account. If you’re locked out, start at the Help Center.",
        },
        {
          heading: "Your firm’s members.",
          body: "Owners and Admins invite colleagues to the firm workspace and choose their roles. If you need a different role, ask one of them.",
        },
        {
          heading: "Changes that affect colleagues.",
          body: "Note which people and cases a change affects, then agree it with your firm’s Owner or Admin before it’s made.",
        },
        {
          heading: "Leaving the firm.",
          body: "An Owner names a new Owner before leaving, so the firm workspace always has someone in charge. Cases you created are copied to your own portfolio, and the originals stay with the firm.",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "Invite your law firm team by email, each with the right role",
      title: "Invite Your Team to a Philippine Law Firm Workspace",
      description: "Invite colleagues to your ilovelawyer firm workspace by email, give each one a role, and agree which cases they’ll handle before you share material.",
      intro: "For Philippine law firms. Owners and Admins invite colleagues by email, choose each person’s role, and then give them access to the cases they’ll handle.",
      sections: [
        {
          heading: "Invite by email.",
          body: "An Owner or Admin sends an invitation to the colleague’s email address. If they already have an account, the invitation appears when they sign in with that email. If not, they get an email to sign up first.",
        },
        {
          heading: "Choose a role.",
          body: "Pick Owner, Admin, or Member. Owners and Admins can invite others and manage case access, and Members work on the cases they can open.",
        },
        {
          heading: "Give case access.",
          body: "Agree which cases the colleague will handle, then give View, Edit, or Manage access to each one before you share material.",
        },
      ],
      related: ["rolesAndPermissions"],
    },
    legalTerminal: {
      heading: "Legal case analysis: see every side of a case in one view",
      title: "Legal Case Analysis Terminal for Philippine Lawyers",
      description: "Compare each party’s account, test your position against the other side, and weigh the evidence in one view you set up. Shown with a fictional illegal dismissal case.",
      intro: "For Philippine lawyers preparing a case. The Legal Terminal lets you arrange panes of case intelligence side by side, then save the layout and reload it on any device. The previews below use a fictional illegal dismissal case.",
      sections: [
        {
          label: "Fictional walkthrough",
          pane: "caseReconstruction",
          heading: "Separate the accounts.",
          body: "Case Reconstruction drafts a timeline from the case documents and marks each event as sourced or disputed. Here, the employer says the employee abandoned work from 4 August, and only the termination letter says so.",
        },
        {
          pane: "redTeam",
          heading: "Test your position.",
          body: "Red Team ranks the arguments the employer is likely to make, such as absence without leave and the lack of a written protest, so you can prepare a response before they raise it.",
        },
        {
          pane: "decisions",
          heading: "Weigh the evidence.",
          body: "Decisions shows the conclusions in the latest AI answer, the evidence for each, and the alternative it rejected. Check each point against the payroll records and the letters before you rely on it.",
        },
        {
          pane: "command",
          heading: "Keep the risks in view.",
          body: "The case summary lists the parties, the claims, and a risk register. In this example, the position paper deadline is flagged because it was computed, not confirmed.",
        },
      ],
      caption: "A fictional illegal dismissal case, reviewed pane by pane.",
      related: ["caseWorkspace"],
    },
    plansAndPricing: {
      heading: "Legal software plans for Philippine lawyers and law firms",
      title: "Legal Software Pricing for Philippine Lawyers",
      description: "See what to weigh when choosing an ilovelawyer plan in the Philippines, from your caseload to your team size, and where to check the price and billing terms.",
      intro: "Compare your expected caseload, the size of your team, and how often you’ll use AI-assisted research, then check the plan terms shown in your account.",
      sections: [
        {
          heading: "What should I weigh when choosing a plan?",
          body: "Think about how many cases you expect to handle, how many colleagues will work with you, and how often you’ll use AI-assisted research.",
        },
        {
          heading: "Where can I see the price and billing terms?",
          body: "If your account shows a plan, review its price, inclusions, and billing terms before you subscribe. Use Help if anything is unclear.",
        },
        {
          heading: "Where can I ask about my options?",
          body: "Visit the Help Center if you have a question about plans or account access.",
        },
      ],
      related: ["helpCentre"],
    },
    researchLibrary: {
      heading: "Search Philippine jurisprudence, republic acts, and the codals",
      title: "Philippine Jurisprudence and Republic Acts Search",
      description: "Browse Philippine jurisprudence and republic acts, search by case title, G.R. number, or R.A. number, and open the codals. A research library for Philippine lawyers.",
      intro: "For Philippine lawyers researching a case. Find decisions and republic acts, open the codals, and read each source in full before you cite it.",
      sections: [
        {
          heading: "Browse or search.",
          body: "Browse Philippine jurisprudence and republic acts, or search by case title, G.R. number, or R.A. number.",
        },
        {
          heading: "Open the codals.",
          body: "Go straight to the unannotated text of the codals, such as the Civil Code, the Revised Penal Code, the Labor Code, and the 1987 Constitution.",
        },
        {
          heading: "Read the source in full.",
          body: "Open the decision or the law itself before you cite it, and check that the text you quote is the one that applies to your case.",
        },
        {
          label: "Fictional example",
          heading: "Keep a source note.",
          body: "For a fictional illegal dismissal case, note the decisions you found on the notice requirement, the passage that bears on your case, and what you still need to read.",
        },
      ],
      related: ["aiConsultation"],
    },
    rolesAndPermissions: {
      heading: "Law firm roles and case permissions: Owner, Admin, and Member",
      title: "Roles and Permissions for Philippine Law Firms",
      description: "See what Owners, Admins, and Members can do in an ilovelawyer firm workspace, who can open each case, and how confidential cases stay with the people you add.",
      intro: "For Philippine law firms. Each colleague joins your firm workspace with a role, and each case has its own access, so the right people work on the right cases.",
      sections: [
        {
          heading: "Owner.",
          body: "Runs the firm workspace, invites colleagues, and can manage access to every case. An Owner names a successor before leaving the firm.",
        },
        {
          heading: "Admin.",
          body: "Invites colleagues and helps run the firm workspace, including editing cases and changing who can access them.",
        },
        {
          heading: "Member.",
          body: "Works on the firm’s cases. Everyone in the firm can view a case unless it’s confidential, and a Member who creates a case can edit it.",
        },
        {
          heading: "Case access.",
          body: "Give a colleague View, Edit, or Manage access to a single case. Mark a case confidential to hide it from everyone except the Owner and the people you add.",
        },
      ],
      related: ["inviteYourTeam", "firmSettings"],
    },
  },
}

const KR_KO: RegionalFooterCopy = {
  ui: {
    signIn: "로그인",
    signUp: "계정 만들기",
    resetPassword: "비밀번호 재설정",
    audience: "한국 변호사를 위한 안내",
    skip: "본문으로 건너뛰기",
  },
  pages: {
    helpCentre: {
      heading: "ilovelawyer 한국 고객센터 및 자주 묻는 질문",
      title: "한국 변호사를 위한 고객센터 및 FAQ",
      description: "로그인, 비밀번호 재설정, 로펌 계정에서 사건을 찾는 방법, ilovelawyer 문의 방법을 한국 변호사를 위해 정리했습니다.",
      intro: "로그인과 비밀번호 재설정, 로펌 계정 이용, 계정 문제를 문의할 곳을 확인하세요.",
      sections: [
        {
          heading: "어떻게 로그인하나요?",
          body: "계정에 등록한 이메일 주소로 로그인하세요.",
        },
        {
          heading: "비밀번호를 잊었나요?",
          body: [{ href: "/forgot-password", label: "비밀번호를 재설정하세요" }, "."],
        },
        {
          heading: "사건이 보이지 않으면 무엇을 확인하나요?",
          body: "올바른 이메일로 로그인했는지 확인하세요. 비공개가 아닌 사건은 로펌 계정의 모든 구성원이 볼 수 있으니, 비공개 사건이라면 소유자나 관리자에게 추가해 달라고 요청하세요.",
        },
        {
          heading: "ilovelawyer는 법률사무소인가요? 법률 자문을 제공하나요?",
          body: "아닙니다. ilovelawyer는 변호사를 위한 소프트웨어이며, 법률사무소가 아니고 법률 자문을 제공하지 않습니다. 리서치 결과나 초안은 활용하기 전에 직접 검토하세요.",
        },
        {
          heading: "어디에 문의하나요?",
          body: [contact, "로 진행하던 단계와 오류 내용을 알려 주세요. 이메일에서 개인정보와 사건 정보를 지우고, 비밀번호나 의뢰인 자료는 보내지 마세요."],
        },
      ],
    },
    caseFiles: {
      heading: "사건 문서 관리, 문서를 사실관계와 연결해 정리하세요",
      title: "한국 변호사를 위한 사건 문서 관리",
      description: "사건 기록과 문서를 한곳에서 관리하고, 주요 일자와 추가로 확인할 증거를 정리하는 사건 문서 관리 방법을 살펴보세요.",
      intro: "한국 변호사를 위한 안내입니다. 사건 기록과 문서를 한곳에서 관리하고, 각 문서가 어떤 사실을 뒷받침하는지 정리하세요. 일자가 서로 다르거나 빠진 기록이 있으면 검토 전에 표시해 두세요.",
      sections: [
        {
          heading: "주요 문서를 모으세요.",
          body: "계약서, 통지서, 이메일, 영수증 등 사건 문서를 한곳에 모으고, 문서마다 어떤 사실과 관련이 있는지 적어 두세요.",
        },
        {
          heading: "문서와 사건 경과를 연결하세요.",
          body: "주요 일자와 그 근거가 된 문서를 기록하고, 확정된 일자인지 표시하세요. 서로 다른 설명이 있으면 함께 적어 두세요.",
        },
        {
          heading: "확인할 사항은 따로 적으세요.",
          body: "증거의 공백, 서로 맞지 않는 기록, 추가로 받아야 할 문서는 확정된 사실과 구분해 기록하세요. 다음 검토를 이 목록에서 시작할 수 있습니다.",
        },
        {
          label: "가상 사례",
          heading: "두 기록을 비교하세요.",
          body: "가상의 납품 분쟁에서 납품 확인서에는 3월 12일로 적혀 있지만, 구매자는 3월 14일 이메일에서 물품을 받지 못했다고 합니다. 수령인 서명이나 택배 배송 기록처럼 추가로 확인할 자료를 적으세요.",
        },
      ],
      related: ["caseWorkspace"],
    },
    caseWorkspace: {
      heading: "사건 관리 작업 공간, 검토 목표부터 다음 할 일까지",
      title: "한국 변호사를 위한 사건 관리 작업 공간",
      description: "사건 관리 작업 공간에서 이번 검토로 무엇을 판단할지 정하고, 판단에 영향을 줄 쟁점의 우선순위와 다음에 할 일을 정리하는 방법을 살펴보세요.",
      intro: "한국 변호사를 위한 안내입니다. 이번 검토에서 무엇을 판단할지 정하고, 판단을 바꿀 수 있는 질문부터 확인한 뒤, 다음에 할 일을 기록해 두세요.",
      sections: [
        {
          heading: "검토 목표를 정하세요.",
          body: "제안을 받아들일지, 상대방에게 무엇을 요청할지처럼 이번 검토에서 판단할 내용을 한 문장으로 적으세요.",
        },
        {
          heading: "확인할 사항의 우선순위를 정하세요.",
          body: "판단을 바꿀 수 있는 질문을 적고, 각각 법령·판례 조사, 의뢰인 확인, 증거 검토 중 무엇이 필요한지 표시하세요. 가장 중요한 것부터 처리하세요.",
        },
        {
          heading: "결과와 다음 할 일을 기록하세요.",
          body: "결정한 내용, 아직 남은 쟁점, 누가 무엇을 할지 적어 두세요. 다음에 사건을 다시 볼 때 이 기록에서 시작할 수 있습니다.",
        },
        {
          label: "가상 사례",
          heading: "다음 단계를 정하세요.",
          body: "가상의 사례에서 공급업체가 납품 세 건을 2주씩 미루자고 제안했습니다. 변경이 적용되는 주문과 납기 변경에 관한 계약 조항을 확인하고, 답변하기 전에 의뢰인과 해당 주문을 확인할 담당자를 정하세요.",
        },
      ],
      related: ["caseFiles"],
    },
    aiConsultation: {
      heading: "AI 법률 리서치, 핵심 사실에서 법령과 판례까지",
      title: "한국 변호사를 위한 AI 법률 리서치",
      description: "핵심 사실로 리서치 질문을 정하고, 한국 법령·자치법규·법원 판결을 근거로 한 AI 답변과 인용된 원문을 검토하는 방법을 살펴보세요.",
      intro: "한국 변호사를 위한 안내입니다. 핵심 사실을 바탕으로 질문하면 AI가 한국 법령·자치법규와 법원 판결을 찾아 근거로 답하고, 법령명과 조문, 사건번호를 밝힙니다. 답변을 활용하기 전에 원문을 확인하세요. 개별 사건에 대한 법률 자문은 변호사에게 문의하세요.",
      sections: [
        {
          heading: "핵심 사실을 정리하세요.",
          body: "사건 경과를 시간 순서대로 적고, 확인된 사실과 다툼이 있는 사실, 중요한 날짜를 구분하세요.",
        },
        {
          heading: "쟁점은 하나씩 물어보세요.",
          body: "어떤 법령이나 판례가 적용될 수 있는지, 어떤 증거가 필요한지 물어보세요. 질문이 구체적일수록 답변을 사실관계와 비교해 검토하기 쉽습니다.",
        },
        {
          heading: "인용된 근거를 확인하세요.",
          body: "답변에 표시된 법령 조문과 사건번호를 원문에서 직접 읽고, 사건에 적용되는지 판단한 뒤 활용하세요. 이 서비스는 변호사의 업무를 지원합니다.",
        },
        {
          label: "가상 사례",
          heading: "한 가지 쟁점부터 시작하세요.",
          body: "가상의 납품 분쟁에서 구매자가 통지를 언제 받았는지 확인하려면 어떤 기록이 필요한지, 통지 방법을 정한 규정은 무엇인지 물어보세요.",
        },
      ],
      related: ["researchLibrary"],
    },
    calendar: {
      heading: "변론기일, 기한, 사건 메모를 한곳에서 관리하는 법률 캘린더",
      title: "한국 변호사를 위한 법률 일정 관리 캘린더",
      description: "ilovelawyer 캘린더에서 변론기일, 기한, 사건 메모를 관리하고, 일정을 사건에 연결하고, 알림을 설정하고, 일자의 출처를 기록하세요.",
      intro: "한국 변호사를 위한 안내입니다. 일정과 메모를 추가해 사건에 연결하고 알림을 설정하세요. 기한은 활용하기 전에 별도로 확인하세요.",
      sections: [
        {
          heading: "일정을 사건에 연결하세요.",
          body: "해당 날짜에 일정이나 메모를 추가하고 사건에 연결하세요. 법원 문서, 서신, 내부 검토 계획 등 일자의 출처도 적어 두세요.",
        },
        {
          heading: "알림을 설정하세요.",
          body: "하루 전부터 일주일 전까지 알림을 고를 수 있습니다. 끝난 일정은 완료나 취소로 표시하세요.",
        },
        {
          label: "가상 사례",
          heading: "확정 전에 출처를 확인하세요.",
          body: "가상의 이메일에 회의 날짜가 제안돼 있다면, 참석자가 동의했는지 확인한 뒤 확정으로 표시하세요. 기한은 별도로 확인하세요.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "사건 문서를 업로드하고 폴더 구조를 그대로 유지하세요",
      title: "한국 변호사를 위한 사건 문서 업로드",
      description: "PDF, 워드, 엑셀, 이미지, 음성, 영상 파일을 ilovelawyer 사건에 업로드하고, 폴더 구조를 유지하고, 사무소에서 공유를 허용하는 자료인지 확인하세요.",
      intro: "한국 변호사를 위한 안내입니다. 파일이나 폴더 전체를 사건에 추가해 팀이 올바른 버전의 문서를 검토하게 하세요.",
      sections: [
        {
          heading: "어떤 파일을 올릴 수 있나요?",
          body: "PDF, 워드(DOC, DOCX), 엑셀(XLSX, XLSM, XLAM), 텍스트 파일, 이미지(JPG, PNG, WEBP, HEIC), 음성·영상(MP3, MP4, M4A, WAV) 파일을 올릴 수 있습니다.",
        },
        {
          heading: "폴더째 올릴 수 있나요?",
          body: "네. 폴더를 올리면 하위 폴더 구조가 사건 안에 그대로 유지되어, 증거 자료가 팀이 예상한 위치에 있습니다.",
        },
        {
          heading: "공유하기 전에 무엇을 확인하나요?",
          body: "사무소에서 허용하는 자료인지, 해당 사건의 문서인지, 검토할 버전이 맞는지 확인하세요. 문의 이메일에는 의뢰인 자료를 첨부하지 마세요.",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "로펌 계정 설정, 내 프로필과 사무소 구성원 관리",
      title: "한국 로펌을 위한 로펌 계정 설정 안내",
      description: "내 프로필은 어디에서 바꾸는지, 사무소 구성원과 역할은 누가 관리하는지, 동료에게 영향을 주는 변경은 누구와 상의할지 확인하세요.",
      intro: "한국 법률사무소를 위한 안내입니다. 프로필은 내 계정에만 적용됩니다. 누가 합류하고 어떤 역할을 맡을지 같은 사무소 변경은 소유자나 관리자가 합니다.",
      sections: [
        {
          heading: "내 계정.",
          body: "계정에 등록한 이메일로 로그인하세요. 로그인할 수 없다면 고객센터에서 시작하세요.",
        },
        {
          heading: "사무소 구성원.",
          body: "소유자와 관리자가 동료를 로펌 계정에 초대하고 역할을 정합니다. 다른 역할이 필요하면 이들에게 요청하세요.",
        },
        {
          heading: "동료에게 영향을 주는 변경.",
          body: "변경이 어떤 사람과 사건에 영향을 주는지 정리한 뒤, 적용하기 전에 사무소의 소유자나 관리자와 협의하세요.",
        },
        {
          heading: "사무소를 떠날 때.",
          body: "소유자는 떠나기 전에 새 소유자를 지정하므로 로펌 계정에는 항상 책임자가 있습니다. 내가 만든 사건은 내 포트폴리오에 사본으로 남고, 원본은 사무소에 남습니다.",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "로펌 팀원을 이메일로 초대하고 알맞은 역할을 정하세요",
      title: "한국 로펌 팀원 초대 안내",
      description: "ilovelawyer 로펌 계정에 동료를 이메일로 초대하고, 역할을 정하고, 자료를 공유하기 전에 맡을 사건을 정하는 방법을 확인하세요.",
      intro: "한국 법률사무소를 위한 안내입니다. 소유자와 관리자는 동료를 이메일로 초대해 역할을 정하고, 맡을 사건에 접근 권한을 줍니다.",
      sections: [
        {
          heading: "이메일로 초대하세요.",
          body: "소유자나 관리자가 동료의 이메일 주소로 초대를 보냅니다. 이미 계정이 있다면 그 이메일로 로그인할 때 초대가 표시되고, 계정이 없다면 가입 안내 이메일을 먼저 받습니다.",
        },
        {
          heading: "역할을 정하세요.",
          body: "소유자, 관리자, 멤버 중에서 고르세요. 소유자와 관리자는 다른 사람을 초대하고 사건 접근을 관리할 수 있고, 멤버는 열람할 수 있는 사건에서 업무를 합니다.",
        },
        {
          heading: "사건 접근 권한을 주세요.",
          body: "동료가 맡을 사건을 정한 뒤, 자료를 공유하기 전에 사건마다 보기, 편집, 관리 권한 중 하나를 주세요.",
        },
      ],
      related: ["rolesAndPermissions"],
    },
    legalTerminal: {
      heading: "사건 분석, 당사자 설명과 근거를 한눈에 비교하세요",
      title: "한국 변호사를 위한 사건 분석 리걸 터미널",
      description: "가상의 부당해고 구제신청 사건으로 엇갈리는 당사자 설명과 근거 자료, 상대방의 주장, 추가로 확인할 사항을 함께 검토하는 방법을 살펴보세요.",
      intro: "한국 변호사를 위한 안내입니다. 아래 화면은 가상의 부당해고 구제신청 사건을 예로 들어 당사자 설명, 근거 자료, 상대방의 주장, 남은 확인 사항을 나란히 놓고 검토하는 방법을 보여 줍니다.",
      sections: [
        {
          label: "가상 사례",
          pane: "caseReconstruction",
          heading: "엇갈리는 설명을 나눠 보세요.",
          body: "사건 재구성 화면은 사건 기록을 시간 순서로 정리하고, 각 사건이 자료로 확인되는지 다툼이 있는지 표시합니다. 이 사례에서 회사는 8월 4일부터 무단결근했다고 주장하지만, 이를 뒷받침하는 자료는 해고 통지서뿐입니다.",
        },
        {
          pane: "evidence",
          heading: "각 주장의 근거를 확인하세요.",
          body: "증거·타임라인 화면에서 해고 통지서, 구제신청서, 출근 기록을 날짜별 사건과 함께 보며 회사 주장과 맞는지 비교하세요.",
        },
        {
          pane: "redTeam",
          heading: "상대방의 주장을 미리 검토하세요.",
          body: "레드팀 분석 화면은 회사 측이 내세울 수 있는 주장을 정리합니다. 무단결근이나 서면 이의 제기가 없었다는 주장에 대한 대응과 필요한 자료를 미리 준비하세요.",
        },
        {
          pane: "command",
          heading: "다음에 확인할 사항을 정하세요.",
          body: "사건 요약 화면은 당사자, 청구 내용, 위험 목록을 보여 줍니다. 이 사례에서는 이유서 제출 기한이 계산된 값일 뿐 노동위원회에 확인되지 않았다는 점이 표시되어 있습니다.",
        },
      ],
      caption: "가상의 부당해고 구제신청 사건을 화면별로 검토하는 예시입니다.",
      related: ["caseWorkspace"],
    },
    plansAndPricing: {
      heading: "한국 변호사와 로펌을 위한 리걸 소프트웨어 요금제",
      title: "한국 변호사를 위한 리걸 소프트웨어 요금제",
      description: "사건 수와 팀 규모, AI 법률 리서치 이용 빈도에 맞춰 ilovelawyer 요금제를 고를 때 확인할 점과 가격·결제 조건을 확인하는 곳을 살펴보세요.",
      intro: "예상하는 사건 수, 팀 규모, AI 법률 리서치 이용 빈도를 비교한 뒤 계정에 표시된 요금제 조건을 확인하세요.",
      sections: [
        {
          heading: "요금제를 고를 때 무엇을 따져 봐야 하나요?",
          body: "맡을 것으로 예상하는 사건 수, 함께 일할 동료 수, AI 법률 리서치를 얼마나 자주 쓸지 생각해 보세요.",
        },
        {
          heading: "가격과 결제 조건은 어디에서 확인하나요?",
          body: "계정에 요금제가 표시되면 구독하기 전에 가격, 포함 항목, 결제 조건을 확인하세요. 궁금한 점은 도움말을 확인하세요.",
        },
        {
          heading: "요금제는 어디에 문의하나요?",
          body: "요금제나 계정 이용에 관한 문의 방법은 고객센터에서 확인하세요.",
        },
      ],
      related: ["helpCentre"],
    },
    researchLibrary: {
      heading: "한국 판례와 법령을 검색하고 원문으로 확인하세요",
      title: "한국 판례·법령 검색 리서치 라이브러리",
      description: "대법원과 각급 법원의 최신 판례를 법원별로 찾아보고, 법령명으로 법률·시행령·시행규칙을 검색하세요. 국가법령정보센터(law.go.kr) 자료를 바탕으로 한 변호사용 리서치 라이브러리입니다.",
      intro: "한국 변호사를 위한 안내입니다. 법원별 최신 판례를 찾아보고, 법령명으로 법률·시행령·시행규칙을 검색한 뒤, 인용하기 전에 원문 전체를 확인하세요.",
      sections: [
        {
          heading: "판례를 법원별로 찾아보세요.",
          body: "대법원, 고등법원, 지방법원 등 법원을 골라 최신 판례부터 살펴보세요. 판결마다 판시사항과 판결요지를 함께 확인할 수 있습니다.",
        },
        {
          heading: "법령명으로 검색하세요.",
          body: "법률, 시행령, 시행규칙을 이름으로 검색하세요. 자료는 국가법령정보센터(law.go.kr)에서 가져옵니다.",
        },
        {
          heading: "원문을 끝까지 확인하세요.",
          body: "인용하기 전에 판결이나 법령 원문을 직접 읽고, 검토 중인 사건에 적용되는 시점의 내용인지 확인하세요.",
        },
        {
          label: "가상 사례",
          heading: "자료 메모를 남기세요.",
          body: "가상의 부당해고 사건이라면 찾은 판례, 사건과 관련된 부분, 아직 읽지 않은 자료를 함께 기록해 두세요.",
        },
      ],
      related: ["aiConsultation"],
    },
    rolesAndPermissions: {
      heading: "로펌 역할과 사건 권한, 소유자·관리자·멤버",
      title: "한국 로펌을 위한 역할 및 권한 안내",
      description: "ilovelawyer 로펌 계정에서 소유자, 관리자, 멤버가 할 수 있는 일과 사건별 접근 권한, 비공개 사건을 지정한 사람만 보게 하는 방법을 확인하세요.",
      intro: "한국 법률사무소를 위한 안내입니다. 동료는 역할을 가지고 로펌 계정에 합류하고, 사건마다 접근 권한이 따로 있어 알맞은 사람이 알맞은 사건을 맡습니다.",
      sections: [
        {
          heading: "소유자.",
          body: "로펌 계정을 운영하고 동료를 초대하며 모든 사건의 접근을 관리할 수 있습니다. 소유자는 사무소를 떠나기 전에 후임자를 지정합니다.",
        },
        {
          heading: "관리자.",
          body: "동료를 초대하고 로펌 계정 운영을 돕습니다. 사건을 편집하고 누가 사건에 접근할 수 있는지 바꿀 수 있습니다.",
        },
        {
          heading: "멤버.",
          body: "사무소의 사건 업무를 합니다. 비공개가 아닌 사건은 사무소 전원이 볼 수 있고, 멤버가 만든 사건은 그 멤버가 편집할 수 있습니다.",
        },
        {
          heading: "사건 접근 권한.",
          body: "동료에게 사건별로 보기, 편집, 관리 권한을 줄 수 있습니다. 사건을 비공개로 지정하면 소유자와 추가한 사람만 볼 수 있습니다.",
        },
      ],
      related: ["inviteYourTeam", "firmSettings"],
    },
  },
}

const KR_EN: RegionalFooterCopy = {
  ui: {
    signIn: "Sign in",
    signUp: "Create an account",
    resetPassword: "Reset your password",
    audience: "For Korean lawyers",
    skip: "Skip to content",
  },
  pages: {
    helpCentre: {
      heading: "ilovelawyer Korea Help Center and FAQ",
      title: "Help Center and FAQ for Korean Lawyers",
      description: "Answers for Korean lawyers on signing in, resetting your password, finding a case in your firm workspace, and contacting ilovelawyer.",
      intro: "Find sign-in and password help, answers about your firm workspace, and where to ask about an account problem.",
      sections: [
        {
          heading: "How do I sign in?",
          body: "Sign in with the email address registered to your account.",
        },
        {
          heading: "Forgot your password?",
          body: [{ href: "/forgot-password", label: "Reset your password" }, "."],
        },
        {
          heading: "I can’t find a case. What should I check?",
          body: "Check that you signed in with the right email. Everyone in your firm workspace can view its cases unless a case is confidential, so ask an Owner or Admin to add you to it.",
        },
        {
          heading: "Is ilovelawyer a law firm, and does it give legal advice?",
          body: "No. ilovelawyer is software for lawyers. It is not a law firm and does not give legal advice, so review any research or draft before relying on it.",
        },
        {
          heading: "Where do I ask for help?",
          body: ["Email ", contact, " with the step you were on and the error you saw. Remove personal and case details from the email, and don’t send passwords or client materials."],
        },
      ],
    },
    caseFiles: {
      heading: "Case document management that ties each document to the facts",
      title: "Case Document Management for Korean Lawyers",
      description: "Keep case records and documents in one place, and organize the key dates and the evidence you still need to check. For Korean lawyers.",
      intro: "A guide for Korean lawyers. Keep case records and documents in one place, and note which facts each document supports. Flag conflicting dates or missing records before your review.",
      sections: [
        {
          heading: "Gather the key documents.",
          body: "Keep the case documents, such as contracts, notices, emails and receipts, in one place, and note which facts each one relates to.",
        },
        {
          heading: "Connect documents to the course of events.",
          body: "Record each key date and the document it comes from, and mark whether it is confirmed. Note any conflicting accounts alongside it.",
        },
        {
          heading: "List what still needs checking.",
          body: "Record gaps in the evidence, records that don’t match and documents you still need, separately from confirmed facts. Your next review can start from this list.",
        },
        {
          label: "Fictional example",
          heading: "Compare the two records.",
          body: "In a fictional delivery dispute, the delivery confirmation is dated March 12, but the buyer’s email of March 14 says the goods hadn’t arrived. Note the records you still need, such as the recipient’s signature or the courier’s delivery record.",
        },
      ],
      related: ["caseWorkspace"],
    },
    caseWorkspace: {
      heading: "A case management workspace, from review goal to next step",
      title: "Case Management Workspace for Korean Lawyers",
      description: "Use a case management workspace to decide what a review needs to determine, prioritize the issues that could change it, and record what to do next.",
      intro: "A guide for Korean lawyers. Decide what this review needs to determine, check the questions that could change your decision first, and record what to do next.",
      sections: [
        {
          heading: "Set the review goal.",
          body: "In one sentence, write down what this review needs to decide, such as whether to accept a proposal or what to ask the other side for.",
        },
        {
          heading: "Prioritize what to check.",
          body: "List the questions that could change your decision, and note whether each needs statute or case law research, a check with the client, or a review of the evidence. Deal with the most important first.",
        },
        {
          heading: "Record the outcome and next steps.",
          body: "Write down what you decided, which issues remain open, and who will do what. The next time you return to the case, you can start from this record.",
        },
        {
          label: "Fictional example",
          heading: "Decide the next step.",
          body: "In a fictional case, a supplier proposes delaying three deliveries by two weeks each. Check which orders the change applies to and what the contract says about changing delivery dates, and decide who will confirm the affected orders with the client before you reply.",
        },
      ],
      related: ["caseFiles"],
    },
    aiConsultation: {
      heading: "AI legal research, from the key facts to Korean statutes and case law",
      title: "AI Legal Research for Korean Lawyers",
      description: "See how Korean lawyers can frame a research question and review an AI answer based on Korean statutes, local ordinances and court decisions, with each source cited.",
      intro: "A guide for Korean lawyers. Ask a question based on the key facts, and the AI finds Korean statutes, local ordinances and court decisions and answers with them, naming the statute and article or the case number. Check the original before relying on an answer. For legal advice on your own matter, speak with a lawyer.",
      sections: [
        {
          heading: "Set out the key facts.",
          body: "Write down what happened in order. Separate the confirmed facts from the disputed ones, and note the dates that matter.",
        },
        {
          heading: "Ask about one issue at a time.",
          body: "Ask which statutes or decisions may apply, or what evidence would prove a point. A narrow question gives you an answer that is easier to check against your facts.",
        },
        {
          heading: "Check the cited authority.",
          body: "Read each cited article and case in the original, and decide whether it applies to your matter before you rely on it. This service supports lawyers’ work.",
        },
        {
          label: "Fictional example",
          heading: "Start with a single issue.",
          body: "In a fictional delivery dispute, ask which records would show when the buyer received notice, and which rules govern how notice must be given.",
        },
      ],
      related: ["researchLibrary"],
    },
    calendar: {
      heading: "A legal calendar for hearings, deadlines, and case notes",
      title: "Legal Calendar for Korean Lawyers",
      description: "Track hearings, deadlines, and case notes in the ilovelawyer calendar, link each date to its case, set reminders, and record where each date came from.",
      intro: "A guide for Korean lawyers. Add appointments and notes, link them to a case, and set a reminder. Verify any deadline independently before relying on it.",
      sections: [
        {
          heading: "Add the date to its case.",
          body: "Add an appointment or a note on the day and link it to the case. Note where the date came from, such as a court document, correspondence, or an internal review plan.",
        },
        {
          heading: "Set a reminder.",
          body: "Choose a reminder from one day to a week before. Mark an appointment done or cancelled once it’s settled.",
        },
        {
          label: "Fictional example",
          heading: "Confirm before you rely on it.",
          body: "If a fictional email proposes a meeting date, check that the attendees agreed before marking it confirmed. Verify any deadline independently.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "Upload case documents and keep your folders in order",
      title: "Case Document Upload for Korean Lawyers",
      description: "Upload PDFs, Word and Excel files, images, audio, and video to a case in ilovelawyer, keep your folder structure, and check what your firm allows you to share.",
      intro: "A guide for Korean lawyers. Add files or whole folders to a case, so your team reviews the right documents in the right version.",
      sections: [
        {
          heading: "What files can I upload?",
          body: "PDF, Word (DOC, DOCX), Excel (XLSX, XLSM, XLAM), and text files, images (JPG, PNG, WEBP, HEIC), and audio or video (MP3, MP4, M4A, WAV).",
        },
        {
          heading: "Can I upload a whole folder?",
          body: "Yes. Upload a folder and its subfolders keep their structure in the case, so evidence stays where your team expects it.",
        },
        {
          heading: "What should I check before I share a file?",
          body: "Confirm what your firm permits, that each document belongs to the right case, and that it’s the version to review. Don’t attach client documents to support emails.",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "Law firm workspace settings for your profile and your firm’s members",
      title: "Firm Workspace Settings for Korean Law Firms",
      description: "Know where to change your own profile, who manages your firm’s members and their roles, and who to talk to when a change affects colleagues.",
      intro: "A guide for Korean law firms. Your profile covers your own account. Firm changes, such as who joins and with which role, are made by an Owner or Admin.",
      sections: [
        {
          heading: "Your own account.",
          body: "Sign in with the email registered to your account. If you can’t sign in, start at the Help Center.",
        },
        {
          heading: "Your firm’s members.",
          body: "Owners and Admins invite colleagues to the firm workspace and choose their roles. If you need a different role, ask one of them.",
        },
        {
          heading: "Changes that affect colleagues.",
          body: "Note which people and cases a change affects, then agree it with your firm’s Owner or Admin before it’s made.",
        },
        {
          heading: "Leaving the firm.",
          body: "An Owner names a new Owner before leaving, so the firm workspace always has someone in charge. Cases you created are copied to your own portfolio, and the originals stay with the firm.",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "Invite your law firm team by email and give each person the right role",
      title: "Invite Your Team to a Korean Law Firm Workspace",
      description: "Invite colleagues to your ilovelawyer firm workspace by email, give each one a role, and agree which cases they’ll handle before you share material.",
      intro: "A guide for Korean law firms. Owners and Admins invite colleagues by email, choose each person’s role, and give them access to the cases they’ll handle.",
      sections: [
        {
          heading: "Invite by email.",
          body: "An Owner or Admin sends an invitation to the colleague’s email address. If they already have an account, the invitation appears when they sign in with that email. If not, they get an email to sign up first.",
        },
        {
          heading: "Choose a role.",
          body: "Pick Owner, Admin, or Member. Owners and Admins can invite others and manage case access, and Members work on the cases they can open.",
        },
        {
          heading: "Give case access.",
          body: "Agree which cases the colleague will handle, then give View, Edit, or Manage access to each one before you share material.",
        },
      ],
      related: ["rolesAndPermissions"],
    },
    legalTerminal: {
      heading: "Case analysis: compare the parties’ accounts and evidence side by side",
      title: "Case Analysis Legal Terminal for Korean Lawyers",
      description: "Use a fictional unfair dismissal remedy case to review conflicting accounts, the material behind them, the other side’s likely arguments, and what still needs checking.",
      intro: "A guide for Korean lawyers. The screens below use a fictional unfair dismissal remedy case to show how to set the parties’ accounts, the supporting material, the other side’s arguments, and the open checks side by side.",
      sections: [
        {
          label: "Fictional example",
          pane: "caseReconstruction",
          heading: "Separate the conflicting accounts.",
          body: "The Case Reconstruction screen puts the case record in date order and marks whether each event is supported by a document or disputed. Here, the employer says the employee was absent without leave from 4 August, and only the termination notice says so.",
        },
        {
          pane: "evidence",
          heading: "Check what each claim relies on.",
          body: "On the Evidence & Timeline screen, review the termination notice, the remedy application, and the attendance records next to the dated events, and compare them with the employer’s account.",
        },
        {
          pane: "redTeam",
          heading: "Review the other side’s arguments early.",
          body: "The Red Team screen sets out the arguments the employer may raise. Prepare your response to points such as unauthorised absence and the lack of a written objection, and the material you will need.",
        },
        {
          pane: "command",
          heading: "Decide what to check next.",
          body: "The case summary shows the parties, the claims, and a risk register. In this example, it flags that the deadline for the reasons brief was computed and has not been confirmed with the Commission.",
        },
      ],
      caption: "An example review of a fictional unfair dismissal remedy case, one screen at a time.",
      related: ["caseWorkspace"],
    },
    plansAndPricing: {
      heading: "Legal software plans for Korean lawyers and law firms",
      title: "Legal Software Pricing for Korean Lawyers",
      description: "See what to weigh when choosing an ilovelawyer plan in Korea, from your caseload to your team size and AI research use, and where to check the price and billing terms.",
      intro: "Compare your expected caseload, the size of your team, and how often you’ll use AI legal research, then check the plan terms shown in your account.",
      sections: [
        {
          heading: "What should I weigh when choosing a plan?",
          body: "Think about how many cases you expect to handle, how many colleagues will work with you, and how often you’ll use AI legal research.",
        },
        {
          heading: "Where can I see the price and billing terms?",
          body: "If your account shows a plan, review its price, inclusions, and billing terms before you subscribe. Check Help if anything is unclear.",
        },
        {
          heading: "Where can I ask about plans?",
          body: "See the Help Center for how to ask about plans or account access.",
        },
      ],
      related: ["helpCentre"],
    },
    researchLibrary: {
      heading: "Search Korean case law and statutes, then check the original",
      title: "Korean Case Law and Statutes Research Library",
      description: "Browse the latest decisions from Korean courts by court, and search statutes, enforcement decrees, and rules by name. A research library for lawyers, based on law.go.kr.",
      intro: "A guide for Korean lawyers. Browse recent decisions by court, search statutes, decrees, and rules by name, and read the full original before you cite it.",
      sections: [
        {
          heading: "Browse decisions by court.",
          body: "Pick a court, such as the Supreme Court, a High Court, or a District Court, and start from the latest decisions. Each decision shows its holdings and summary of judgment.",
        },
        {
          heading: "Search statutes by name.",
          body: "Search acts, enforcement decrees, and enforcement rules by name. The material comes from the National Law Information Center (law.go.kr).",
        },
        {
          heading: "Read the original in full.",
          body: "Read the decision or the statute itself before you cite it, and check that the text applies at the time that matters to your case.",
        },
        {
          label: "Fictional example",
          heading: "Keep a source note.",
          body: "For a fictional unfair dismissal case, note the decisions you found, the part that bears on your case, and what you still need to read.",
        },
      ],
      related: ["aiConsultation"],
    },
    rolesAndPermissions: {
      heading: "Law firm roles and case permissions: Owner, Admin, and Member",
      title: "Roles and Permissions for Korean Law Firms",
      description: "See what Owners, Admins, and Members can do in an ilovelawyer firm workspace, how case access works, and how confidential cases stay with the people you add.",
      intro: "A guide for Korean law firms. Each colleague joins the firm workspace with a role, and each case has its own access, so the right people work on the right cases.",
      sections: [
        {
          heading: "Owner.",
          body: "Runs the firm workspace, invites colleagues, and can manage access to every case. An Owner names a successor before leaving the firm.",
        },
        {
          heading: "Admin.",
          body: "Invites colleagues and helps run the firm workspace, including editing cases and changing who can access them.",
        },
        {
          heading: "Member.",
          body: "Works on the firm’s cases. Everyone in the firm can view a case unless it’s confidential, and a Member who creates a case can edit it.",
        },
        {
          heading: "Case access.",
          body: "Give a colleague View, Edit, or Manage access to a single case. Mark a case confidential to hide it from everyone except the Owner and the people you add.",
        },
      ],
      related: ["inviteYourTeam", "firmSettings"],
    },
  },
}

const PH_TL: RegionalFooterCopy = {
  ui: {
    signIn: "Mag-sign In",
    signUp: "Gumawa ng account",
    resetPassword: "I-reset ang iyong password",
    audience: "Para sa mga abogado sa Pilipinas",
    skip: "Lumaktaw sa nilalaman",
  },
  pages: {
    helpCentre: {
      heading: "Help Center at FAQ ng ilovelawyer Philippines",
      title: "Help Center at FAQ para sa mga Abogado sa Pilipinas",
      description: "Mga sagot para sa mga abogado sa Pilipinas tungkol sa pag-sign in, pag-reset ng password, paghahanap ng kaso sa firm workspace, at pakikipag-ugnayan sa ilovelawyer.",
      intro: "Hanapin dito ang tulong sa pag-sign in at password, mga sagot tungkol sa iyong firm workspace, at kung paano kami makokontak.",
      sections: [
        {
          heading: "Paano ako mag-sign in?",
          body: "Gamitin ang email na nakaugnay sa iyong account.",
        },
        {
          heading: "Paano kung nakalimutan ko ang password ko?",
          body: [{ href: "/forgot-password", label: "I-reset ang iyong password" }, "."],
        },
        {
          heading: "Hindi ko makita ang isang kaso. Ano ang dapat kong suriin?",
          body: "Tiyaking tamang email ang ginamit mo sa pag-sign in. Makikita ng lahat sa iyong firm workspace ang mga kaso nito maliban kung confidential ang kaso, kaya hilingin sa isang Owner o Admin na idagdag ka rito.",
        },
        {
          heading: "Law firm ba ang ilovelawyer, at nagbibigay ba ito ng legal advice?",
          body: "Hindi. Ang ilovelawyer ay software para sa mga abogado. Hindi ito law firm at hindi ito nagbibigay ng legal advice, kaya suriin ang anumang research o draft bago umasa rito.",
        },
        {
          heading: "Paano ko makokontak ang ilovelawyer?",
          body: ["Mag-email sa ", contact, " at sabihin ang hakbang na naabot mo at anumang error message, nang walang personal na impormasyon at detalye ng kaso. Huwag isama sa email ang mga password, file ng kliyente, at pribadong detalye ng kaso."],
        },
      ],
    },
    caseFiles: {
      heading: "Case file management na nag-uugnay ng bawat dokumento sa mga katotohanan",
      title: "Case File Management para sa mga Abogado sa Pilipinas",
      description: "Pagsamahin sa iisang lugar ang mga dokumento at mahahalagang petsa ng kaso, tingnan kung anong katotohanan ang sinusuportahan ng bawat dokumento, at makita ang mga puwang o magkasalungat na rekord.",
      intro: "Para sa mga abogado sa Pilipinas na naghahanda ng isang matter. Pagsamahin sa iisang lugar ang mga dokumento at mahahalagang petsa ng kaso, itala kung ano ang sinusuportahan ng bawat dokumento, at tukuyin ang mga puwang o magkasalungat na petsa bago ang iyong review.",
      sections: [
        {
          heading: "Ilista ang mahahalagang dokumento.",
          body: "Idagdag ang mga dokumento ng kaso at itala kung saan may kaugnayan ang bawat isa, gaya ng kasunduan, abiso, email, o resibo.",
        },
        {
          heading: "Iugnay ang mga dokumento sa mga pangyayari.",
          body: "Itala ang bawat mahalagang petsa, ang dokumentong pinagmulan nito, at kung kumpirmado na ito. Markahan ang anumang salaysay na sumasalungat sa iba.",
        },
        {
          heading: "Magtanong tungkol sa nilalaman nila.",
          body: "Magagamit sa chat ng kaso ang mga dokumentong idinagdag dito, at kayang markahan ng ilovelawyer ang mga hindi pagkakatugma sa mga dokumento at testimonya ng kaso. Suriin ang bawat punto laban sa mismong dokumento.",
        },
        {
          label: "Kathang-isip na halimbawa",
          heading: "Paghambingin ang mga rekord.",
          body: "Sa isang kathang-isip na alitan sa delivery, may petsang Marso 12 ang delivery note, pero sinasabi ng email ng buyer noong Marso 14 na hindi pa dumarating ang mga produkto. Markahan kung aling resibo o rekord ng courier ang kailangan mo pang hanapin.",
        },
      ],
      related: ["caseWorkspace"],
    },
    caseWorkspace: {
      heading: "Iisang case workspace para sa mga source, AI chat, at work product",
      title: "Case Management Workspace para sa mga Abogado sa Pilipinas",
      description: "Suriin ang kaso kasama ang mga dokumento nito, isang AI chat na nakabatay sa mga ito, at work product gaya ng case brief at timeline, nang magkakatabi. Para sa mga law firm sa Pilipinas.",
      intro: "Para sa mga abogado sa Pilipinas na naghahanda ng isang matter. Pinagsasama ng Case Workspace sa iisang view ang mga source, chat, at work product ng kaso, para matukoy mo kung ano ang dapat lutasin ng review at may malinaw kang susunod na hakbang.",
      sections: [
        {
          heading: "Tukuyin ang desisyon.",
          body: "Isulat kung ano ang kailangang pagpasyahan sa review na ito, gaya ng kung tatanggapin ang isang mungkahi o kung ano ang hihilingin sa kabilang panig.",
        },
        {
          heading: "Gamitin ang sariling mga source ng kaso.",
          body: "Nagiging source ng kaso ang mga dokumentong idinagdag dito, at ginagamit ang mga ito ng chat ng kaso. Isa-isahin ang mga isyu at suriin ang bawat punto laban sa dokumento.",
        },
        {
          heading: "Gawin ang kailangan mo.",
          body: "Kayang gumawa ng Studio ng mind map, timeline, data table, audio overview, o case brief na mada-download bilang Word o PDF mula sa chat at mga dokumento ng kaso. Suriin ang bawat isa bago gamitin.",
        },
        {
          label: "Kathang-isip na halimbawa",
          heading: "Itakda ang susunod na gawain.",
          body: "Sa isang kathang-isip na alitan, nagmungkahi ang isang supplier na iurong nang dalawang linggo ang tatlong delivery. Alamin kung aling mga order ang saklaw ng pagbabago at kung ano ang sinasabi ng kontrata tungkol sa pagbabago ng delivery date, saka itala kung sino ang magkukumpirma ng mga apektadong order sa kliyente.",
        },
      ],
      related: ["caseFiles"],
    },
    aiConsultation: {
      heading: "AI legal research na may sinipi na Philippine jurisprudence",
      title: "AI Legal Research para sa mga Abogado sa Pilipinas",
      description: "Gawing research question ang mga katotohanan ng kaso at makakuha ng sagot ng AI na sumisipi ng Philippine jurisprudence, kasama ang bawat source na susuriin. Para sa mga abogado sa Pilipinas.",
      intro: "Para sa mga abogado sa Pilipinas na naghahanda ng isang matter. Isulat ang mga katotohanan, magtanong ng iisang malinaw na tanong, at makakuha ng sagot na sumisipi ng jurisprudence ng Pilipinas, kasama ang listahan ng mga kaugnay na kaso. Basahin ang mga source bago pagbatayan ang sagot. Para sa payo tungkol sa sarili mong usapin, kumonsulta sa isang kwalipikadong abogado.",
      sections: [
        {
          heading: "Isulat ang mga katotohanan.",
          body: "Gumawa ng maikling timeline ng mga nangyari. Tukuyin kung ano ang napatunayan na, ano ang pinagtatalunan, at aling mga petsa ang mahalaga. Maaari kang mag-attach ng dokumento, gaya ng kontrata, at magtanong tungkol dito.",
        },
        {
          heading: "Magtanong ng iisang malinaw na tanong.",
          body: "Itanong kung aling mga isyu ang dapat saliksikin, aling mga patakaran ang maaaring umiral, o aling mga rekord ang magpapatunay ng isang punto. Isa-isahin ang mga isyu para masuri mo ang bawat sagot laban sa iyong mga katotohanan.",
        },
        {
          heading: "Suriin bago pagbatayan.",
          body: "Buksan ang bawat siniping kaso o batas at basahin ang orihinal. Tiyaking angkop ito sa iyong mga katotohanan at umiiral pa rin. Ang workspace ay para sa mga legal professional.",
        },
        {
          label: "Kathang-isip na halimbawa",
          heading: "Magsimula sa iisang isyu.",
          body: "Sa isang kathang-isip na alitan sa delivery, sinasabi ng seller na nag-email ito ng pagbabago sa delivery date. Itanong kung aling mga rekord ang magpapakita kung kailan natanggap ng buyer ang abiso, at kung sinasabi ng kontrata kung paano dapat ibigay ang abiso.",
        },
      ],
      related: ["researchLibrary"],
    },
    calendar: {
      heading: "Legal calendar para sa mga hearing, deadline, at case note",
      title: "Legal Calendar para sa mga Abogado sa Pilipinas",
      description: "Subaybayan ang mga hearing, deadline, at case note sa ilovelawyer calendar, iugnay ang bawat petsa sa kaso nito, mag-set ng reminder, at itala kung saan nanggaling ang bawat petsa.",
      intro: "Para sa mga abogado sa Pilipinas. Magdagdag ng appointment at note, iugnay ang mga ito sa kaso, at mag-set ng reminder. Beripikahin nang hiwalay ang anumang deadline bago umasa rito.",
      sections: [
        {
          heading: "Idagdag ang petsa sa kaso nito.",
          body: "Magdagdag ng appointment o note sa araw na iyon at iugnay ito sa kaso. Itala kung saan nanggaling ang petsa, gaya ng order, sulat, o review plan ng iyong team.",
        },
        {
          heading: "Mag-set ng reminder.",
          body: "Pumili ng reminder mula isang araw hanggang isang linggo bago ang petsa. Markahang done o cancelled ang appointment kapag naayos na.",
        },
        {
          label: "Kathang-isip na halimbawa",
          heading: "Kumpirmahin bago umasa rito.",
          body: "Kung may kathang-isip na email na nagmumungkahi ng meeting, panatilihin itong tentative hanggang magkumpirma ang mga partido. Beripikahin nang hiwalay ang anumang deadline.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "Mag-upload ng mga dokumento ng kaso at panatilihing maayos ang iyong mga folder",
      title: "Pag-upload ng Dokumento ng Kaso para sa mga Abogado sa Pilipinas",
      description: "Mag-upload ng PDF, Word at Excel file, larawan, audio, at video sa isang kaso sa ilovelawyer, panatilihin ang ayos ng iyong mga folder, at alamin kung ano ang pinapayagan ng iyong firm na ibahagi.",
      intro: "Para sa mga abogado sa Pilipinas. Magdagdag ng mga file o buong folder sa isang kaso, para tamang dokumento at tamang bersyon ang suriin ng iyong team.",
      sections: [
        {
          heading: "Anong mga file ang puwede kong i-upload?",
          body: "PDF, Word (DOC, DOCX), Excel (XLSX, XLSM, XLAM), at text file, mga larawan (JPG, PNG, WEBP, HEIC), at audio o video (MP3, MP4, M4A, WAV).",
        },
        {
          heading: "Puwede ba akong mag-upload ng buong folder?",
          body: "Oo. Kapag nag-upload ka ng folder, mananatili sa kaso ang ayos ng mga subfolder nito, kaya nasa inaasahang lugar ng iyong team ang ebidensya.",
        },
        {
          heading: "Ano ang dapat kong suriin bago magbahagi ng file?",
          body: "Tiyakin kung ano ang pinapayagan ng iyong firm, na kabilang sa tamang kaso ang bawat dokumento, at na ito ang bersyong susuriin. Huwag isama ang mga dokumento ng kliyente sa mga email sa support.",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "Mga setting ng law firm workspace para sa iyong profile at iyong firm",
      title: "Mga Setting ng Firm Workspace para sa mga Law Firm sa Pilipinas",
      description: "Alamin kung saan babaguhin ang sarili mong profile, sino ang namamahala sa mga miyembro ng firm at sa kanilang role, at sino ang lalapitan kapag may pagbabagong makaaapekto sa mga kasamahan.",
      intro: "Para sa mga law firm sa Pilipinas. Sakop ng iyong profile ang sarili mong account. Ang mga pagbabago sa firm, gaya ng kung sino ang sasali at sa anong role, ay ginagawa ng Owner o Admin.",
      sections: [
        {
          heading: "Ang sarili mong account.",
          body: "Mag-sign in gamit ang email na nakaugnay sa iyong account. Kung hindi ka makapasok, magsimula sa Help Center.",
        },
        {
          heading: "Ang mga miyembro ng iyong firm.",
          body: "Ang mga Owner at Admin ang nag-iimbita ng mga kasamahan sa firm workspace at pumipili ng kanilang role. Kung kailangan mo ng ibang role, magtanong sa isa sa kanila.",
        },
        {
          heading: "Mga pagbabagong makaaapekto sa mga kasamahan.",
          body: "Itala kung aling mga tao at kaso ang maaapektuhan, saka pagkasunduan ito kasama ang Owner o Admin ng iyong firm bago ito gawin.",
        },
        {
          heading: "Pag-alis sa firm.",
          body: "Pumipili muna ang Owner ng bagong Owner bago umalis, para laging may namamahala sa firm workspace. Makokopya sa sarili mong portfolio ang mga kasong ginawa mo, at mananatili sa firm ang orihinal.",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "Anyayahan ang iyong team sa law firm sa pamamagitan ng email, bawat isa may tamang role",
      title: "Anyayahan ang Iyong Team sa isang Law Firm Workspace sa Pilipinas",
      description: "Anyayahan ang mga kasamahan sa iyong ilovelawyer firm workspace sa pamamagitan ng email, bigyan ng role ang bawat isa, at pagkasunduan kung aling mga kaso ang hahawakan nila bago ka magbahagi ng materyal.",
      intro: "Para sa mga law firm sa Pilipinas. Ang mga Owner at Admin ang nag-iimbita ng mga kasamahan sa pamamagitan ng email, pumipili ng role ng bawat isa, at saka nagbibigay ng access sa mga kasong hahawakan nila.",
      sections: [
        {
          heading: "Mag-imbita sa pamamagitan ng email.",
          body: "Nagpapadala ang Owner o Admin ng imbitasyon sa email address ng kasamahan. Kung may account na sila, lalabas ang imbitasyon kapag nag-sign in sila gamit ang email na iyon. Kung wala pa, makatatanggap sila ng email para mag-sign up muna.",
        },
        {
          heading: "Pumili ng role.",
          body: "Pumili ng Owner, Admin, o Member. Ang mga Owner at Admin ay nakapag-iimbita ng iba at namamahala ng access sa kaso, at ang mga Member ay nagtatrabaho sa mga kasong kaya nilang buksan.",
        },
        {
          heading: "Magbigay ng access sa kaso.",
          body: "Pagkasunduan kung aling mga kaso ang hahawakan ng kasamahan, saka magbigay ng View, Edit, o Manage na access sa bawat isa bago ka magbahagi ng materyal.",
        },
      ],
      related: ["rolesAndPermissions"],
    },
    legalTerminal: {
      heading: "Legal case analysis: tingnan ang bawat panig ng kaso sa iisang view",
      title: "Legal Case Analysis Terminal para sa mga Abogado sa Pilipinas",
      description: "Paghambingin ang salaysay ng bawat partido, subukin ang iyong posisyon laban sa kabilang panig, at timbangin ang ebidensya sa iisang view na ikaw ang nag-ayos. Ipinakita gamit ang isang kathang-isip na kaso ng illegal dismissal.",
      intro: "Para sa mga abogado sa Pilipinas na naghahanda ng kaso. Sa Legal Terminal, maaari mong ayusin nang magkakatabi ang mga pane ng case intelligence, saka i-save ang layout at buksan itong muli sa anumang device. Gumagamit ang mga preview sa ibaba ng isang kathang-isip na kaso ng illegal dismissal.",
      sections: [
        {
          label: "Kathang-isip na walkthrough",
          pane: "caseReconstruction",
          heading: "Paghiwalayin ang mga salaysay.",
          body: "Gumagawa ang Case Reconstruction ng timeline mula sa mga dokumento ng kaso at minamarkahan kung may pinagmulang dokumento o pinagtatalunan ang bawat pangyayari. Dito, sinasabi ng employer na iniwan ng empleyado ang trabaho mula 4 Agosto, at ang termination letter lang ang nagsasabi nito.",
        },
        {
          pane: "redTeam",
          heading: "Subukin ang iyong posisyon.",
          body: "Inihahanay ng Red Team ang mga argumentong malamang gamitin ng employer, gaya ng pagliban nang walang paalam at kawalan ng nakasulat na protesta, para maihanda mo ang tugon bago pa nila ito iharap.",
        },
        {
          pane: "decisions",
          heading: "Timbangin ang ebidensya.",
          body: "Ipinapakita ng Decisions ang mga konklusyon sa pinakahuling sagot ng AI, ang ebidensya para sa bawat isa, at ang alternatibong tinanggihan nito. Suriin ang bawat punto laban sa payroll records at sa mga sulat bago mo ito pagbatayan.",
        },
        {
          pane: "command",
          heading: "Bantayan ang mga panganib.",
          body: "Nakalista sa case summary ang mga partido, ang mga claim, at ang risk register. Sa halimbawang ito, minarkahan ang deadline ng position paper dahil kinalkula lang ito at hindi pa kumpirmado.",
        },
      ],
      caption: "Isang kathang-isip na kaso ng illegal dismissal, sinuri pane por pane.",
      related: ["caseWorkspace"],
    },
    plansAndPricing: {
      heading: "Mga plano ng legal software para sa mga abogado at law firm sa Pilipinas",
      title: "Presyo ng Legal Software para sa mga Abogado sa Pilipinas",
      description: "Alamin kung ano ang dapat timbangin sa pagpili ng ilovelawyer plan sa Pilipinas, mula sa dami ng iyong kaso hanggang sa laki ng iyong team, at kung saan makikita ang presyo at mga tuntunin sa pagsingil.",
      intro: "Paghambingin ang inaasahang dami ng kaso, ang laki ng iyong team, at kung gaano kadalas mong gagamitin ang research na tinutulungan ng AI, saka suriin ang mga tuntunin ng plan na makikita sa iyong account.",
      sections: [
        {
          heading: "Ano ang dapat kong timbangin sa pagpili ng plan?",
          body: "Isipin kung ilang kaso ang inaasahan mong hawakan, ilang kasamahan ang makakasama mo, at kung gaano kadalas mong gagamitin ang research na tinutulungan ng AI.",
        },
        {
          heading: "Saan ko makikita ang presyo at mga tuntunin sa pagsingil?",
          body: "Kung may ipinapakitang plan sa iyong account, suriin ang presyo, mga kasama, at mga tuntunin sa pagsingil bago mag-subscribe. Gamitin ang Help kung may hindi malinaw.",
        },
        {
          heading: "Saan ako makapagtatanong tungkol sa aking mga opsyon?",
          body: "Bisitahin ang Help Center kung may tanong ka tungkol sa mga plan o sa access sa account.",
        },
      ],
      related: ["helpCentre"],
    },
    researchLibrary: {
      heading: "Maghanap sa Philippine jurisprudence, republic acts, at mga codal",
      title: "Paghahanap ng Philippine Jurisprudence at Republic Acts",
      description: "Mag-browse sa Philippine jurisprudence at republic acts, maghanap ayon sa pamagat ng kaso, G.R. number, o R.A. number, at buksan ang mga codal. Research library para sa mga abogado sa Pilipinas.",
      intro: "Para sa mga abogado sa Pilipinas na nagre-research ng kaso. Hanapin ang mga desisyon at republic act, buksan ang mga codal, at basahin nang buo ang bawat source bago mo ito sipiin.",
      sections: [
        {
          heading: "Mag-browse o maghanap.",
          body: "Mag-browse sa Philippine jurisprudence at republic acts, o maghanap ayon sa pamagat ng kaso, G.R. number, o R.A. number.",
        },
        {
          heading: "Buksan ang mga codal.",
          body: "Diretsong puntahan ang walang anotasyong teksto ng mga codal, gaya ng Civil Code, Revised Penal Code, Labor Code, at 1987 Constitution.",
        },
        {
          heading: "Basahin nang buo ang source.",
          body: "Buksan mismo ang desisyon o ang batas bago mo ito sipiin, at tiyaking ang tekstong sinisipi mo ang naaangkop sa iyong kaso.",
        },
        {
          label: "Kathang-isip na halimbawa",
          heading: "Gumawa ng tala ng source.",
          body: "Para sa isang kathang-isip na kaso ng illegal dismissal, itala ang mga desisyong nakita mo tungkol sa notice requirement, ang siping may kinalaman sa iyong kaso, at ang kailangan mo pang basahin.",
        },
      ],
      related: ["aiConsultation"],
    },
    rolesAndPermissions: {
      heading: "Mga role at permission sa law firm: Owner, Admin, at Member",
      title: "Mga Role at Permission para sa mga Law Firm sa Pilipinas",
      description: "Alamin kung ano ang kayang gawin ng mga Owner, Admin, at Member sa isang ilovelawyer firm workspace, sino ang makapagbubukas ng bawat kaso, at paano nananatili sa mga idinagdag mo ang mga confidential na kaso.",
      intro: "Para sa mga law firm sa Pilipinas. Sumasali ang bawat kasamahan sa iyong firm workspace na may role, at may sariling access ang bawat kaso, para tamang tao ang humahawak sa tamang kaso.",
      sections: [
        {
          heading: "Owner.",
          body: "Namamahala sa firm workspace, nag-iimbita ng mga kasamahan, at maaaring mamahala ng access sa bawat kaso. Pumipili ang Owner ng kahalili bago umalis sa firm.",
        },
        {
          heading: "Admin.",
          body: "Nag-iimbita ng mga kasamahan at tumutulong sa pamamahala ng firm workspace, kasama ang pag-edit ng mga kaso at pagbabago kung sino ang may access sa mga ito.",
        },
        {
          heading: "Member.",
          body: "Nagtatrabaho sa mga kaso ng firm. Makikita ng lahat sa firm ang isang kaso maliban kung confidential ito, at maaaring i-edit ng Member ang kasong siya ang gumawa.",
        },
        {
          heading: "Access sa kaso.",
          body: "Bigyan ang kasamahan ng View, Edit, o Manage na access sa isang kaso. Markahang confidential ang kaso para maitago ito sa lahat maliban sa Owner at sa mga idinagdag mo.",
        },
      ],
      related: ["inviteYourTeam", "firmSettings"],
    },
  },
}

const REGIONAL_FOOTER_COPY: Record<RegionalFooterTenant, Partial<Record<SupportedLanguage, RegionalFooterCopy>>> = {
  PH: { en: PH_EN, tl: PH_TL },
  KR: { ko: KR_KO, en: KR_EN },
}

/** The tenant's footer-page copy in `language`, or in the tenant's default language when that
 * language has none (Tagalog on the PH site reads the English pages). */
export function getRegionalFooterCopy(tenant: RegionalFooterTenant, language?: string | null): RegionalFooterCopy & { language: SupportedLanguage } {
  const copies = REGIONAL_FOOTER_COPY[tenant]
  const requested = language ?? null
  const resolved = isSupportedLanguage(requested) && copies[requested] ? requested : getTenantCodeConfig(tenant).defaultLanguage
  return { ...copies[resolved]!, language: resolved }
}
