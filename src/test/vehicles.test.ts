import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { VEHICLES_SOURCE } from '#regitra/sources'
import { closeWorlds, quick } from '#test/world'

afterEach(closeWorlds)

const TOOL = 'regitra_vehicle_count'
const MODEL = 'ktpr/ValstybinisNumeris'

test('a make and model are counted in upper case, as Regitra writes them, each anywhere in its name', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, { make: 'Toyota', model: ' rav4 ' })
  assert.equal(answer.isError, false, answer.text)
  assert.deepEqual(answer.json, {
    count: 24590,
    make: 'TOYOTA',
    model: 'RAV4',
    match: 'contains',
    source: VEHICLES_SOURCE,
  })
  assert.deepEqual(api.seen, [`${MODEL}?marke.contains("TOYOTA")&modelis.contains("RAV4")&count()`])
})

test('an exact match counts only the names written just so', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, { make: 'TOYOTA', model: 'RAV4', match: 'exact' })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(answer.json.count, 9160)
  assert.equal(answer.json.match, 'exact')
  assert.deepEqual(api.seen, [`${MODEL}?marke="TOYOTA"&modelis="RAV4"&count()`])
})

test('a make alone, or a model alone, is counted over every name the other has', async () => {
  const { client } = await quick()
  const make = await client.call(TOOL, { make: 'toyota' })
  assert.equal(make.isError, false, make.text)
  assert.deepEqual([make.json.count, make.json.make, make.json.model], [178321, 'TOYOTA', null])
  const model = await client.call(TOOL, { model: 'Octavia', make: null })
  assert.equal(model.isError, false, model.text)
  assert.deepEqual([model.json.count, model.json.make, model.json.model], [30359, null, 'OCTAVIA'])
})

test('neither a make nor a model counts every vehicle the dataset holds', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, {})
  assert.equal(answer.isError, false, answer.text)
  assert.equal(answer.json.count, 2309907)
  assert.deepEqual(api.seen, [`${MODEL}?count()`])
})

test('a name Regitra never writes is a count of 0, not an error', async () => {
  const { client } = await quick()
  const answer = await client.call(TOOL, { make: 'NoSuchMake', match: 'exact' })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(answer.json.count, 0)
})

test('an ampersand, a comma or a bracket in a name stays inside its literal', async () => {
  const { client, api } = await quick()
  api.answering = '{"_data":[{"count()":3}]}'
  const answer = await client.call(TOOL, { make: 'Volkswagen, VW', model: 'Transporter (T5) & co' })
  assert.equal(answer.isError, false, answer.text)
  assert.deepEqual(api.seen, [
    `${MODEL}?marke.contains("VOLKSWAGEN, VW")&modelis.contains("TRANSPORTER (T5) & CO")&count()`,
  ])
  // Escaped, an & or ) in a name is the literal's: the API reads it as text, never as the end of the filter.
  assert.match(api.raw[0] ?? '', /TRANSPORTER%20%28T5%29%20%26%20CO/)
})

test('bad arguments are refused before the API is asked', async () => {
  const { client, api } = await quick()
  for (const args of [
    { make: 5 },
    { make: '' },
    { make: '   ' },
    { make: 'A'.repeat(101) },
    { make: 'TOYOTA "X"' },
    { model: 'RAV4\\' },
    { model: 'RAV\n4' },
    { make: 'TOYOTA', match: 'fuzzy' },
    { make: 'TOYOTA', match: 1 },
  ]) {
    const answer = await client.call(TOOL, args)
    assert.equal(answer.isError, true, `${JSON.stringify(args)} answered ${answer.text}`)
  }
  assert.equal(api.seen.length, 0)
})
