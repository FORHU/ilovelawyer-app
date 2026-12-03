export interface HandoffSource {
  id: string
  kind: "DOCUMENT" | "REFERENCE"
  label: string
  heldBy: string | null
  note: string | null
  noteBy: "AI" | "CLIENT" | null
  noteDisposition: "ACCEPTED" | "EDITED" | "MANUAL" | null
  status: "AVAILABLE" | "HELD_ELSEWHERE" | "INELIGIBLE" | "MISSING" | "PENDING" | "COPY_FAILED"
  documentId: string | null
}

export interface HandoffEvent {
  id: string
  title: string
  explanation: string | null
  people: string[]
  date: string | null
  datePrecision: "DAY" | "MONTH" | "YEAR" | "UNKNOWN"
  approximate: boolean
  disputed: boolean
  sourceIds: string[]
}

export interface ApprovedHandoff {
  capturedAt: string
  events: HandoffEvent[]
  sources: HandoffSource[]
}
