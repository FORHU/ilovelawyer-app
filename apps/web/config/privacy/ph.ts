import type { PrivacyNotice } from "./index"

export const phLawyerNotice: PrivacyNotice = {
  version: "ph-lawyer-interim-2026-12-02",
  effectiveDate: "Interim privacy information · Updated 2 December 2026",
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
    { title: "Access, corrections and privacy concerns", paragraphs: [
      "For a copy of your personal information, a correction, a deletion request or another privacy question, use Support or email ilovelawyer@forhu.ai. Include your account email and a description of what you need. Please leave case documents out of your first message.",
      "The National Privacy Commission receives complaints about the handling of personal information under the Philippine Data Privacy Act.",
    ] },
  ],
}
