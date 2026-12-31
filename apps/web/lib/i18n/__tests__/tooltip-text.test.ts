import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import i18n from "../i18n"

/** Every <TooltipText id="..."> in the app has its words in English, Korean and Filipino, so a hover
 * tip never shows its raw key or falls back to English on the KR site. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (name === "node_modules" || name === "__tests__") return []
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return path.endsWith(".tsx") ? [path] : []
  })
}

const root = join(__dirname, "..", "..", "..")
const ids = [
  ...new Set(
    ["app", "components"].flatMap((dir) =>
      sourceFiles(join(root, dir)).flatMap((file) => [...readFileSync(file, "utf8").matchAll(/<TooltipText id="([^"]+)"/g)].map((m) => m[1]!)),
    ),
  ),
]

describe("tooltip words", () => {
  it("finds the tooltips that moved into the catalog", () => {
    expect(ids.length).toBeGreaterThan(50)
  })

  it.each(["en", "ko", "tl"])("has every tooltip in the %s catalog", (lng) => {
    const missing = ids.filter((id) => {
      const result = i18n.t(`tooltips.${id}`, { lng, ns: "common", returnDetails: true })
      return result.usedLng !== lng || result.res === result.usedKey
    })
    expect(missing).toEqual([])
  })
})
