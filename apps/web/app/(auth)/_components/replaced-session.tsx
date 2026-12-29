"use client"

import { createContext, useContext } from "react"

/** Who was signed in when (auth)/layout.tsx showed the form for a lawyer invitation meant for
 * another address. The layout has already dropped that session from the store, but its
 * refreshToken cookie is still live: the form says so, and offers to sign it out, so the lawyer
 * knows signing up here replaces it. `email` is null when there's nothing to say. */
export interface ReplacedSession {
  email: string | null
  /** Forget the notice, once that session is signed out. */
  dismiss: () => void
}

export const ReplacedSessionContext = createContext<ReplacedSession>({ email: null, dismiss: () => {} })

export function useReplacedSession(): ReplacedSession {
  return useContext(ReplacedSessionContext)
}
