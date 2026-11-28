import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { assertNotJson, labelsIn } from '#test/markdown'
import { closeWorlds, quick, READ_ON } from '#test/world'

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

const SOURCE = `_Source: AB „Regitra“, Transporto priemonių sandorių duomenys (open data published by Valstybės duomenų agentūra, data.gov.lt/datasets/2812), CC BY 4.0, read ${READ_ON}._`

/** October's sale contracts, by how each was paid. */
const OCTOBER_BY_METHOD = `## Transaction documents by payment method

**Count:** 92877
**Document type:** Pirkimo-pardavimo sutartis
**Issued from:** 2026-10-01
**Issued to:** 2026-10-31

| Payment method | Count |
| --- | --- |
| Bankiniu pavedimu | 38917 |
| Grynaisiais pinigais | 49644 |
| Grynaisiais pinigais ir bankiniu pavedimu | 4316 |
| Nenurodyta | 0 |

${SOURCE}`

/** The count an answer gives and the filters it says it counted by, each by its label. */
function counted(text: string): Record<string, string> {
  return Object.fromEntries(labelsIn(text, null))
}

/** The breakdown's rows, each as its cells. */
function rowsOf(text: string): string[][] {
  return text
    .split('\n')
    .filter(
      (line) =>
        line.startsWith('| ') && !line.startsWith('| Payment method') && !line.startsWith('| ---'),
    )
    .map((line) => line.slice(2, -2).split(' | '))
}

test('documents are counted by type and issue date, both days counted in', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, OCTOBER)
  assert.equal(answer.isError, false, answer.text)
  assert.equal(
    answer.text,
    `## Transaction documents

**Count:** 92877
**Document type:** Pirkimo-pardavimo sutartis
**Issued from:** 2026-10-01
**Issued to:** 2026-10-31

${SOURCE}`,
  )
  assert.deepEqual(api.seen, [`${MODEL}?${OCTOBER_FILTER}&count()`])
})

test('by payment method answers the total and each method Regitra writes, in its words', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, { ...OCTOBER, by: 'payment_method' })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(answer.text, OCTOBER_BY_METHOD)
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
  const parts = rowsOf(answer.text)
  assert.deepEqual(parts.at(-1), ['—', '23'])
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
  assert.deepEqual(counted(answer.text), {
    Count: '601',
    'Document type': 'Pirkimo-pardavimo sutartis',
    'Issued from': '2026-10-01',
    'Issued to': '2026-10-31',
    Country: 'VOKIETIJA',
    Currency: 'Euras',
    'Amount at least': '10000',
    'Amount at most': '20000',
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
  assert.deepEqual(counted(answer.text), {
    Count: '4',
    'Document type': 'Pirkimo-pardavimo sutartis',
    'Payment method': 'Grynaisiais pinigais',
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
  assert.deepEqual(counted(answer.text), { Count: '4', 'Document type': written })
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
  assert.equal(all.text, `## Transaction documents\n\n**Count:** 9483802\n\n${SOURCE}`)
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

test('no transaction count is JSON, a breakdown and a refusal included', async () => {
  const { client } = await quick()
  for (const args of [OCTOBER, { ...OCTOBER, by: 'payment_method' }, {}, { by: 'month' }]) {
    assertNotJson((await client.call(TOOL, args)).text)
  }
})
