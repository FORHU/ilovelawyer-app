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
      heading: "Keep every document tied to the facts it supports",
      title: "Case Files for Philippine Lawyers",
      description: "See how Philippine lawyers can keep a matter’s documents and key dates in one case, and spot gaps and conflicting records before a review.",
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
      heading: "Review a case with its sources, chat, and work product in one place",
      title: "Case Workspace for Philippine Lawyers",
      description: "See how Philippine lawyers can review a matter in one case workspace, with the case’s documents, AI chat, and generated work product side by side.",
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
      heading: "From the facts of a case to cited research",
      title: "AI Legal Consultation for Philippine Lawyers",
      description: "See how Philippine lawyers can turn case facts into a research question, get an answer that cites Philippine jurisprudence, and check each source.",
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
      heading: "See every side of a case in one view you set up",
      title: "Legal Terminal for Philippine Lawyers",
      description: "See how Philippine lawyers can use the Legal Terminal to compare accounts, test a position against the other side’s likely argument, and weigh the evidence, using a fictional illegal dismissal case.",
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
      heading: "Build a source record you can return to",
      title: "Research Library for Philippine Lawyers",
      description: "Keep a practical record of legal sources, relevant passages, and follow-up checks for a matter.",
      intro: "Keep the original reference, relevant passage, and next check together for each research question.",
      sections: [
        {
          heading: "Keep a source note.",
          body: "Record the title, citation or reference, and where to find the original. Note which passage bears on your question.",
        },
        {
          label: "Fictional example",
          heading: "Make the source useful.",
          body: "Record where a notice clause came from and confirm it is from the signed agreement before using it in a fictional review.",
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
      heading: "사건 문서를 사실관계와 연결해 정리하세요",
      title: "한국 변호사를 위한 사건 파일 정리",
      description: "사건 기록과 문서를 한곳에서 관리하고, 주요 일자와 추가로 확인할 증거를 정리하는 방법을 살펴보세요.",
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
      heading: "사건 검토의 목표를 정하고 다음 할 일까지 기록하세요",
      title: "한국 변호사를 위한 사건 작업 공간",
      description: "사건 검토에서 무엇을 판단할지 정하고, 판단에 영향을 줄 쟁점의 우선순위와 다음에 할 일을 정리하는 방법을 살펴보세요.",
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
      heading: "핵심 사실에서 출발해 법령과 판례로 답을 찾으세요",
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
      heading: "당사자 설명과 근거를 한눈에 비교하세요",
      title: "한국 변호사를 위한 리걸 터미널",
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
      heading: "확인한 법률 자료를 다시 찾기 쉽게 정리하세요",
      title: "한국 변호사를 위한 리서치 라이브러리",
      description: "사건과 관련된 법률 자료의 출처, 핵심 부분, 추가 확인 사항을 정리하는 방법을 살펴보세요.",
      intro: "원문을 찾을 수 있는 정보와 관련 부분, 다음에 확인할 사항을 함께 기록하세요.",
      sections: [
        {
          heading: "자료의 출처를 기록하세요.",
          body: "제목과 인용 정보, 원문을 찾을 수 있는 위치를 적으세요. 검토 중인 질문과 관련된 부분도 표시하세요.",
        },
        {
          label: "가상 사례",
          heading: "원문이 무엇인지 기록하세요.",
          body: "가상의 납품 분쟁이라면 검토 중인 통지 조항이 당사자가 서명한 계약서에 있는지 확인하세요.",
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
      heading: "Keep each case document tied to the facts it supports",
      title: "Case Files for Korean Lawyers",
      description: "See how to keep case records and documents in one place, and organize the key dates and the evidence you still need to check.",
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
      heading: "Set the goal of each case review and record what comes next",
      title: "Case Workspace for Korean Lawyers",
      description: "See how to decide what a case review needs to determine, prioritize the issues that could change it, and record what to do next.",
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
      heading: "Start from the facts and find answers in Korean law",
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
      heading: "Compare the parties’ accounts and their evidence side by side",
      title: "Legal Terminal for Korean Lawyers",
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
      heading: "Keep the legal sources you’ve checked easy to find again",
      title: "Research Library for Korean Lawyers",
      description: "See how to record the source, key passages, and follow-up checks for legal materials related to a case.",
      intro: "Record where to find the original, the relevant passage, and what to check next, all in one place.",
      sections: [
        {
          heading: "Record the source.",
          body: "Note the title, citation, and where to find the original. Mark the passages relevant to the question you’re reviewing.",
        },
        {
          label: "Fictional example",
          heading: "Record what the original is.",
          body: "In a fictional delivery dispute, check that the notice clause you’re reviewing appears in the contract the parties signed.",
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
      heading: "Iugnay ang bawat dokumento sa katotohanang sinusuportahan nito",
      title: "Mga Case File para sa mga Abogado sa Pilipinas",
      description: "Alamin kung paano pagsamahin ng mga abogado sa Pilipinas ang mga dokumento at mahahalagang petsa ng isang matter sa iisang kaso, at makita ang mga puwang at magkasalungat na rekord bago ang review.",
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
      heading: "Suriin ang kaso kasama ang mga source, chat, at work product nito sa iisang lugar",
      title: "Case Workspace para sa mga Abogado sa Pilipinas",
      description: "Alamin kung paano masusuri ng mga abogado sa Pilipinas ang isang matter sa iisang case workspace, kung saan magkakatabi ang mga dokumento ng kaso, ang AI chat, at ang nabuong work product.",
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
      heading: "Mula sa mga katotohanan ng kaso hanggang sa research na may sinipi",
      title: "AI Legal Consultation para sa mga Abogado sa Pilipinas",
      description: "Alamin kung paano gawing research question ng mga abogado sa Pilipinas ang mga katotohanan ng kaso, makakuha ng sagot na sumisipi ng jurisprudence ng Pilipinas, at suriin ang bawat source.",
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
      heading: "Tingnan ang bawat panig ng kaso sa iisang view na ikaw ang nag-ayos",
      title: "Legal Terminal para sa mga Abogado sa Pilipinas",
      description: "Alamin kung paano gamitin ng mga abogado sa Pilipinas ang Legal Terminal para paghambingin ang mga salaysay, subukin ang posisyon laban sa malamang na argumento ng kabilang panig, at timbangin ang ebidensya, gamit ang isang kathang-isip na kaso ng illegal dismissal.",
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
      heading: "Bumuo ng rekord ng mga source na mababalikan mo",
      title: "Research Library para sa mga Abogado sa Pilipinas",
      description: "Magtabi ng praktikal na rekord ng mga legal source, kaugnay na sipi, at mga follow-up na pagsusuri para sa isang matter.",
      intro: "Pagsamahin para sa bawat research question ang orihinal na reference, ang kaugnay na sipi, at ang susunod na susuriin.",
      sections: [
        {
          heading: "Gumawa ng tala ng source.",
          body: "Itala ang pamagat, citation o reference, at kung saan makikita ang orihinal. Tandaan kung aling sipi ang may kinalaman sa iyong tanong.",
        },
        {
          label: "Kathang-isip na halimbawa",
          heading: "Gawing kapaki-pakinabang ang source.",
          body: "Itala kung saan nanggaling ang isang notice clause at kumpirmahing mula ito sa pinirmahang kasunduan bago ito gamitin sa isang kathang-isip na pagsusuri.",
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
