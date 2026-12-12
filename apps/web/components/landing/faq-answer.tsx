import { Fragment } from "react"
import Link from "next/link"
import type { FaqItem } from "@/lib/seo/faq"

export function FaqAnswer({ answer }: { answer: FaqItem["answer"] }) {
  if (typeof answer === "string") return answer

  return answer.map((part, index) => typeof part === "string" ? (
    <Fragment key={index}>{part}</Fragment>
  ) : (
    <Link
      key={part.href}
      href={part.href}
      className="font-semibold text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"
    >
      {part.label}
    </Link>
  ))
}
