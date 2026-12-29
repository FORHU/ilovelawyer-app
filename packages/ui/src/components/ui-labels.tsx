"use client"

import * as React from "react"

/** Words the shared components say to screen readers. This package has no translations of its
 * own, so the app passes its display language's words in through UiLabelsProvider; without a
 * provider they stay English. */
export type UiLabels = {
  /** After a required field's label: "(required)". */
  required: string
  /** The X button of a dialog or sheet. */
  close: string
}

const DEFAULT_UI_LABELS: UiLabels = { required: "required", close: "Close" }

const UiLabelsContext = React.createContext<UiLabels>(DEFAULT_UI_LABELS)

function UiLabelsProvider({ labels, children }: { labels: Partial<UiLabels>; children?: React.ReactNode }) {
  const { required, close } = labels
  const value = React.useMemo(
    () => ({ required: required ?? DEFAULT_UI_LABELS.required, close: close ?? DEFAULT_UI_LABELS.close }),
    [required, close]
  )
  return <UiLabelsContext.Provider value={value}>{children}</UiLabelsContext.Provider>
}

function useUiLabels(): UiLabels {
  return React.useContext(UiLabelsContext)
}

export { UiLabelsProvider, useUiLabels, DEFAULT_UI_LABELS }
