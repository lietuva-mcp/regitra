import { FaultError } from '#errors/fault-error'
import { RefusedError } from '#errors/refused-error'
import { UnreadableError } from '#errors/unreadable-error'
import { isRecord } from '#mcp/server'
import type { Reader } from '#site/reader'

/** Regitra's models on the API, as dataset/Model under datasets/gov/regitra. */
export const MODELS = {
  vehicles: 'ktpr/ValstybinisNumeris',
  transactions: 'tpsais/Sandoris',
} as const

export type Model = (typeof MODELS)[keyof typeof MODELS]

/**
 * The statuses the API answers now and then by itself, the same request answering a moment later (2026-11-28):
 * asked once more. A 403, 429 or 503 is the API refusing, and is not.
 */
const FAULTS: readonly number[] = [500, 502, 504]

/**
 * The open-data API (Spinta), asked only for counts: count() is the one aggregate it computes itself (it has no
 * sum, no grouping and no distinct, 2026-11-28), and a count names no row.
 */
export class Spinta {
  private readonly origin: URL
  private readonly reader: Reader

  constructor(origin: URL, reader: Reader) {
    this.origin = origin
    this.reader = reader
  }

  /** How many rows of model meet every condition, each a filter in Spinta's syntax. */
  async count(model: Model, conditions: string[], signal: AbortSignal): Promise<number> {
    const target = new URL(`/datasets/gov/regitra/${model}`, this.origin)
    target.search = [...conditions, 'count()'].join('&')
    return countOf(await this.answer(target, signal))
  }

  /** The answer at target. A fault is asked once more, in its turn; a refusal never is. */
  private async answer(target: URL, signal: AbortSignal): Promise<string> {
    try {
      return (await this.reader.get(target, signal)).text
    } catch (error) {
      if (!isFault(error)) throw error
    }
    try {
      return (await this.reader.get(target, signal)).text
    } catch (error) {
      if (isFault(error)) throw new FaultError(error.status)
      if (error instanceof RefusedError) throw new RefusedError(error.status, 2)
      throw error
    }
  }
}

function isFault(error: unknown): error is RefusedError {
  return error instanceof RefusedError && FAULTS.includes(error.status)
}

/**
 * The count an answer holds: one row whose count() is a whole number. Only that number is read, so nothing else a
 * row carries, an identifier least of all, reaches an answer.
 */
function countOf(body: string): number {
  let answer: unknown
  try {
    answer = JSON.parse(body)
  } catch {
    throw new UnreadableError()
  }
  const rows = isRecord(answer) ? answer._data : null
  if (!Array.isArray(rows) || rows.length !== 1) throw new UnreadableError()
  const [row] = rows
  const count = isRecord(row) ? row['count()'] : null
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
    throw new UnreadableError()
  }
  return count
}
