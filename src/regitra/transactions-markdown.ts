import { answer, heading, labelled, sourceLine, table } from '#mcp/markdown'
import { TRANSACTIONS_SOURCE } from '#regitra/sources'
import type { Filters } from '#regitra/transaction-filters'

/** One payment method's share of a count; null for documents with no method or one this server does not know. */
export type Part = { payment_method: string | null; count: number }

/** A count of documents, the filters it was counted by, and its parts by payment method where they were asked. */
export type TransactionsCounted = { count: number; filters: Filters; parts: Part[] | null }

const LABELS: Record<keyof Filters, string> = {
  document_type: 'Document type',
  issued_from: 'Issued from',
  issued_to: 'Issued to',
  country: 'Country',
  currency: 'Currency',
  payment_method: 'Payment method',
  amount_min: 'Amount at least',
  amount_max: 'Amount at most',
}

/**
 * The count as Markdown: the count and each filter the call gave, then the parts as a table where they were asked,
 * a part with no method as —, and the source last.
 */
export function transactionCountMarkdown(counted: TransactionsCounted, read: Date): string {
  const { count, filters, parts } = counted
  const given = (Object.keys(LABELS) as (keyof Filters)[]).filter((key) => filters[key] !== null)
  return answer([
    heading(parts === null ? 'Transaction documents' : 'Transaction documents by payment method'),
    [labelled('Count', count), ...given.map((key) => labelled(LABELS[key], filters[key]))].join(
      '\n',
    ),
    ...(parts === null
      ? []
      : [
          table(
            ['Payment method', 'Count'],
            parts.map((part) => [part.payment_method, part.count]),
          ),
        ]),
    sourceLine(TRANSACTIONS_SOURCE, read),
  ])
}
