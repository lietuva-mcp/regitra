import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { assertNotJson, labelsIn, sourceIn } from '#test/markdown'
import { closeWorlds, quick } from '#test/world'

afterEach(closeWorlds)

/** The identifiers of the rows behind a count, as Spinta's own :summary answers carry them beside theirs. */
const IDENTIFIERS = {
  _id: '59e046e3-2c36-4479-a11b-62dacc002feb',
  _revision: 'dcc6c0d7-c8dd-4ee8-9318-8e9908dd5d73',
  vda_id: '000008398921ea6',
  valst_nr_zym: 'XXX000',
  dok_id: '0000009f049a723',
  veiklos_id: '47fdc10b837b508',
}

const OCTOBER = {
  document_type: 'Pirkimo-pardavimo sutartis',
  issued_from: '2026-10-01',
  issued_to: '2026-10-31',
}

/** A call of every kind the tools take, each answered from the API's saved answers. */
const CALLS: [string, Record<string, unknown>][] = [
  ['regitra_vehicle_count', { make: 'TOYOTA', model: 'RAV4' }],
  ['regitra_vehicle_count', { make: 'TOYOTA', model: 'RAV4', match: 'exact' }],
  ['regitra_vehicle_count', {}],
  ['regitra_transaction_count', OCTOBER],
  ['regitra_transaction_count', { ...OCTOBER, by: 'payment_method' }],
  [
    'regitra_transaction_count',
    { ...OCTOBER, country: 'VOKIETIJA', currency: 'Euras', amount_min: 10000, amount_max: 20000 },
  ],
]

const ROW_LEVEL =
  /vda_id|dok_id|veiklos_id|_id|_revision|valst_nr_zym|XXX000|59e046e3|000008398921ea6|47fdc10b/

test('no answer carries a row-level identifier, even when the API sends one with its count', async () => {
  for (const [tool, args] of CALLS) {
    const { client, api } = await quick()
    api.alongside = IDENTIFIERS
    const answer = await client.call(tool, args)
    assert.equal(answer.isError, false, `${tool} ${JSON.stringify(args)}: ${answer.text}`)
    assert.match(labelsIn(answer.text, null).get('Count') ?? '', /^\d+$/, answer.text)
    assert.doesNotMatch(answer.text, ROW_LEVEL, `${tool} ${JSON.stringify(args)}`)
  }
})

test('every request asks the API for a count, never for a row', async () => {
  const { client, api } = await quick()
  for (const [tool, args] of CALLS) {
    const answer = await client.call(tool, args)
    assert.equal(answer.isError, false, answer.text)
  }
  assert.equal(api.seen.length, 10)
  for (const query of api.seen) {
    assert.match(query, /^[a-z]+\/[A-Za-z]+\?(.+&)?count\(\)$/, query)
    assert.doesNotMatch(query, /select\(|limit\(|sort\(|page\(|:summary|:format|_id/, query)
  }
})

test('every answer names its dataset and licence', async () => {
  for (const [tool, args] of CALLS) {
    const { client } = await quick()
    const answer = await client.call(tool, args)
    assert.equal(answer.isError, false, answer.text)
    assert.match(
      sourceIn(answer.text),
      /^_Source: AB „Regitra“.*data\.gov\.lt\/datasets\/\d+\), CC BY 4\.0, read \d{4}-\d{2}-\d{2}\._$/,
    )
  }
})

test('no answer is JSON: each is Markdown, a heading first', async () => {
  for (const [tool, args] of CALLS) {
    const { client } = await quick()
    const answer = await client.call(tool, args)
    assertNotJson(answer.text)
    assert.match(answer.text, /^## /, answer.text)
  }
})
