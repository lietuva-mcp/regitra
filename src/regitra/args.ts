import { ArgumentError } from '#errors/argument-error'

/** Past any make, model or country Regitra writes (its longest document type is 121 characters). */
export const MAX_NAME = 100

/** The most an amount filter takes: past any vehicle's price, and short of where a number turns exponent. */
export const MAX_AMOUNT = 1e12

/** A quote or backslash would end a Spinta literal early; a control character is no name's. */
const UNQUOTABLE = /["\\\p{Cc}]/u

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** A call's arguments as the client sent them: a client does not hold a call to the schema the tool lists. */
export type Args = Record<string, unknown>

/** The argument key, or null where the call leaves it out or sends null for it. */
function given(args: Args, key: string): unknown {
  return args[key] ?? null
}

/** A name compared with the source's in upper case, as Regitra writes makes, models and countries. */
export function nameFrom(args: Args, key: string): string | null {
  const value = given(args, key)
  if (value === null) return null
  const name = typeof value === 'string' ? value.trim() : ''
  if (name === '' || [...name].length > MAX_NAME || UNQUOTABLE.test(name)) {
    throw new ArgumentError(
      `${key} must be text of 1 to ${MAX_NAME} characters with no quote, backslash or line break`,
    )
  }
  return name.toUpperCase()
}

/** One of a closed set, taken in any case and answered as the source writes it. */
export function oneOf<T extends string>(args: Args, key: string, values: readonly T[]): T | null {
  const value = given(args, key)
  if (value === null) return null
  const asked = typeof value === 'string' ? comparable(value) : null
  const found = values.find((v) => comparable(v) === asked)
  if (found === undefined) {
    throw new ArgumentError(
      `${key} must be one of the values the tool lists for it, such as "${values[0]}"`,
    )
  }
  return found
}

/** s as two spellings of one value compare: in lower case, any run of space (a no-break one too) one space. */
function comparable(s: string): string {
  return s.replace(/\s+/gu, ' ').trim().toLowerCase()
}

/** A calendar day as YYYY-MM-DD. */
export function dateFrom(args: Args, key: string): string | null {
  const value = given(args, key)
  if (value === null) return null
  const [, year, month, day] = (typeof value === 'string' ? DATE.exec(value) : null) ?? []
  const at = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (typeof value !== 'string' || Number.isNaN(at.getTime()) || isoDay(at) !== value) {
    throw new ArgumentError(`${key} must be a calendar day as YYYY-MM-DD, such as 2026-10-31`)
  }
  return value
}

/** The day after a YYYY-MM-DD day, as YYYY-MM-DD. */
export function nextDay(day: string): string {
  const at = new Date(`${day}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + 1)
  return isoDay(at)
}

function isoDay(at: Date): string {
  return at.toISOString().slice(0, 10)
}

/** An amount of money, in whole cents at most. */
export function amountFrom(args: Args, key: string): number | null {
  const value = given(args, key)
  if (value === null) return null
  const cents = typeof value === 'number' ? value * 100 : Number.NaN
  if (
    !Number.isFinite(cents) ||
    cents < 0 ||
    cents > MAX_AMOUNT * 100 ||
    Math.abs(cents - Math.round(cents)) > 1e-6
  ) {
    throw new ArgumentError(
      `${key} must be a number from 0 to ${MAX_AMOUNT}, in whole cents at most`,
    )
  }
  return Math.round(cents) / 100
}
