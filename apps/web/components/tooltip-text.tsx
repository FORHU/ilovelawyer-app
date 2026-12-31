"use client"

import { useTranslation } from "react-i18next"

/** A tooltip's words from common.json's "tooltips", in the reader's language — so a hover tip on the
 * KR site reads in Korean like the rest of the page, whichever namespace the screen itself uses. */
export function TooltipText({ id }: { id: string }) {
  const { t } = useTranslation("common")
  return <>{t(`tooltips.${id}`)}</>
}
