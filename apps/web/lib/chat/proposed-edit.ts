import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { chatKeys } from "@/lib/query-keys"
import { graphViewKeys } from "@/lib/graph-view/mutations"
import type { ChatMessage } from "@/lib/chat/mutations"

/** A field value as the API's proposal carries it: dates as YYYY-MM-DD. */
export type EditValue = string | number | boolean | null

export type ProposedEditStatus =
  "proposed" | "applying" | "applied" | "undoing" | "undone" | "dismissed"

/**
 * A change to one Terminal pane item that a case chat reply offers on a confirm card. Mirrors
 * ilovelawyer-api's ProposedEditView (src/types/proposed-edit.ts); change both together. Nothing
 * is written until the lawyer presses Apply, and Undo puts it back.
 */
export interface ProposedEdit {
  version: 1
  target: string
  /** The pane's PanelId — where "Open pane" goes. */
  pane: string
  kind: string
  action: "added" | "edited" | "removed"
  itemId: string | null
  label: string
  changes: { field: string; from: EditValue; to: EditValue }[]
  /** An added item that goes in another (a theory's claim, a map point's branch). */
  parentId?: string | null
  parentLabel?: string | null
  appliedItemId?: string | null
  appliedAt?: string | null
  undoneAt?: string | null
  status: ProposedEditStatus
}

export type ProposedEditStep = "apply" | "dismiss" | "undo"

export function sendProposedEditStep(
  consultationId: string,
  messageId: string,
  step: ProposedEditStep
): Promise<ProposedEdit> {
  return apiFetch<ProposedEdit>(
    `/api/chat/consultations/${consultationId}/messages/${messageId}/proposed-edit/${step}`,
    {
      method: "POST",
    }
  )
}

/** The messages list with `messageId`'s card replaced by `card`, so the card changes at once
 * without refetching the conversation. Untouched when the message isn't in it. */
export function withProposedEdit(
  messages: ChatMessage[] | undefined,
  messageId: string,
  card: ProposedEdit
): ChatMessage[] | undefined {
  if (!messages?.some((m) => m.id === messageId)) return messages
  return messages.map((m) =>
    m.id === messageId ? { ...m, proposedEdit: card } : m
  )
}

/** Every cached Terminal query for this case — the panes all read the case snapshot, but the
 * timeline, change history and graph views have their own. */
export function refreshTerminalForCase(
  queryClient: QueryClient,
  caseId: string
) {
  queryClient.invalidateQueries({
    predicate: (q) =>
      q.queryKey[0] === "terminal" && q.queryKey.includes(caseId),
  })
  queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
}

/** Apply / Dismiss / Undo on one card. A refused step (409: the item changed elsewhere, or the
 * card was already handled) leaves the cache alone and rejects with the API's message, which the
 * card shows. */
export function useProposedEditStep(
  consultationId: string,
  messageId: string,
  caseId: string | undefined
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (step: ProposedEditStep) =>
      sendProposedEditStep(consultationId, messageId, step),
    onSuccess: (card, step) => {
      queryClient.setQueryData<ChatMessage[]>(
        chatKeys.messages(consultationId),
        (messages) => withProposedEdit(messages, messageId, card)
      )
      if (step !== "dismiss" && caseId)
        refreshTerminalForCase(queryClient, caseId)
    },
    onError: () => {
      // Someone may have handled the card elsewhere: show where it stands now.
      queryClient.invalidateQueries({
        queryKey: chatKeys.messages(consultationId),
      })
    },
  })
}

/** An enum value or field name as a lawyer reads it: ON_POINT → "On point", statementDueOn →
 * "Statement due on". */
export function humanize(value: string): string {
  const spaced = value.includes("_")
    ? value.toLowerCase().replace(/_/g, " ")
    : value.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/** A proposed value as the card shows it. Long text is cut; empty reads as a dash. */
export function formatEditValue(
  value: EditValue,
  yes: string,
  no: string
): string {
  if (value === null || value === "") return "—"
  if (typeof value === "boolean") return value ? yes : no
  if (typeof value === "number") return value.toLocaleString()
  if (/^[A-Z][A-Z_]+$/.test(value)) return humanize(value)
  return value.length > 140 ? `${value.slice(0, 139)}…` : value
}
