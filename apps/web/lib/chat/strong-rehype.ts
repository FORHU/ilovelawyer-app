// Bold that CommonMark leaves as literal "**", as a rehype plugin for ReactMarkdown.
//
// CommonMark only opens `**` when the run is "left-flanking": a `**` followed by punctuation must
// itself follow a space or punctuation. Korean puts particles straight against the next word, so
// the legal persona's `조항은**[「주택임대차보호법」 제6조](…)**에` (a letter, then `**`, then `[`)
// never opens, and the reader sees `**` on both sides of the link. English prose has a space
// there, which is why this only shows on the KR site.
//
// This runs after parsing, on the HAST tree: within one parent, a `**` left in a text node pairs
// with the next `**` left in a text node of the same parent, and everything between them (text,
// links, other inline elements) is wrapped in <strong>. A `**` with no partner stays as it was.
// Code is never touched.

interface HastText {
  type: "text"
  value: string
}
interface HastElement {
  type: "element"
  tagName: string
  properties?: Record<string, unknown>
  children: HastNode[]
}
interface HastOther {
  type: string
  children?: HastNode[]
}
type HastNode = HastText | HastElement | HastOther

const MARK = "**"
const SKIP = new Set(["code", "pre"])

type Token = { marker: true } | { marker: false; node: HastNode }

function isText(node: HastNode): node is HastText {
  return node.type === "text"
}

function isElement(node: HastNode): node is HastElement {
  return node.type === "element"
}

function tokenize(children: HastNode[]): Token[] {
  const tokens: Token[] = []
  for (const child of children) {
    if (!isText(child) || !child.value.includes(MARK)) {
      tokens.push({ marker: false, node: child })
      continue
    }
    const parts = child.value.split(MARK)
    parts.forEach((part, i) => {
      if (i > 0) tokens.push({ marker: true })
      if (part) tokens.push({ marker: false, node: { type: "text", value: part } })
    })
  }
  return tokens
}

function mergeText(nodes: HastNode[]): HastNode[] {
  const out: HastNode[] = []
  for (const node of nodes) {
    const last = out[out.length - 1]
    if (last && isText(last) && isText(node)) last.value += node.value
    else out.push(node)
  }
  return out
}

function pairMarkers(children: HastNode[]): HastNode[] {
  if (!children.some((c) => isText(c) && c.value.includes(MARK))) return children
  const tokens = tokenize(children)
  const out: HastNode[] = []
  let i = 0
  while (i < tokens.length) {
    const token = tokens[i]!
    if (!token.marker) {
      out.push(token.node)
      i += 1
      continue
    }
    const close = tokens.findIndex((t, j) => j > i && t.marker)
    const inner = close === -1 ? [] : tokens.slice(i + 1, close)
    if (close === -1 || inner.length === 0) {
      // No partner, or an empty "****": leave the characters as they were.
      out.push({ type: "text", value: MARK })
      i += 1
      continue
    }
    out.push({
      type: "element",
      tagName: "strong",
      properties: {},
      children: mergeText(inner.map((t) => (t as { node: HastNode }).node)),
    })
    i = close + 1
  }
  return mergeText(out)
}

export function applyStrongToTree(node: HastNode): void {
  if (isElement(node) && SKIP.has(node.tagName)) return
  if (!("children" in node) || !node.children) return
  node.children = pairMarkers(node.children)
  for (const child of node.children) applyStrongToTree(child)
}

/** rehype plugin: `rehypePlugins={[rehypeStrongMarkers]}`. */
export function rehypeStrongMarkers() {
  return (tree: HastNode) => {
    applyStrongToTree(tree)
  }
}
