import { describe, it, expect } from "vitest"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { rehypeStrongMarkers } from "../strong-rehype"

// Rendered through the same ReactMarkdown + remark-gfm pipeline assistant-message.tsx uses.
function render(markdown: string): string {
  return renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm], rehypePlugins: [rehypeStrongMarkers] }, markdown))
}

describe("rehypeStrongMarkers", () => {
  it("bolds a Korean link that CommonMark leaves wrapped in literal **", () => {
    const html = render("이 조항은**[「주택임대차보호법」 제6조](https://example.com/a)**에 따라 갱신됩니다.")
    expect(html).not.toContain("**")
    expect(html).toContain('<strong><a href="https://example.com/a">「주택임대차보호법」 제6조</a></strong>')
  })

  it("bolds plain Korean text CommonMark refused", () => {
    const html = render("임대인은**「보증금」**을 돌려줘야 합니다.")
    expect(html).toContain("<strong>「보증금」</strong>")
  })

  it("leaves ordinary bold and lone markers alone", () => {
    expect(render("This is **bold** text.")).toContain("<strong>bold</strong>")
    expect(render("2 ** 3 is a power")).toContain("2 ** 3")
  })

  it("never touches code", () => {
    expect(render("`a**b**c`")).toContain("<code>a**b**c</code>")
  })
})
