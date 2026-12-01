"use client"

import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { apiFetch } from "@/lib/fetch"
import { userKeys } from "@/lib/query-keys"
import type { CurrentUser } from "@/lib/user/mutations"

interface Agreement {
  title: string
  version: string
  sections: { title: string; paragraphs: string[] }[]
  subprocessors: { name: string; purpose: string }[]
}

export function LawyerAddendumLink() {
  const { t } = useTranslation("term")
  const site = useTenantCodeHint()
  return site === "KR" ? <Link className="underline" href="/lawyer-addendum">{t("addendum.title")}</Link> : null
}

/** The Korean approved text is displayed in its original language, including its recipient list. */
export function LawyerAddendum({ account }: { account?: CurrentUser }) {
  const { t } = useTranslation("term")
  const site = useTenantCodeHint()
  const cache = useQueryClient()
  const document = useQuery({
    queryKey: ["kr-lawyer-addendum"],
    queryFn: () => apiFetch<Agreement | null>("/api/legal-notices/kr/lawyer-addendum"),
    enabled: site === "KR" || !!account,
  })
  const accept = useMutation({
    mutationFn: (version: string) => apiFetch<NonNullable<CurrentUser["lawyerAddendum"]>>("/api/users/me/lawyer-addendum", {
      method: "POST", body: JSON.stringify({ version }),
    }),
    onSuccess: (status) => cache.setQueryData<CurrentUser>(userKeys.me(), (user) =>
      user && user.id === account?.id ? { ...user, lawyerAddendum: status } : user),
    onError: () => { void document.refetch(); void cache.invalidateQueries({ queryKey: userKeys.me() }) },
  })
  const agreement = document.data
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-6">
      <h1 className="text-2xl font-semibold">{agreement?.title ?? t("addendum.title")}</h1>
      {document.isFetching ? <p>{t("addendum.loading")}</p> : document.isError ? (
        <button type="button" className="underline" onClick={() => void document.refetch()}>{t("addendum.retry")}</button>
      ) : agreement ? (
        <article lang="ko" className="space-y-5">
          <p>{agreement.version}</p>
          {agreement.sections.map((section) => <section key={section.title}><h2 className="font-semibold">{section.title}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</section>)}
          <section><h2 className="font-semibold">재수탁자</h2><ul>{agreement.subprocessors.map((recipient) =>
            <li key={recipient.name}>{recipient.name} · {recipient.purpose}</li>)}</ul></section>
        </article>
      ) : <p>{t("addendum.preparing")}</p>}
      {account?.lawyerAddendum?.required && agreement && agreement.version === account.lawyerAddendum.version && !document.isFetching && !document.isError && (
        <button className="rounded bg-primary px-4 py-2 text-primary-foreground" type="button" disabled={accept.isPending} onClick={() => accept.mutate(agreement.version)}>{t("addendum.accept")}</button>
      )}
      {accept.isError && <p role="alert">{t("addendum.error")}</p>}
    </main>
  )
}
