/**
 * The ids of the files sent with a chat message, for the API to link to that message (ADR 0012).
 *
 * Sent from every chat, whether or not it shows file chips. The link is how the API knows which
 * files a turn is about: it holds the reply until they're read (and, for a video, until its
 * picture analysis is done), and it tells the "nothing attached" guard that something is. Without
 * it the Terminal's Legal Assistant answered a question sent with a video before the video was
 * read, and said it couldn't see it (UK dev, Jan 2). Showing chips stays a separate choice.
 */
export function messageDocumentIds(docs: ReadonlyArray<{ id: string }>): string[] | undefined {
  return docs.length > 0 ? docs.map((d) => d.id) : undefined
}
