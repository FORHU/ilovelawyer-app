import { CapabilityGate } from "@/components/capability-gate"

// "coming-soon" for this tenant (config/tenant-codes): the Coming soon screen instead of the page.
export default function PlansLayout({ children }: { children: React.ReactNode }) {
  return <CapabilityGate feature="plans">{children}</CapabilityGate>
}
