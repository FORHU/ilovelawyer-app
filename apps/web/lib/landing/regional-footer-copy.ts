import type { RegionalFooterPage, RegionalFooterTenant } from "@/config/public-footer-pages"

type InlineLink = {
  href: `/forgot-password` | `mailto:${string}`
  label: string
}

type Section = {
  label?: string
  heading: string
  body: string | readonly (string | InlineLink)[]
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

export const REGIONAL_PAGE_UI = {
  PH: {
    signIn: "Sign in",
    signUp: "Create an account",
    resetPassword: "Reset your password",
    audience: "For Philippine lawyers",
    skip: "Skip to content",
  },
  KR: {
    signIn: "로그인",
    signUp: "계정 만들기",
    resetPassword: "비밀번호 재설정",
    audience: "한국 변호사를 위한 안내",
    skip: "본문으로 건너뛰기",
  },
} satisfies Record<RegionalFooterTenant, { signIn: string; signUp: string; resetPassword: string; audience: string; skip: string }>

export const REGIONAL_FOOTER_COPY: Record<RegionalFooterTenant, Record<RegionalFooterPage, PageCopy>> = {
  PH: {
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
      heading: "Get the right documents ready for case review",
      title: "Case Files for Philippine Lawyers",
      description: "See how to organize matter documents, key dates, and open evidence questions for a case review.",
      intro: "Organize matter documents around the facts they support. Make gaps and conflicting dates easy to spot.",
      sections: [
        {
          heading: "List the key documents.",
          body: "Note what each document relates to and what it can support.",
        },
        {
          heading: "Connect documents to events.",
          body: "Record dates and flag any conflicting account.",
        },
        {
          label: "Fictional example",
          heading: "Compare the records.",
          body: "In a fictional dispute, line up the delivery note and the buyer’s email. Mark which version or receipt you still need to find.",
        },
      ],
      related: ["caseWorkspace"],
    },
    caseWorkspace: {
      heading: "Turn your case review into a next step",
      title: "Case Workspace for Philippine Lawyers",
      description: "Plan a matter review, identify questions that could affect your decision, and record the next step.",
      intro: "Identify the decision you need to make and the questions that could change it.",
      sections: [
        {
          heading: "Define the decision.",
          body: "Write down what you need to decide before taking the next step.",
        },
        {
          heading: "Prioritize the checks.",
          body: "Identify which facts or sources could change your view.",
        },
        {
          label: "Fictional example",
          heading: "Set the next task.",
          body: "If a supplier proposes different delivery dates, check which orders the change covers before deciding how to respond.",
        },
      ],
      related: ["caseFiles"],
    },
    aiConsultation: {
      heading: "Start legal research with a sharper question",
      title: "AI Legal Consultation for Philippine Lawyers",
      description: "See how Philippine lawyers can frame a research question, review an AI-assisted response, and check the original sources.",
      intro: "For Philippine lawyers preparing a matter. Turn the facts into a research question and decide what to verify before relying on a response. For advice about your own matter, speak with a qualified lawyer.",
      sections: [
        {
          label: "Fictional example",
          heading: "Start with one issue.",
          body: "In a fictional delivery dispute, ask what records would establish when the buyer received notice. Review any cited source yourself.",
        },
        {
          heading: "Review the response.",
          body: "Check the original material and any cited authority before relying on the answer. The workspace is for legal professionals. For advice about your own matter, speak with a qualified lawyer.  ",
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
      heading: "Examine the same dispute from different angles",
      title: "Legal Terminal for Philippine Lawyers",
      description: "Walk through a fictional matter and see how to review competing accounts, supporting material, and questions still open.",
      intro: "Use a fictional walkthrough to compare accounts, review supporting records, and identify what needs another look.",
      sections: [
        {
          label: "Fictional walkthrough",
          heading: "Separate the accounts.",
          body: "In a fictional delivery dispute, the supplier and buyer give different dates for receipt. Identify the record that could resolve the difference.",
        },
        {
          heading: "Check the evidence.",
          body: "Record what each account relies on and decide which record would help clarify when the notice arrived.  ",
        },
      ],
      caption: "Illustrated review of a fictional delivery notice dispute.",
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
  KR: {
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
      heading: "사건 검토에 필요한 문서부터 정리하세요",
      title: "한국 변호사를 위한 사건 파일 정리",
      description: "사건 검토에 필요한 문서와 주요 일자를 정리하고, 추가로 확인할 증거를 파악하는 방법을 살펴보세요.",
      intro: "주요 사실을 어떤 문서가 뒷받침하는지 정리하고, 일자가 서로 다르거나 빠진 기록이 있으면 표시하세요.",
      sections: [
        {
          heading: "주요 문서를 확인하세요.",
          body: "문서마다 어떤 사실과 관련이 있는지 적어 두세요.",
        },
        {
          heading: "문서와 사건 경과를 연결하세요.",
          body: "주요 일자를 기록하고 서로 다른 설명이 있으면 표시하세요.",
        },
        {
          label: "가상 사례",
          heading: "두 기록을 비교하세요.",
          body: "가상의 납품 분쟁에서 납품 확인서와 구매자의 이메일을 대조하고, 추가로 확인할 기록을 적으세요.",
        },
      ],
      related: ["caseWorkspace"],
    },
    caseWorkspace: {
      heading: "사건을 검토하고 다음 할 일을 정하세요",
      title: "한국 변호사를 위한 사건 작업 공간",
      description: "사건 검토 목표를 정하고, 판단에 영향을 줄 쟁점과 다음에 할 일을 정리하세요.",
      intro: "이번 검토에서 무엇을 판단할지 정하고, 판단에 영향을 줄 사실과 질문부터 살펴보세요.",
      sections: [
        {
          heading: "검토 목표를 정하세요.",
          body: "다음 단계로 넘어가기 전에 어떤 판단이 필요한지 적으세요.",
        },
        {
          heading: "확인할 사항의 우선순위를 정하세요.",
          body: "판단을 바꿀 수 있는 사실이나 자료부터 살펴보세요.",
        },
        {
          label: "가상 사례",
          heading: "다음 단계를 기록하세요.",
          body: "공급업체가 변경 일정을 제안했다면, 답변하기 전에 어느 주문에 적용되는지 확인하세요.",
        },
      ],
      related: ["caseFiles"],
    },
    aiConsultation: {
      heading: "사건의 쟁점을 리서치 질문으로 정리하세요",
      title: "한국 변호사를 위한 AI 법률 리서치",
      description: "법률 리서치 질문을 구체화하고, AI 답변과 인용된 원문을 검토하는 방법을 살펴보세요.",
      intro: "한국 변호사를 위한 안내입니다. 핵심 사실을 바탕으로 조사할 질문을 정하고, 답변을 활용하기 전에 원문을 확인하세요. 개별 사건에 대한 법률 자문은 변호사에게 문의하세요.",
      sections: [
        {
          label: "가상 사례",
          heading: "한 가지 쟁점부터 시작하세요.",
          body: "가상의 납품 분쟁에서 구매자가 통지를 언제 받았는지 확인하려면 어떤 기록이 필요한지 물어보세요. 인용된 자료는 원문에서 확인하세요.",
        },
        {
          heading: "답변을 검토하세요.",
          body: "답변을 활용하기 전에 관련 자료와 인용된 근거를 원문에서 확인하세요. 이 서비스는 변호사의 업무를 지원합니다. 개별 사건에 대한 법률 자문은 변호사에게 문의하세요.  ",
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
      heading: "하나의 사건을 여러 관점에서 검토하세요",
      title: "한국 변호사를 위한 리걸 터미널",
      description: "가상의 사건을 바탕으로 상반된 설명, 이를 뒷받침하는 자료, 추가로 확인할 쟁점을 검토해 보세요.",
      intro: "가상의 사건을 살펴보며 당사자 설명과 근거 자료를 비교하고, 추가로 확인할 쟁점을 정리하세요.",
      sections: [
        {
          label: "가상 사례",
          heading: "엇갈리는 설명을 비교하세요.",
          body: "납품 일정 변경 통지를 언제 받았는지 다툰다면, 도달 시점을 확인할 수 있는 기록이 무엇인지 살펴보세요.",
        },
        {
          heading: "증거를 확인하세요.",
          body: "각 주장의 근거를 적고, 통지 도달 시점을 확인할 수 있는 기록을 찾아보세요.  ",
        },
      ],
      caption: "가상의 납품 일정 변경 통지 분쟁을 검토하는 예시입니다.",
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
