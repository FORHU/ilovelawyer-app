import { notFound } from "next/navigation"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import { LawyerAddendum } from "@/components/account/lawyer-addendum"

export default async function LawyerAddendumPage() {
  if (await getTenantCodeHint() !== "KR") notFound()
  return <LawyerAddendum />
}
