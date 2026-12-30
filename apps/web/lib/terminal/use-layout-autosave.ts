import { useCallback, useEffect, useRef, type MutableRefObject } from "react"
import { apiFetch } from "@/lib/fetch"
import type { useUpdateWorkspaceMutation } from "@/lib/terminal/mutations"
import type { WorkspaceLayout } from "@/lib/terminal/types"

// The Legal Terminal's layout autosave, moved out of legal-terminal.tsx unchanged (Legal Terminal
// plan, change 16): a debounced PATCH of the open tab, a keepalive flush when the page is hidden,
// and the flush a tab switch waits for.
export function useLayoutAutosave({
  layout,
  selectedWorkspaceId,
  viewOnly,
  broadcastLayout,
  lastSavedLayoutRef,
  updateWorkspace,
}: {
  layout: WorkspaceLayout | null
  selectedWorkspaceId: string
  viewOnly: boolean
  broadcastLayout: (layout: WorkspaceLayout) => void
  lastSavedLayoutRef: MutableRefObject<string>
  updateWorkspace: ReturnType<typeof useUpdateWorkspaceMutation>
}) {
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingSaveRef = useRef<{ workspaceId: string; layoutJson: WorkspaceLayout } | null>(null)
  const inFlightSaveRef = useRef<Promise<unknown> | null>(null)

  useEffect(() => {
    if (!layout || !selectedWorkspaceId) return
    const serialized = JSON.stringify(layout)
    if (serialized === lastSavedLayoutRef.current) {
      // Equal to what's saved (or just adopted from another window): nothing is pending, and an
      // older pending copy must not be flushed on pagehide over the newer state.
      pendingSaveRef.current = null
      return
    }

    // Broadcast the optimistic local state immediately — every other open window (a canvas window
    // that just got a panel sent to it, say) should reflect this right away, not wait out the
    // debounce below, which exists only to reduce backend PATCH traffic. Guarded by the same
    // lastSavedLayoutRef comparison above, so adopting a REMOTE broadcast (which sets
    // lastSavedLayoutRef before setLayout) never bounces straight back out as a new one.
    broadcastLayout(layout)
    // A view-only person on a confidential case can still arrange panes for themselves, but the
    // layout is shared with the case and the API refuses their changes.
    if (viewOnly) return

    pendingSaveRef.current = { workspaceId: selectedWorkspaceId, layoutJson: layout }
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null
      const pending = pendingSaveRef.current
      if (!pending) return
      // NOT cleared here — a normal (non-keepalive) fetch is cancelled if the tab closes while
      // it's still in flight, which used to silently drop the save (e.g. a just-made screen
      // assignment never reaching the backend, so reopening found nothing to restore). Leaving
      // `pending` in place until the save actually confirms means flushOnHide below can still
      // catch and resend it with keepalive if that happens.
      const save = updateWorkspace.mutateAsync({
        id: pending.workspaceId,
        preset: pending.layoutJson.preset,
        layoutJson: pending.layoutJson,
      })
      inFlightSaveRef.current = save
      save.then(() => {
        lastSavedLayoutRef.current = JSON.stringify(pending.layoutJson)
        // Only clear if nothing newer has been queued since this save started — a later edit
        // already replaced `pending` with fresher content that still needs its own save.
        if (pendingSaveRef.current === pending) pendingSaveRef.current = null
      }).finally(() => {
        if (inFlightSaveRef.current === save) inFlightSaveRef.current = null
      })
    }, 1200)

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
    }
  }, [layout, selectedWorkspaceId, updateWorkspace, broadcastLayout, viewOnly, lastSavedLayoutRef])

  // The autosave above waits 1.2s after the last edit, so a refresh/close inside that window used
  // to drop the change. On page hide, send whatever is still pending with `keepalive` so the
  // request outlives the page (a normal fetch is cancelled by the unload).
  useEffect(() => {
    const flushOnHide = () => {
      const pending = pendingSaveRef.current
      if (!pending) return
      pendingSaveRef.current = null
      apiFetch(`/api/terminal/workspaces/${pending.workspaceId}`, {
        method: "PATCH",
        keepalive: true,
        body: JSON.stringify({ preset: pending.layoutJson.preset, layoutJson: pending.layoutJson }),
      }).catch(() => {})
    }
    window.addEventListener("pagehide", flushOnHide)
    return () => window.removeEventListener("pagehide", flushOnHide)
  }, [])

  const flushPendingSave = async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
      const pending = pendingSaveRef.current
      pendingSaveRef.current = null
      if (pending) {
        const save = updateWorkspace.mutateAsync({
          id: pending.workspaceId,
          preset: pending.layoutJson.preset,
          layoutJson: pending.layoutJson,
        })
        inFlightSaveRef.current = save
        save.finally(() => {
          if (inFlightSaveRef.current === save) inFlightSaveRef.current = null
        })
      }
    }
    await inFlightSaveRef.current
  }

  // A tab that was deleted elsewhere: forget any save still queued for it.
  const dropPendingSave = useCallback((workspaceId: string) => {
    if (pendingSaveRef.current?.workspaceId === workspaceId) pendingSaveRef.current = null
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
  }, [])

  return { flushPendingSave, dropPendingSave }
}
