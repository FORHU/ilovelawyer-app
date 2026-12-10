"use client"

import { CapabilityGate, useCapabilityEnabled } from "@/components/capability-gate"
import { useMyInviteQuery } from "@/lib/organizations/queries"

// "coming-soon" for this tenant (config/tenant-codes): the Coming soon screen instead of the page,
// except for a user with a pending invite — accepting or declining it lives on this page, and the
// protected layout and the sign-in flow both send invited users here.
export default function OrganizationLayout({ children }: { children: React.ReactNode }) {
  const enabled = useCapabilityEnabled("organization")
  const invite = useMyInviteQuery({ enabled: !enabled })
  // Not yet known whether an invite is waiting: render nothing rather than flash Coming soon at them.
  if (!enabled && invite.isPending) return null
  return (
    <CapabilityGate feature="organization" allow={!!invite.data}>
      {children}
    </CapabilityGate>
  )
}
