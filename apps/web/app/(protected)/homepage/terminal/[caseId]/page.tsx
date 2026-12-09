"use client"

import { Suspense } from "react"
import { useParams } from "next/navigation"
import { PageShell } from "@/components/page-shell"
import LegalTerminal from "@/components/terminal/legal-terminal"
import { TerminalDisplayProvider } from "@/components/terminal/terminal-display-provider"
import { useMarkCaseOpened } from "@/lib/cases/mutations"
import { SampleTourAutoStart } from "@/components/sample-case/sample-tour-autostart"
import { TerminalDataBoundary } from "@/components/terminal/terminal-data-boundary"

export default function TerminalWorkspacePage() {
  const params = useParams<{ caseId: string }>()
  useMarkCaseOpened(params.caseId)
  return (
    <PageShell className="h-screen overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col pt-[calc(4rem+var(--ph-notice-h,0px))]">
        <TerminalDataBoundary key={params.caseId} caseId={params.caseId}>
          {(data, caseRecord) => (
            <>
              <TerminalDisplayProvider>
                <LegalTerminal caseId={params.caseId} {...data} />
              </TerminalDisplayProvider>
              {/* Start the sample tour on the first Terminal visit, except on a case copied from a client's invitation (#735). */}
              {caseRecord && !caseRecord.copiedFromCaseId && (
                <Suspense>
                  <SampleTourAutoStart track="terminal" />
                </Suspense>
              )}
            </>
          )}
        </TerminalDataBoundary>
      </div>
    </PageShell>
  )
}
