/** Conditions in Spinta's query syntax, each one part of a count's filter, joined there by &. */

/** What encodeURIComponent leaves as it is and a literal escapes too: all but letters, digits and -_.~ are. */
const SUB_DELIMS = /[!'()*]/g

/**
 * s as a Spinta string literal inside a query: quoted, then escaped whole, so an & or ) in s is the literal's and
 * never ends the filter. s holds no quote nor backslash: the arguments refuse them.
 */
export function quoted(s: string): string {
  return encodeURIComponent(`"${s}"`).replace(
    SUB_DELIMS,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

/** field is value, as the source writes it. */
export function equals(field: string, value: string): string {
  return `${field}=${quoted(value)}`
}

/** value is part of field, as the source writes it. */
export function contains(field: string, value: string): string {
  return `${field}.contains(${quoted(value)})`
}

/** field is at least value: a date as YYYY-MM-DD, or a number. */
export function atLeast(field: string, value: string | number): string {
  return `${field}>=${literal(value)}`
}

/** field is at most value. */
export function atMost(field: string, value: number): string {
  return `${field}<=${value}`
}

/** field is before value, a date as YYYY-MM-DD. */
export function before(field: string, value: string): string {
  return `${field}<${quoted(value)}`
}

function literal(value: string | number): string {
  return typeof value === 'number' ? String(value) : quoted(value)
}
