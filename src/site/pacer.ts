import { setTimeout as sleep } from 'node:timers/promises'
import { BusyError } from '#errors/busy-error'

/**
 * The least time between two requests this server sends the API: data.gov.lt's API answered other servers of this
 * family 429 within a minute at 100 ms (2026-11-26), and keeps up at 250.
 */
export const PACE_MS = 250

/** The furthest off a turn is booked: past it a call is refused, not queued for minutes. */
export const MAX_QUEUE_MS = 5_000

/**
 * Spaces this server's requests to the API, the first at once. An agent calling in a loop would otherwise send them
 * as fast as it can, and a hosted server's one address is every one of its users'.
 */
export class Pacer {
  private next = 0
  private readonly every: number

  constructor(every: number) {
    this.every = every
  }

  /** Holds a request until its turn, or until signal aborts. */
  async wait(signal: AbortSignal): Promise<void> {
    signal.throwIfAborted()
    const now = performance.now()
    const turn = Math.max(now, this.next)
    if (turn - now > MAX_QUEUE_MS) throw new BusyError()
    this.next = turn + this.every
    if (turn > now) await sleep(turn - now, undefined, { signal })
  }
}
