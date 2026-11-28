import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { TRANSACTIONS_SOURCE } from '#regitra/sources'
import { closeWorlds, quick } from '#test/world'

afterEach(closeWorlds)

const TOOL = 'regitra_transaction_count'
const MODEL = 'tpsais/Sandoris'

/** Sale contracts issued in October 2026, as the tool's arguments and as the filter it sends. */
const OCTOBER = {
  document_type: 'Pirkimo-pardavimo sutartis',
  issued_from: '2026-10-01',
  issued_to: '2026-10-31',
}
const OCTOBER_FILTER =
  'dok_rusis="Pirkimo-pardavimo sutartis"&isd_data>="2026-10-01"&isd_data<"2026-11-01"'

test('documents are counted by type and issue date, both days counted in', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, OCTOBER)
  assert.equal(answer.isError, false, answer.text)
  assert.deepEqual(answer.json, { count: 92877, filters: OCTOBER, source: TRANSACTIONS_SOURCE })
  assert.deepEqual(api.seen, [`${MODEL}?${OCTOBER_FILTER}&count()`])
})

test('by payment method answers the total and each method Regitra writes, in its words', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, { ...OCTOBER, by: 'payment_method' })
  assert.equal(answer.isError, false, answer.text)
  assert.deepEqual(answer.json, {
    count: 92877,
    filters: OCTOBER,
    by_payment_method: [
      { payment_method: 'Bankiniu pavedimu', count: 38917 },
      { payment_method: 'Grynaisiais pinigais', count: 49644 },
      { payment_method: 'Grynaisiais pinigais ir bankiniu pavedimu', count: 4316 },
      { payment_method: 'Nenurodyta', count: 0 },
    ],
    source: TRANSACTIONS_SOURCE,
  })
  assert.deepEqual(api.seen, [
    `${MODEL}?${OCTOBER_FILTER}&count()`,
    `${MODEL}?${OCTOBER_FILTER}&mokejimo_budas="Bankiniu pavedimu"&count()`,
    `${MODEL}?${OCTOBER_FILTER}&mokejimo_budas="Grynaisiais pinigais"&count()`,
    `${MODEL}?${OCTOBER_FILTER}&mokejimo_budas="Grynaisiais pinigais ir bankiniu pavedimu"&count()`,
    `${MODEL}?${OCTOBER_FILTER}&mokejimo_budas="Nenurodyta"&count()`,
  ])
})

test('documents with no payment method, or one unknown here, are the rest of the total', async () => {
  const { client, api } = await quick()
  api.counts.set(`${OCTOBER_FILTER}&count()`, 92900)
  const answer = await client.call(TOOL, { ...OCTOBER, by: 'payment_method' })
  assert.equal(answer.isError, false, answer.text)
  const parts = answer.json.by_payment_method as { payment_method: string | null; count: number }[]
  assert.deepEqual(parts.at(-1), { payment_method: null, count: 23 })
  assert.equal(parts.length, 5)
})

test('parts adding up past the total are an error: the data changed between the requests', async () => {
  const { client, api } = await quick()
  api.counts.set(`${OCTOBER_FILTER}&count()`, 92000)
  const answer = await client.call(TOOL, { ...OCTOBER, by: 'payment_method' })
  assert.equal(answer.isError, true, answer.text)
  assert.match(answer.text, /changed while it was being counted/)
})

test('country, currency and amount narrow the count, the amount bounds counted in', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, {
    ...OCTOBER,
    country: ' Vokietija ',
    currency: 'euras',
    amount_min: 10000,
    amount_max: 20000,
  })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(answer.json.count, 601)
  assert.deepEqual(answer.json.filters, {
    ...OCTOBER,
    country: 'VOKIETIJA',
    currency: 'Euras',
    amount_min: 10000,
    amount_max: 20000,
  })
  assert.deepEqual(api.seen, [
    `${MODEL}?${OCTOBER_FILTER}&salis="VOKIETIJA"&valiuta="Euras"&suma>=10000&suma<=20000&count()`,
  ])
})

test('a closed set takes its values in any case, answered as Regitra writes them', async () => {
  const { client, api } = await quick()
  api.answering = '{"_data":[{"count()":4}]}'
  const answer = await client.call(TOOL, {
    document_type: 'pirkimo-pardavimo SUTARTIS',
    payment_method: 'grynaisiais pinigais',
  })
  assert.equal(answer.isError, false, answer.text)
  assert.deepEqual(answer.json.filters, {
    document_type: 'Pirkimo-pardavimo sutartis',
    payment_method: 'Grynaisiais pinigais',
  })
  assert.deepEqual(api.seen, [
    `${MODEL}?dok_rusis="Pirkimo-pardavimo sutartis"&mokejimo_budas="Grynaisiais pinigais"&count()`,
  ])
})

test('a value Regitra writes with no-break spaces is found written with plain ones', async () => {
  const { client, api } = await quick()
  api.answering = '{"_data":[{"count()":4}]}'
  const answer = await client.call(TOOL, {
    document_type: 'Transporto priemonės registravimo dokumentas (savo turto įvežimo į LR atveju)',
  })
  assert.equal(answer.isError, false, answer.text)
  const written =
    'Transporto priemonės\u00a0registravimo dokumentas (savo turto įvežimo\u00a0į LR atveju)'
  assert.deepEqual(answer.json.filters, { document_type: written })
  assert.deepEqual(api.seen, [`${MODEL}?dok_rusis="${written}"&count()`])
})

test('one day alone is a range of that day; no filter counts every document', async () => {
  const { client, api } = await quick()
  api.answering = '{"_data":[{"count()":4}]}'
  await client.call(TOOL, { issued_to: '2024-02-29' })
  await client.call(TOOL, { issued_from: '2024-12-31' })
  api.answering = null
  const all = await client.call(TOOL, {})
  assert.equal(all.isError, false, all.text)
  assert.deepEqual(all.json, { count: 9483802, filters: {}, source: TRANSACTIONS_SOURCE })
  assert.deepEqual(api.seen, [
    `${MODEL}?isd_data<"2024-03-01"&count()`,
    `${MODEL}?isd_data>="2024-12-31"&count()`,
    `${MODEL}?count()`,
  ])
})

test('bad arguments are refused before the API is asked', async () => {
  const { client, api } = await quick()
  for (const args of [
    { document_type: 'Sale' },
    { document_type: 5 },
    { issued_from: '2026-13-01' },
    { issued_from: '2026-02-30' },
    { issued_from: '26-10-01' },
    { issued_from: '2026-10-01T00:00:00' },
    { issued_from: '2026-11-01', issued_to: '2026-10-31' },
    { payment_method: 'Card' },
    { currency: 'EUR' },
    { country: '' },
    { country: 'LIETUVA"' },
    { country: 7 },
    { amount_min: 100 },
    { currency: 'Euras', amount_min: -1 },
    { currency: 'Euras', amount_min: '100' },
    { currency: 'Euras', amount_max: true },
    { currency: 'Euras', amount_max: 1e13 },
    { currency: 'Euras', amount_min: 200, amount_max: 100 },
    { by: 'month' },
    { by: 'payment_method', payment_method: 'Nenurodyta' },
  ]) {
    const answer = await client.call(TOOL, args)
    assert.equal(answer.isError, true, `${JSON.stringify(args)} answered ${answer.text}`)
  }
  assert.equal(api.seen.length, 0)
})
