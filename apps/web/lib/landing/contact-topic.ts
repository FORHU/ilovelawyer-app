// The gateway's "Book a demo" and UK lawyer "sign up" links open /contact?topic=…, with the subject
// filled in (ilovelawyer-web src/lib/tenant/destinations.ts).

const SUBJECT_KEYS: Record<string, string> = {
  demo: "contact.topic.demo",
  pilot: "contact.topic.pilot",
}

/** The translation key of the subject for the page's `?topic=`, or null for any other. */
export function contactSubjectKey(search: string): string | null {
  const topic = new URLSearchParams(search).get("topic")
  return topic && Object.hasOwn(SUBJECT_KEYS, topic) ? SUBJECT_KEYS[topic]! : null
}
