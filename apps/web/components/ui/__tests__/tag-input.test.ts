import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { TagInput } from "@/components/ui/tag-input"

const render = (props: { value: string[]; suggestions?: string[] }) =>
  renderToStaticMarkup(
    createElement(
      TooltipProvider,
      null,
      createElement(TagInput, {
        label: "Languages",
        onChange: () => {},
        max: 10,
        maxTagLength: 60,
        removeLabel: (tag: string) => `Remove ${tag}`,
        addLabel: (tag: string) => `Add ${tag}`,
        ...props,
      }),
    ),
  )

describe("TagInput suggestions (#1210)", () => {
  it("shows each as a button that says what it adds, with the added chips' classes", () => {
    const html = render({ value: ["Cebuano"], suggestions: ["English", "Filipino"] })
    expect(html.match(/<button type="button" aria-label="Add [^"]+"/g)).toEqual([
      '<button type="button" aria-label="Add English"',
      '<button type="button" aria-label="Add Filipino"',
    ])
    const added = /<span class="([^"]+)">Cebuano/.exec(html)![1]!
    const suggested = /aria-label="Add English" class="([^"]+)"/.exec(html)![1]!
    for (const name of added.split(" ")) expect(suggested.split(" ")).toContain(name)
  })

  it("shows no row without suggestions, as for the KR specialties", () => {
    expect(render({ value: ["Tax"] })).toBe(render({ value: ["Tax"], suggestions: [] }))
    expect(render({ value: ["Tax"] })).not.toContain("Add ")
  })
})
