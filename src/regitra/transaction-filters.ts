import { ArgumentError } from '#errors/argument-error'
import { type Args, amountFrom, dateFrom, nameFrom, nextDay, oneOf } from '#regitra/args'
import { atLeast, atMost, before, equals } from '#regitra/filter'
import {
  CURRENCIES,
  type Currency,
  DOCUMENT_TYPES,
  type DocumentType,
  PAYMENT_METHODS,
  type PaymentMethod,
} from '#regitra/values'

/** What a count of transaction documents is narrowed by; null where the call does not narrow it. */
export type Filters = {
  document_type: DocumentType | null
  /** The first day of issue counted, YYYY-MM-DD. */
  issued_from: string | null
  /** The last day of issue counted, YYYY-MM-DD. */
  issued_to: string | null
  /** In upper case, as Regitra writes countries. */
  country: string | null
  currency: Currency | null
  payment_method: PaymentMethod | null
  amount_min: number | null
  amount_max: number | null
}

export type Asked = { filters: Filters; byPaymentMethod: boolean }

/** The call's filters, each checked, and the ones that only make sense together checked together. */
export function filtersFrom(args: Args): Asked {
  const filters: Filters = {
    document_type: oneOf(args, 'document_type', DOCUMENT_TYPES),
    issued_from: dateFrom(args, 'issued_from'),
    issued_to: dateFrom(args, 'issued_to'),
    country: nameFrom(args, 'country'),
    currency: oneOf(args, 'currency', CURRENCIES),
    payment_method: oneOf(args, 'payment_method', PAYMENT_METHODS),
    amount_min: amountFrom(args, 'amount_min'),
    amount_max: amountFrom(args, 'amount_max'),
  }
  const byPaymentMethod = oneOf(args, 'by', ['payment_method']) !== null
  together(filters, byPaymentMethod)
  return { filters, byPaymentMethod }
}

function together(filters: Filters, byPaymentMethod: boolean): void {
  const { issued_from: from, issued_to: to, amount_min: min, amount_max: max } = filters
  if (from !== null && to !== null && from > to) {
    throw new ArgumentError('issued_from must be on or before issued_to')
  }
  if ((min !== null || max !== null) && filters.currency === null) {
    throw new ArgumentError(
      "amount_min and amount_max need currency: an amount is in its document's own currency",
    )
  }
  if (min !== null && max !== null && min > max) {
    throw new ArgumentError('amount_min must be at most amount_max')
  }
  if (byPaymentMethod && filters.payment_method !== null) {
    throw new ArgumentError(
      'by "payment_method" breaks the count down by every method: leave payment_method out',
    )
  }
}

/** The filters as Spinta conditions on the documents' fields, the last day of issue counted in. */
export function conditionsOf(filters: Filters): string[] {
  const conditions: (string | null)[] = [
    filters.document_type === null ? null : equals('dok_rusis', filters.document_type),
    filters.issued_from === null ? null : atLeast('isd_data', filters.issued_from),
    filters.issued_to === null ? null : before('isd_data', nextDay(filters.issued_to)),
    filters.country === null ? null : equals('salis', filters.country),
    filters.currency === null ? null : equals('valiuta', filters.currency),
    filters.payment_method === null ? null : equals('mokejimo_budas', filters.payment_method),
    filters.amount_min === null ? null : atLeast('suma', filters.amount_min),
    filters.amount_max === null ? null : atMost('suma', filters.amount_max),
  ]
  return conditions.filter((c) => c !== null)
}

/** The filters the call gave, as the answer repeats them: what was counted, in Regitra's words. */
export function givenOf(filters: Filters): Partial<Filters> {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== null))
}
