import type { ToastT } from "sonner"

/** Most toasts kept while the Toaster is on hold. A burst of the same failure (a retry loop, say)
 * must not turn into a wall of toasts the moment the hold ends. */
export const MAX_HELD_TOASTS = 3

/** Two toasts say the same thing: same kind, same words. */
function sameToast(a: ToastT, b: ToastT) {
  return a.type === b.type && a.title === b.title && a.description === b.description
}

/** The queue of toasts held back after `incoming` toasts arrive during a hold. Which to keep,
 * decided per kind:
 * - a toast already waiting, or one saying the same thing as one waiting, is dropped (the older
 *   one stays, so its place in the order holds);
 * - "loading" toasts are dropped — they mean "in progress now", which won't be true after the
 *   hold, and whatever finishes them arrives as its own toast;
 * - toasts on their way out are dropped;
 * - only the newest MAX_HELD_TOASTS are kept, the rest having been overtaken by events. */
export function holdToasts(waiting: ToastT[], incoming: ToastT[]): ToastT[] {
  const queue = [...waiting]
  for (const toast of incoming) {
    if (toast.delete || toast.type === "loading") continue
    if (queue.some((held) => held.id === toast.id || sameToast(held, toast))) continue
    queue.push(toast)
  }
  return queue.slice(-MAX_HELD_TOASTS)
}
