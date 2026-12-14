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
      heading: "Get help with your ilovelawyer Philippines account",
      title: "Philippines Help Center and FAQ",
      description: "Get help signing in to ilovelawyer Philippines, resetting your password, and asking about account access.",
      intro: "Find sign-in, password reset, and contact information in one place.",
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
          heading: "How do I contact ilovelawyer?",
          body: ["Email ", contact, " with the step you reached and any error message, with personal and case details removed. Keep passwords, client files, and private case details out of the email."],
        },
        {
          heading: "Tell us where you got stuck.",
          body: "Include the step and any error message with personal information removed. Keep client files, passwords, and private case details out of email.",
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
      heading: "Keep matter dates clear and traceable",
      title: "Calendar and Matter Dates for Philippine Lawyers",
      description: "Record key matter dates, identify their sources, and check what remains unconfirmed.",
      intro: "Record what each date is for, where it came from, and whether it has been confirmed.",
      sections: [
        {
          heading: "Record the source and status.",
          body: "Note whether a date came from an order, correspondence, or your team’s review plan.",
        },
        {
          label: "Fictional example",
          heading: "Confirm the date.",
          body: "If a fictional email proposes a meeting, keep it tentative until the parties confirm. Verify any deadline independently.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "Prepare documents for case review",
      title: "Preparing Documents for ilovelawyer Philippines",
      description: "Review which documents you need, check what you may share, and find help with document questions.",
      intro: "Gather the relevant documents and confirm you have the right versions.",
      sections: [
        {
          heading: "Check before you add a file.",
          body: "Confirm what your firm permits and which formats the workspace accepts before adding material.",
        },
        {
          heading: "Check each document.",
          body: "Make sure it belongs to the right matter and that you have the correct version.",
        },
        {
          heading: "Ask about upload requirements.",
          body: "Check the instructions available to you or ask for help before trying an unfamiliar file type. Keep client documents and private case details out of support emails.  ",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "Coordinate changes to your firm workspace",
      title: "Firm Settings for Philippine Lawyers",
      description: "Find where to start with a personal account question or a firm workspace change.",
      intro: "Work out who will be affected and agree on the change with the person responsible for your firm workspace.",
      sections: [
        {
          heading: "Start in the right place.",
          body: "Use Help for a personal sign-in problem. For a firm change, identify the workspace and the people it affects.",
        },
        {
          heading: "Your own account.",
          body: "Use the email associated with your account when signing in. If you’re locked out, start at the Help Center.",
        },
        {
          heading: "Your firm workspace.",
          body: "Note which workspace and people are affected, then ask the person coordinating the workspace how to request the change.  ",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "Get your team ready to work on a matter",
      title: "Team Access for Philippine Law Firms",
      description: "See what to confirm about an individual account, firm workspace access, and matter access before a colleague joins.",
      intro: "Decide which colleagues need their own account, what workspace they’ll use, and which matters they should handle.",
      sections: [
        {
          heading: "Agree on access first.",
          body: "Ask your firm’s contact how each colleague should get started. Confirm which cases they need before sharing material.",
        },
        {
          heading: "Confirm account access.",
          body: "Ask your firm’s contact how the colleague should get started with their own account.",
        },
        {
          heading: "Confirm matter access.",
          body: "Agree which matters they need and what they should do there before sharing material.  ",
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
      heading: "Choose what matters in a lawyer workspace plan",
      title: "Plans and Pricing for Philippine Lawyers",
      description: "See what to consider when evaluating an ilovelawyer lawyer workspace subscription in the Philippines.",
      intro: "Compare the work you expect to take on and how often you expect to use AI-assisted research.",
      sections: [
        {
          heading: "Check the terms offered to your account.",
          body: "If your account shows a plan, review its price, inclusions and billing terms before you subscribe. Use Help if anything is unclear.",
        },
        {
          heading: "Where can I ask about my options?",
          body: "Visit the Help Center if you have a question about plans or account access.  ",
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
      heading: "Get the right people to the right matters",
      title: "Roles and Permissions for Philippine Lawyers",
      description: "Check who can help with access to your lawyer account, firm workspace, or an individual matter.",
      intro: "Confirm who needs access to a workspace and what they need to do on a specific case.",
      sections: [
        {
          heading: "Follow up on missing access.",
          body: "Check your account and ask the person coordinating the matter which access you should have.",
        },
        {
          heading: "Confirm workspace access.",
          body: "Check which workspace you should use and who at your firm coordinates access.",
        },
        {
          heading: "Confirm matter access.",
          body: "If you can sign in but can’t find an expected matter, check the account you used and ask the person coordinating the matter about the access you need.  ",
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
      heading: "ilovelawyer 한국 계정 이용 안내",
      title: "한국 변호사 서비스 고객센터 및 FAQ",
      description: "ilovelawyer 한국 변호사 서비스의 로그인, 비밀번호 재설정, 계정 문의 방법을 확인하세요.",
      intro: "로그인과 비밀번호 재설정 방법, 계정 문제를 문의할 곳을 확인하세요.",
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
          heading: "어디에 문의하나요?",
          body: [contact, "로 진행하던 단계와 오류 내용을 알려 주세요. 이메일에서 개인정보와 사건 정보를 지우고, 비밀번호나 의뢰인 자료는 보내지 마세요."],
        },
        {
          heading: "어느 단계에서 문제가 발생했는지 알려 주세요.",
          body: "문의할 때는 오류 내용에서 개인정보를 지우고, 비밀번호와 의뢰인 자료는 보내지 마세요.",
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
      heading: "사건 일정의 근거와 확정 여부를 확인하세요",
      title: "한국 변호사를 위한 사건 일정 관리",
      description: "사건의 주요 일자와 출처를 정리하고, 확정되지 않은 일정을 확인하는 방법을 살펴보세요.",
      intro: "사건 관련 일자마다 출처와 확정 여부를 기록하세요. 기한은 활용하기 전에 별도로 확인하세요.",
      sections: [
        {
          heading: "일자의 근거와 상태를 기록하세요.",
          body: "법원 문서, 서신, 내부 검토 계획 등 일자의 출처를 적으세요.",
        },
        {
          label: "가상 사례",
          heading: "일정의 출처를 확인하세요.",
          body: "가상의 이메일에 회의 날짜가 제안돼 있다면, 참석자가 동의했는지 확인한 뒤 확정으로 표시하세요.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "사건 검토에 필요한 문서를 준비하세요",
      title: "ilovelawyer 한국 서비스의 문서 준비",
      description: "사건에 필요한 문서를 정리하고, 공유할 수 있는 자료의 범위와 문의 방법을 확인하세요.",
      intro: "검토할 문서가 해당 사건의 자료인지, 올바른 버전인지, 사무소에서 공유를 허용하는지 확인하세요.",
      sections: [
        {
          heading: "자료의 범위를 확인하세요.",
          body: "자료를 추가하기 전에 사무소에서 허용하는 자료와 작업공간에서 지원하는 파일 형식을 확인하세요. 문의 메일에 의뢰인 자료를 첨부하지 마세요.",
        },
        {
          heading: "문서와 버전을 확인하세요.",
          body: "해당 사건의 자료인지, 검토할 버전이 맞는지 확인하세요.",
        },
        {
          heading: "업로드 요건을 확인하세요.",
          body: "익숙하지 않은 형식은 안내를 확인하거나 먼저 문의하세요. 문의 이메일에는 의뢰인 문서나 민감한 사건 정보를 넣지 마세요.  ",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "사무소 작업공간 변경은 담당자와 확인하세요",
      title: "한국 변호사를 위한 로펌 설정 안내",
      description: "개인 계정 문의와 사무소 작업공간 변경 요청을 어디에서 시작할지 확인하세요.",
      intro: "개인 계정에 관한 문의인지, 동료에게도 영향을 주는 작업공간 변경인지 먼저 확인하세요.",
      sections: [
        {
          heading: "영향을 받는 사람을 확인하세요.",
          body: "계정에 로그인하기 어렵다면 고객센터를 확인하세요. 사무소 변경은 해당 작업공간과 영향을 받는 사람을 정리해 담당자에게 문의하세요.",
        },
        {
          heading: "개인 계정.",
          body: "계정에 등록한 이메일로 로그인하세요. 로그인에 문제가 있으면 도움말을 확인하세요.",
        },
        {
          heading: "사무소 작업공간.",
          body: "변경하려는 작업공간과 영향을 받는 사람을 정리한 뒤, 사무소 담당자에게 변경 요청 방법을 확인하세요.  ",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "동료가 사건 업무를 시작하기 전에 확인하세요",
      title: "한국 법률사무소의 팀원 이용 안내",
      description: "팀원이 합류하기 전에 개인 계정, 사무소 작업공간, 담당 사건의 접근 범위를 확인하세요.",
      intro: "새로 합류하는 동료가 어떤 계정을 사용하고, 어느 작업공간에서 어떤 사건을 맡을지 정하세요.",
      sections: [
        {
          heading: "자료를 공유하기 전에 역할을 정하세요.",
          body: "개인 계정 이용 방법은 사무소 담당자에게 문의하고, 담당 사건과 필요한 접근 범위를 확인하세요.",
        },
        {
          heading: "개인 계정 이용 방법을 확인하세요.",
          body: "동료가 본인 계정으로 시작하려면 무엇을 해야 하는지 사무소 담당자에게 문의하세요.",
        },
        {
          heading: "사건 접근 범위를 확인하세요.",
          body: "자료를 공유하기 전에 동료가 어떤 사건을 맡고 어떤 업무를 하는지 확인하세요.  ",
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
      heading: "사건 수와 리서치 이용량에 맞춰 요금제를 검토하세요",
      title: "한국 변호사 서비스 플랜 및 요금제",
      description: "ilovelawyer 한국 변호사 작업공간의 구독을 검토할 때 확인할 사항을 살펴보세요.",
      intro: "검토할 사건 수와 AI 법률 리서치 이용 빈도를 기준으로 변호사 작업공간 구독을 살펴보세요.",
      sections: [
        {
          heading: "구독 전에 조건을 확인하세요.",
          body: "계정에 요금제가 표시되면 가격, 포함 항목과 결제 조건을 확인하세요. 궁금한 점은 고객센터에서 문의 방법을 확인하세요.",
        },
        {
          heading: "요금제는 어디에 문의하나요?",
          body: "요금제나 계정 이용에 관한 문의 방법은 도움말에서 확인하세요.  ",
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
      heading: "작업공간과 사건의 접근 범위를 확인하세요",
      title: "한국 변호사를 위한 역할 및 권한 안내",
      description: "개인 계정, 사무소 작업공간, 개별 사건에 필요한 접근 권한을 어디에 확인할지 알아보세요.",
      intro: "사건 업무를 시작하기 전에 어떤 작업공간을 사용해야 하는지, 어떤 자료에 접근해야 하는지 확인하세요.",
      sections: [
        {
          heading: "예상한 사건이 보이지 않나요?",
          body: "사용한 계정을 확인한 뒤 사건 담당자에게 필요한 접근 범위를 문의하세요.",
        },
        {
          heading: "작업공간 접근을 확인하세요.",
          body: "어느 작업공간을 사용해야 하는지, 사무소의 접근 권한 담당자가 누구인지 확인하세요.",
        },
        {
          heading: "사건 접근을 확인하세요.",
          body: "로그인 후 필요한 사건이 보이지 않으면 사용한 계정을 확인하고 사건 담당자에게 필요한 권한을 문의하세요.  ",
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
      heading: "Get help with your ilovelawyer Korea account",
      title: "Korea Help Center and FAQ",
      description: "Find how to sign in, reset your password, and ask about your account on ilovelawyer for Korean lawyers.",
      intro: "Find how to sign in, reset your password, and where to ask about an account problem.",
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
          heading: "Where do I ask for help?",
          body: ["Email ", contact, " with the step you were on and the error you saw. Remove personal and case details from the email, and don’t send passwords or client materials."],
        },
        {
          heading: "Tell us where the problem happened.",
          body: "When you contact us, remove personal information from the error details, and don’t send passwords or client materials.",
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
      heading: "Check where each case date comes from and whether it’s confirmed",
      title: "Case Calendar for Korean Lawyers",
      description: "See how to organize key case dates and their sources, and check which dates aren’t confirmed yet.",
      intro: "Record the source and confirmation status of each case date. Verify deadlines separately before relying on them.",
      sections: [
        {
          heading: "Record each date’s source and status.",
          body: "Note where a date came from, such as a court document, correspondence, or an internal review plan.",
        },
        {
          label: "Fictional example",
          heading: "Check where the date came from.",
          body: "If a fictional email proposes a meeting date, confirm the attendees have agreed before marking it as confirmed.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "Prepare the documents your case review needs",
      title: "Preparing Documents for ilovelawyer Korea",
      description: "Organize the documents your case needs, check what you may share, and find out how to ask for help.",
      intro: "Check that each document belongs to the case, is the right version, and is cleared for sharing by your firm.",
      sections: [
        {
          heading: "Check what you can share.",
          body: "Before adding material, check what your firm permits and which file formats the workspace supports. Don’t attach client materials to support emails.",
        },
        {
          heading: "Check the document and version.",
          body: "Make sure it belongs to the case and is the version you need to review.",
        },
        {
          heading: "Check the upload requirements.",
          body: "For an unfamiliar format, check the instructions or ask us first. Keep client documents and sensitive case details out of support emails.",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "Confirm firm workspace changes with the person in charge",
      title: "Firm Settings for Korean Lawyers",
      description: "Find where to start with a personal account question or a request to change your firm workspace.",
      intro: "First check whether it’s a question about your own account or a workspace change that also affects colleagues.",
      sections: [
        {
          heading: "Identify who is affected.",
          body: "If you have trouble signing in, visit the Help Center. For a firm change, list the workspace and the people affected, then contact the person in charge.",
        },
        {
          heading: "Your account.",
          body: "Sign in with the email registered to your account. If you have trouble signing in, check Help.",
        },
        {
          heading: "Your firm workspace.",
          body: "List the workspace you want to change and the people affected, then ask your firm’s contact how to request the change.",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "Check before a colleague starts work on a case",
      title: "Team Access for Korean Law Firms",
      description: "Before a team member joins, confirm their individual account, firm workspace, and access to the cases they’ll handle.",
      intro: "Decide which account a new colleague will use, which workspace they’ll work in, and which cases they’ll handle.",
      sections: [
        {
          heading: "Set roles before sharing material.",
          body: "Ask your firm’s contact how to set up an individual account, and confirm which cases they’ll handle and what access they need.",
        },
        {
          heading: "Check how to get an individual account.",
          body: "Ask your firm’s contact what your colleague needs to do to start with their own account.",
        },
        {
          heading: "Check case access.",
          body: "Before sharing material, confirm which cases your colleague will handle and what work they’ll do.",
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
      heading: "Choose a plan based on your caseload and research needs",
      title: "Plans and Pricing for Korean Lawyers",
      description: "See what to check when considering a subscription to the ilovelawyer lawyer workspace in Korea.",
      intro: "Consider a lawyer workspace subscription based on how many cases you’ll review and how often you’ll use AI legal research.",
      sections: [
        {
          heading: "Check the terms before you subscribe.",
          body: "If your account shows a plan, check its price, inclusions, and billing terms. If anything is unclear, see the Help Center for how to contact us.",
        },
        {
          heading: "Where can I ask about plans?",
          body: "See Help for how to ask about plans or account access.",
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
      heading: "Check your access to workspaces and cases",
      title: "Roles and Permissions for Korean Lawyers",
      description: "Find out where to confirm the access you need to your account, your firm workspace, and individual cases.",
      intro: "Before starting work on a case, check which workspace you should use and which materials you need access to.",
      sections: [
        {
          heading: "Can’t see a case you expected?",
          body: "Check which account you used, then ask the person handling the case about the access you need.",
        },
        {
          heading: "Check workspace access.",
          body: "Check which workspace you should use and who at your firm manages access.",
        },
        {
          heading: "Check case access.",
          body: "If you can sign in but can’t see a case you need, check the account you used and ask the person handling the case for the access you need.",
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
      heading: "Humingi ng tulong sa iyong ilovelawyer Philippines account",
      title: "Philippines Help Center at FAQ",
      description: "Humingi ng tulong sa pag-sign in sa ilovelawyer Philippines, pag-reset ng password, at mga tanong tungkol sa access sa account.",
      intro: "Hanapin sa iisang lugar ang impormasyon tungkol sa pag-sign in, pag-reset ng password, at pakikipag-ugnayan.",
      sections: [
        {
          heading: "Paano ako magsa-sign in?",
          body: "Gamitin ang email na naka-link sa iyong account.",
        },
        {
          heading: "Paano kung nakalimutan ko ang password ko?",
          body: [{ href: "/forgot-password", label: "I-reset ang iyong password" }, "."],
        },
        {
          heading: "Paano ako makikipag-ugnayan sa ilovelawyer?",
          body: ["Mag-email sa ", contact, " at sabihin ang hakbang na naabot mo at ang anumang error message, nang inalis ang personal at case details. Huwag isama sa email ang mga password, client file, at pribadong detalye ng kaso."],
        },
        {
          heading: "Sabihin sa amin kung saan ka natigil.",
          body: "Isama ang hakbang at ang anumang error message, nang inalis ang personal na impormasyon. Huwag isama sa email ang mga client file, password, at pribadong detalye ng kaso.",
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
      heading: "Panatilihing malinaw at nasusubaybayan ang mga petsa ng matter",
      title: "Kalendaryo at mga Petsa ng Matter para sa mga Abogado sa Pilipinas",
      description: "Itala ang mahahalagang petsa ng matter, tukuyin ang pinagmulan ng mga ito, at alamin kung alin ang hindi pa kumpirmado.",
      intro: "Itala kung para saan ang bawat petsa, saan ito nanggaling, at kung nakumpirma na ito.",
      sections: [
        {
          heading: "Itala ang pinagmulan at status.",
          body: "Tandaan kung ang petsa ay mula sa isang order, sulat, o review plan ng iyong team.",
        },
        {
          label: "Kathang-isip na halimbawa",
          heading: "Kumpirmahin ang petsa.",
          body: "Kung may kathang-isip na email na nagmumungkahi ng meeting, panatilihin itong pansamantala hanggang kumpirmahin ng mga partido. Beripikahin nang hiwalay ang anumang deadline.",
        },
      ],
      related: ["caseWorkspace"],
    },
    documentUpload: {
      heading: "Ihanda ang mga dokumento para sa case review",
      title: "Paghahanda ng mga Dokumento para sa ilovelawyer Philippines",
      description: "Alamin kung aling mga dokumento ang kailangan mo, kung ano ang maaari mong ibahagi, at kung saan hihingi ng tulong sa mga tanong tungkol sa dokumento.",
      intro: "Tipunin ang mga kaugnay na dokumento at tiyaking tama ang mga bersyon mo.",
      sections: [
        {
          heading: "Suriin muna bago magdagdag ng file.",
          body: "Alamin kung ano ang pinapayagan ng iyong firm at kung aling mga format ang tinatanggap ng workspace bago magdagdag ng materyal.",
        },
        {
          heading: "Suriin ang bawat dokumento.",
          body: "Tiyaking kabilang ito sa tamang matter at tama ang bersyon nito.",
        },
        {
          heading: "Magtanong tungkol sa mga kinakailangan sa pag-upload.",
          body: "Tingnan ang mga tagubiling available sa iyo o humingi ng tulong bago subukan ang isang hindi pamilyar na uri ng file. Huwag isama sa mga support email ang mga dokumento ng kliyente at pribadong detalye ng kaso.",
        },
      ],
      related: ["caseFiles", "helpCentre"],
    },
    firmSettings: {
      heading: "I-coordinate ang mga pagbabago sa workspace ng iyong firm",
      title: "Firm Settings para sa mga Abogado sa Pilipinas",
      description: "Alamin kung saan magsisimula sa isang tanong tungkol sa personal na account o sa pagbabago sa workspace ng firm.",
      intro: "Alamin kung sino ang maaapektuhan at pagkasunduan ang pagbabago kasama ang taong namamahala sa workspace ng iyong firm.",
      sections: [
        {
          heading: "Magsimula sa tamang lugar.",
          body: "Gamitin ang Help para sa problema sa personal na pag-sign in. Para sa pagbabago sa firm, tukuyin ang workspace at ang mga taong maaapektuhan nito.",
        },
        {
          heading: "Ang sarili mong account.",
          body: "Gamitin ang email na naka-link sa iyong account kapag nagsa-sign in. Kung hindi ka makapasok, magsimula sa Help Center.",
        },
        {
          heading: "Ang workspace ng iyong firm.",
          body: "Itala kung aling workspace at sinong mga tao ang apektado, pagkatapos ay tanungin ang taong nagko-coordinate ng workspace kung paano hilingin ang pagbabago.",
        },
      ],
      related: ["rolesAndPermissions", "helpCentre"],
    },
    inviteYourTeam: {
      heading: "Ihanda ang iyong team na magtrabaho sa isang matter",
      title: "Team Access para sa mga Law Firm sa Pilipinas",
      description: "Alamin kung ano ang dapat kumpirmahin tungkol sa indibidwal na account, access sa workspace ng firm, at access sa matter bago sumali ang isang kasamahan.",
      intro: "Pagpasyahan kung aling mga kasamahan ang nangangailangan ng sariling account, anong workspace ang gagamitin nila, at aling mga matter ang hahawakan nila.",
      sections: [
        {
          heading: "Pagkasunduan muna ang access.",
          body: "Tanungin ang contact ng iyong firm kung paano dapat magsimula ang bawat kasamahan. Kumpirmahin kung aling mga kaso ang kailangan nila bago magbahagi ng materyal.",
        },
        {
          heading: "Kumpirmahin ang access sa account.",
          body: "Tanungin ang contact ng iyong firm kung paano dapat magsimula ang kasamahan gamit ang sarili niyang account.",
        },
        {
          heading: "Kumpirmahin ang access sa matter.",
          body: "Pagkasunduan kung aling mga matter ang kailangan nila at kung ano ang dapat nilang gawin doon bago magbahagi ng materyal.",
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
      heading: "Piliin kung ano ang mahalaga sa isang lawyer workspace plan",
      title: "Mga Plano at Presyo para sa mga Abogado sa Pilipinas",
      description: "Alamin kung ano ang dapat isaalang-alang kapag sinusuri ang isang ilovelawyer lawyer workspace subscription sa Pilipinas.",
      intro: "Paghambingin ang trabahong inaasahan mong hawakan at kung gaano kadalas mong inaasahang gamitin ang AI-assisted research.",
      sections: [
        {
          heading: "Suriin ang mga tuntuning iniaalok sa iyong account.",
          body: "Kung may planong ipinapakita ang iyong account, suriin ang presyo, mga kasama, at mga tuntunin sa pagsingil nito bago mag-subscribe. Gamitin ang Help kung may hindi malinaw.",
        },
        {
          heading: "Saan ako puwedeng magtanong tungkol sa mga opsyon ko?",
          body: "Bisitahin ang Help Center kung may tanong ka tungkol sa mga plano o access sa account.",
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
      heading: "Dalhin ang mga tamang tao sa mga tamang matter",
      title: "Mga Role at Pahintulot para sa mga Abogado sa Pilipinas",
      description: "Alamin kung sino ang makatutulong sa access sa iyong lawyer account, workspace ng firm, o isang partikular na matter.",
      intro: "Kumpirmahin kung sino ang nangangailangan ng access sa isang workspace at kung ano ang kailangan nilang gawin sa isang partikular na kaso.",
      sections: [
        {
          heading: "I-follow up ang kulang na access.",
          body: "Suriin ang iyong account at tanungin ang taong nagko-coordinate ng matter kung anong access ang dapat mayroon ka.",
        },
        {
          heading: "Kumpirmahin ang access sa workspace.",
          body: "Alamin kung aling workspace ang dapat mong gamitin at kung sino sa iyong firm ang nagko-coordinate ng access.",
        },
        {
          heading: "Kumpirmahin ang access sa matter.",
          body: "Kung nakakapag-sign in ka pero hindi mo makita ang inaasahang matter, suriin ang account na ginamit mo at tanungin ang taong nagko-coordinate ng matter tungkol sa access na kailangan mo.",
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
