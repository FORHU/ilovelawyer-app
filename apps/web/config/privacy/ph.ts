import type { PrivacyNotice } from "./index"

export const phLawyerNotice: PrivacyNotice = {
  version: "ph-lawyer-interim-2026-12-15",
  effectiveDate: "Interim privacy information · Updated 15 December 2026",
  sections: [
    { title: "Your account and application to practise", paragraphs: [
      "When you apply to use the Philippines lawyer workspace, ilovelawyer uses your name, email address and sign-in information to manage your account. We use the Roll of Attorneys number and Integrated Bar of the Philippines (IBP) details you submit to review your professional registration.",
    ] },
    { title: "Your firm and case workspace", paragraphs: [
      "The app stores the case information, documents, notes and tasks you add so you can organise your work. If you use a firm workspace, other members can access material according to their permissions. Consider which colleagues need access before adding a client’s documents to a shared workspace.",
    ] },
    { title: "AI features and service records", paragraphs: [
      "When you use an AI feature, relevant case material and the question you submit are processed to produce the requested answer or draft. OpenAI is the default provider. Before DeepSeek can be enabled for Philippine lawyers, we publish an advance notice in the signed-in workspace. If an enabled DeepSeek model is used, your question and relevant case or document text may be sent to DeepSeek in China. You can review your AI processing setting under Profile, in Your Data.",
      "We use account and subscription records to provide access, security records to protect the service, and messages you send to Support to respond to questions.",
    ] },
    { id: "cookies", title: "Cookies and similar technologies", paragraphs: [
      "We use a few cookies that the service needs in order to work. refreshToken and hasSession keep you signed in; they last until you close your browser, or for 30 days if you tick Remember session. tenant-code-hint records which regional site you are using and is deleted when you close your browser. cookie-consent remembers your cookie choice for 12 months. When you pay for a plan or AI credits, our payment provider Stripe sets __stripe_mid (1 year) and __stripe_sid (30 minutes) to help prevent fraud.",
      "With your consent, given through the cookie banner as the Data Privacy Act requires, our public pages (never your signed-in workspace) use Google Tag Manager to load Google Analytics. It sets _ga and cookies beginning _ga_ for up to 2 years to count visits and show us how the pages are used. Google receives your IP address and device information when it loads. We do not use advertising cookies.",
      "Choose Accept or Reject when the cookie banner appears. You can change your choice at any time under Cookie settings at the bottom of any public page. If you withdraw consent, we delete the analytics cookies. Signed-in pages also keep preferences such as language, layout and unsent drafts in your browser’s local storage on your device.",
    ] },
    { title: "Access, corrections and privacy concerns", paragraphs: [
      "For a copy of your personal information, a correction, a deletion request or another privacy question, use Support or email ilovelawyer@forhu.ai. Include your account email and a description of what you need. Please leave case documents out of your first message.",
      "The National Privacy Commission receives complaints about the handling of personal information under the Philippine Data Privacy Act.",
    ] },
  ],
}
