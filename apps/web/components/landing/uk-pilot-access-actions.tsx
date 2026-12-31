import Link from "next/link"

export const UK_PILOT_INVITATION_GUIDANCE =
  "The UK lawyer pilot is open to invited lawyers. Follow the link in your invitation email to set up access."

const ACTION = "inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 py-2.5 text-center font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold md:w-auto"

export function UkPilotAccessActions() {
  return (
    <>
      <div className="mt-5.5 flex flex-wrap gap-3">
        <Link href="/trial" className={`${ACTION} bg-brand-gold text-brand-gold-foreground`}>
          View UK pilot access
        </Link>
        <Link href="/login" className={`${ACTION} border border-border bg-card`}>
          Sign in
        </Link>
      </div>
      <p className="mt-3 max-w-[44ch] text-sm leading-[1.65] text-foreground/75">
        {UK_PILOT_INVITATION_GUIDANCE}
      </p>
    </>
  )
}
