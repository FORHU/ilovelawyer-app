"use client"

import type { Ref } from "react"
import { collectFromFileList, type CollectedUpload } from "@/lib/uploads/collect-entries"

/**
 * The browser's folder picker (`<input webkitdirectory>`), hidden: click it through `ref` from a
 * "Folder upload" button. Chrome then asks its own "Upload N files to this site?" — that is the one
 * confirmation; once confirmed, `onPick` gets the folder with every file's path and uploads it.
 * Its own clicks don't bubble, so it can sit inside a clickable drop zone.
 */
export function FolderPickerInput({ ref, onPick }: { ref: Ref<HTMLInputElement>; onPick: (collected: CollectedUpload) => void }) {
  return (
    <input
      ref={ref}
      type="file"
      multiple
      className="hidden"
      {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        const files = Array.from(e.target.files ?? [])
        e.target.value = ""
        if (files.length) onPick(collectFromFileList(files))
      }}
    />
  )
}
