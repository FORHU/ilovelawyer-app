"use client"

import React from "react"

/** The line in `text` where a Korean statute's article starts ("제23조 해고 등의 제한" or
 * "제23조(해고 등의 제한)"), as a character offset — or -1. `article` is "제23조" / "제23조의2". */
export function articleOffset(text: string, article: string): number {
  if (!/^제\d+조(?:의\d+)?$/.test(article)) return -1
  const re = new RegExp(String.raw`(^|\n)(${article})(?=[ \t(]|\n|$)`, "u")
  const m = re.exec(text)
  return m ? m.index + m[1]!.length : -1
}

/**
 * Renders a law's PDF-extracted full text when no framable PDF is available (e.g. every
 * Republic Act, or a decision juris.ph didn't supply a `source_pdf_url` for) — see
 * `LawSvc.ensureFullText` / `fetchLawFullText`. Plain extracted text, not markdown, so it's
 * shown preformatted rather than run through a markdown renderer.
 *
 * `article` (KR statutes, from a chat citation's `?section=제23조`) opens the text at that
 * article, with its heading line marked.
 */
export function LawFullTextViewer({ text, article }: { text: string; article?: string | null }) {
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const markRef = React.useRef<HTMLElement>(null)
  const at = article ? articleOffset(text, article) : -1

  React.useEffect(() => {
    const box = scrollRef.current
    const mark = markRef.current
    if (!box || !mark) return
    box.scrollTop = mark.offsetTop - box.offsetTop - 8
  }, [at, text])

  if (at < 0) {
    return (
      <div className="h-full overflow-y-auto rounded-md border border-border bg-muted/40 p-4">
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">{text}</p>
      </div>
    )
  }
  const lineEnd = text.indexOf("\n", at)
  const end = lineEnd === -1 ? text.length : lineEnd
  return (
    <div ref={scrollRef} className="relative h-full overflow-y-auto rounded-md border border-border bg-muted/40 p-4">
      <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
        {text.slice(0, at)}
        <mark ref={markRef} data-article={article} className="rounded-[2px] bg-amber-400/25 font-semibold text-foreground">
          {text.slice(at, end)}
        </mark>
        {text.slice(end)}
      </p>
    </div>
  )
}
