import { vi } from "vitest"

// jsdom has no IntersectionObserver. This one records what it was asked to observe and with which
// options, and lets a test fire an entry as if the observed element had moved.
export class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = []
  observed: Element[] = []
  disconnected = false
  constructor(
    public callback: IntersectionObserverCallback,
    public options: IntersectionObserverInit = {},
  ) {
    FakeIntersectionObserver.instances.push(this)
  }
  observe(el: Element) {
    this.observed.push(el)
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true
  }
  takeRecords() {
    return []
  }
  /** Fire as if the observed element moved: whether it intersects the root, and its rect's bottom. */
  fire(isIntersecting: boolean, bottom: number) {
    this.callback(
      [
        {
          isIntersecting,
          boundingClientRect: { bottom } as DOMRectReadOnly,
          target: this.observed[0],
        } as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    )
  }
}

export function installFakeIntersectionObserver() {
  FakeIntersectionObserver.instances = []
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver)
}

export const latestObserver = () => FakeIntersectionObserver.instances.at(-1)!
