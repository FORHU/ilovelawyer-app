import { describe, expect, it } from "vitest"
import { QueryClient } from "@tanstack/react-query"
import { setCaseDetail, type CaseRecord } from "@/lib/cases/mutations"
import { caseKeys } from "@/lib/query-keys"

const record = (extra: Partial<CaseRecord>) => ({ id: "c1", caseName: "Case", status: "ARCHIVED", ...extra }) as CaseRecord

describe("setCaseDetail", () => {
  it("keeps the cached unshared client file count when an archive response omits it", () => {
    const client = new QueryClient()
    client.setQueryData(caseKeys.detail("c1"), record({ status: "ACTIVE", unsharedClientDocumentCount: 2 }))
    setCaseDetail(client, record({}))
    expect(client.getQueryData<CaseRecord>(caseKeys.detail("c1"))).toMatchObject({ status: "ARCHIVED", unsharedClientDocumentCount: 2 })
  })

  it("takes the response's count when it has one, null included", () => {
    const client = new QueryClient()
    client.setQueryData(caseKeys.detail("c1"), record({ unsharedClientDocumentCount: 2 }))
    setCaseDetail(client, record({ unsharedClientDocumentCount: null }))
    expect(client.getQueryData<CaseRecord>(caseKeys.detail("c1"))?.unsharedClientDocumentCount).toBeNull()
  })

  it("stores the response as is when nothing was cached", () => {
    const client = new QueryClient()
    setCaseDetail(client, record({}))
    expect(client.getQueryData(caseKeys.detail("c1"))).toEqual(record({}))
  })
})
