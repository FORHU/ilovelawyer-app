import type { PrivacyNotice } from "./index"

export const ukLawyerNotice: PrivacyNotice = {
  version: "uk-lawyer-interim-2026-12-15",
  effectiveDate: "Interim privacy information · Updated 15 December 2026",
  sections: [
    { title: "Your account and professional registration", paragraphs: [
      "When you use ilovelawyer as a UK solicitor, we use your name, email address and sign-in details to provide your account. We use the professional details you submit, including your regulator and registration number, to review your application. Clients can see information you publish on your solicitor profile, such as your name and practice areas.",
    ] },
    { title: "Consultation requests and case files", paragraphs: [
      "A client who selects you can send you a consultation request. You receive information about the request so you can check for conflicts and decide whether to act. When you work on a matter in the app, it stores the case details, notes and documents you or your firm add. Workspace permissions govern which team members can see them.",
    ] },
    { title: "AI, subscriptions and support", paragraphs: [
      "If you use an AI feature, your question and relevant case or document text are processed to generate the result. You can review your AI processing setting under Profile, in Your Data.",
      "We use subscription records to manage access to paid features, sign-in and security records to protect accounts, and the messages you send to Support to respond to you.",
    ] },
    { id: "cookies", title: "Cookies and similar technologies", paragraphs: [
      "We use a few cookies that the service needs in order to work. refreshToken and hasSession keep you signed in; they last until you close your browser, or for 30 days if you tick Remember session. tenant-code-hint records which regional site you are using and is deleted when you close your browser. cookie-consent remembers your cookie choice for 12 months. When you pay for a plan or AI credits, our payment provider Stripe sets __stripe_mid (1 year) and __stripe_sid (30 minutes) to help prevent fraud.",
      "Only if you accept, our public pages (never your signed-in workspace) use Google Tag Manager to load Google Analytics. It sets _ga and cookies beginning _ga_ for up to 2 years to count visits and show us how the pages are used. Google receives your IP address and device information when it loads. We do not use advertising cookies.",
      "Choose Accept or Reject when the cookie banner appears. You can change your choice at any time under Cookie settings at the bottom of any public page. If you withdraw consent, we delete the analytics cookies. Signed-in pages also keep preferences such as language, layout and unsent drafts in your browser’s local storage on your device.",
    ] },
    { title: "Questions and requests about your data", paragraphs: [
      "To ask what information is held about you or request a copy, correction or deletion, use Support or email ilovelawyer@forhu.ai. Give the email address used for your account and describe your request. Please leave client names and case documents out of your first message.",
      "You can also raise a concern about how your personal information is handled with the UK Information Commissioner’s Office (ICO).",
    ] },
  ],
}
