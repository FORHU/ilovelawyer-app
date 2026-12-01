import type { PrivacyNotice } from "./index"

export const ukLawyerNotice: PrivacyNotice = {
  version: "uk-lawyer-interim-2026-12-01",
  effectiveDate: "Interim privacy information · Updated 1 December 2026",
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
    { title: "Questions and requests about your data", paragraphs: [
      "To ask what information is held about you or request a copy, correction or deletion, use Support or email ilovelawyer@forhu.ai. Give the email address used for your account and describe your request. Please leave client names and case documents out of your first message.",
      "You can also raise a concern about how your personal information is handled with the UK Information Commissioner’s Office (ICO).",
    ] },
  ],
}
