import { ShiftedError } from '#errors/shifted-error'
import type { Tool } from '#mcp/server'
import { MAX_AMOUNT, MAX_NAME } from '#regitra/args'
import { equals } from '#regitra/filter'
import { TRANSACTIONS_SOURCE } from '#regitra/sources'
import { MODELS, type Spinta } from '#regitra/spinta'
import { conditionsOf, filtersFrom, givenOf } from '#regitra/transaction-filters'
import { CURRENCIES, DOCUMENT_TYPES, PAYMENT_METHODS } from '#regitra/values'

/** One payment method's share of a count; null for documents with no method or one this server does not know. */
type Part = { payment_method: string | null; count: number }

export function transactionCountTool(api: Spinta): Tool {
  return {
    name: 'regitra_transaction_count',
    description:
      "How many vehicle transaction documents Regitra's register of vehicle owners records (sale contracts, " +
      'invoices, gifts, inheritances and the other kinds listed under document_type; one per document, kept since ' +
      '2021-05-01 and updated daily), counted by the open-data API itself, with any of these filters: the kind of ' +
      'document, the days it was issued (both counted in), the country of the transaction, its currency, how it ' +
      'was paid, and its amount. With by "payment_method", also by_payment_method: the count for each method in ' +
      "Regitra's words, and a last entry with payment_method null for documents with none or one this server " +
      'does not know, only when there are any; that is five requests, and can take a minute when the API is ' +
      'slow. The API counts but cannot add amounts up (it has no sum), so no tool totals what documents are ' +
      'worth; amount_min and amount_max count the documents within an amount instead. The data has no make, ' +
      'model or year of the vehicle, and never names a document, a vehicle or a person.',
    inputSchema: {
      type: 'object',
      properties: {
        document_type: {
          type: 'string',
          enum: [...DOCUMENT_TYPES],
          description:
            'The kind of document, as Regitra writes it: a sale is "Pirkimo-pardavimo sutartis" (a contract) or ' +
            '"Sąskaita (mokėjimą patvirtinantis dokumentas)" (an invoice).',
        },
        issued_from: {
          type: 'string',
          format: 'date',
          description: 'The first day of issue counted, as YYYY-MM-DD.',
        },
        issued_to: {
          type: 'string',
          format: 'date',
          description: 'The last day of issue counted, as YYYY-MM-DD.',
        },
        country: {
          type: 'string',
          minLength: 1,
          maxLength: MAX_NAME,
          description:
            'The country of the transaction, its Lithuanian name, such as "LIETUVA", "VOKIETIJA" or "LENKIJA"; ' +
            'compared in upper case. A name Regitra never writes is a count of 0.',
        },
        currency: {
          type: 'string',
          enum: [...CURRENCIES],
          description:
            'The currency of the amount, in Lithuanian; nearly every document is in "Euras".',
        },
        payment_method: {
          type: 'string',
          enum: [...PAYMENT_METHODS],
          description:
            'How it was paid: by bank transfer, in cash, both, or not stated ("Nenurodyta").',
        },
        amount_min: {
          type: 'number',
          minimum: 0,
          maximum: MAX_AMOUNT,
          description: 'The least amount counted, in currency, which it needs.',
        },
        amount_max: {
          type: 'number',
          minimum: 0,
          maximum: MAX_AMOUNT,
          description: 'The greatest amount counted, in currency, which it needs.',
        },
        by: {
          type: 'string',
          enum: ['payment_method'],
          description: 'Break the count down by payment method; not with a payment_method filter.',
        },
      },
      required: [],
    },
    annotations: {
      title: 'Count vehicle transaction documents',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    async handle(args, signal) {
      const { filters: asked, byPaymentMethod } = filtersFrom(args)
      const conditions = conditionsOf(asked)
      const count = await api.count(MODELS.transactions, conditions, signal)
      const filters = givenOf(asked)
      const answer = byPaymentMethod
        ? { count, filters, by_payment_method: await partsOf(api, { conditions, count }, signal) }
        : { count, filters }
      return [{ type: 'text', text: JSON.stringify({ ...answer, source: TRANSACTIONS_SOURCE }) }]
    },
  }
}

/** Filters (as conditions) whose documents number count. */
type Counted = { conditions: string[]; count: number }

/** Each payment method's count among the documents counted, asked one after another, and what is left. */
async function partsOf(api: Spinta, total: Counted, signal: AbortSignal): Promise<Part[]> {
  const parts: Part[] = []
  for (const method of PAYMENT_METHODS) {
    const conditions = [...total.conditions, equals('mokejimo_budas', method)]
    parts.push({
      payment_method: method,
      count: await api.count(MODELS.transactions, conditions, signal),
    })
  }
  const rest = total.count - parts.reduce((sum, part) => sum + part.count, 0)
  if (rest < 0) throw new ShiftedError()
  return rest === 0 ? parts : [...parts, { payment_method: null, count: rest }]
}
