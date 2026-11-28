import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { assertNotJson, labelsIn } from '#test/markdown'
import { closeWorlds, quick, READ_ON } from '#test/world'

afterEach(closeWorlds)

const TOOL = 'regitra_vehicle_count'
const MODEL = 'ktpr/ValstybinisNumeris'

const RAV4 = `## Registered vehicles: TOYOTA RAV4

**Count:** 24590
**Make:** TOYOTA
**Model:** RAV4
**Match:** contains

_Source: AB „Regitra“, Transporto priemonių valstybiniai numeriai pagal markę ir modelį (open data published by Valstybės duomenų agentūra, data.gov.lt/datasets/2749), CC BY 4.0, read ${READ_ON}._`

/** The count an answer gives, and what it says it counted. */
function counted(text: string): Record<string, string | undefined> {
  const labels = labelsIn(text, null)
  return {
    count: labels.get('Count'),
    make: labels.get('Make'),
    model: labels.get('Model'),
    match: labels.get('Match'),
  }
}

test('a make and model are counted in upper case, as Regitra writes them, each anywhere in its name', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, { make: 'Toyota', model: ' rav4 ' })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(answer.text, RAV4)
  assert.deepEqual(api.seen, [`${MODEL}?marke.contains("TOYOTA")&modelis.contains("RAV4")&count()`])
})

test('an exact match counts only the names written just so', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, { make: 'TOYOTA', model: 'RAV4', match: 'exact' })
  assert.equal(answer.isError, false, answer.text)
  assert.match(answer.text, /^## Registered vehicles: TOYOTA RAV4\n/)
  assert.deepEqual(counted(answer.text), {
    count: '9160',
    make: 'TOYOTA',
    model: 'RAV4',
    match: 'exact',
  })
  assert.deepEqual(api.seen, [`${MODEL}?marke="TOYOTA"&modelis="RAV4"&count()`])
})

test('a make alone, or a model alone, is counted over every name the other has', async () => {
  const { client } = await quick()
  const make = await client.call(TOOL, { make: 'toyota' })
  assert.equal(make.isError, false, make.text)
  assert.match(make.text, /^## Registered vehicles: TOYOTA\n/)
  assert.deepEqual(counted(make.text), {
    count: '178321',
    make: 'TOYOTA',
    model: '—',
    match: 'contains',
  })
  const model = await client.call(TOOL, { model: 'Octavia', make: null })
  assert.equal(model.isError, false, model.text)
  assert.match(model.text, /^## Registered vehicles: OCTAVIA\n/)
  assert.deepEqual(counted(model.text), {
    count: '30359',
    make: '—',
    model: 'OCTAVIA',
    match: 'contains',
  })
})

test('neither a make nor a model counts every vehicle the dataset holds', async () => {
  const { client, api } = await quick()
  const answer = await client.call(TOOL, {})
  assert.equal(answer.isError, false, answer.text)
  assert.match(answer.text, /^## Registered vehicles: every make and model\n/)
  assert.equal(counted(answer.text).count, '2309907')
  assert.deepEqual(api.seen, [`${MODEL}?count()`])
})

test('a name Regitra never writes is a count of 0, not an error', async () => {
  const { client } = await quick()
  const answer = await client.call(TOOL, { make: 'NoSuchMake', match: 'exact' })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(counted(answer.text).count, '0')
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
  assert.equal(counted(answer.text).model, 'TRANSPORTER (T5) & CO')
})

test('no vehicle count is JSON, a count of 0 and a refusal included', async () => {
  const { client } = await quick()
  for (const args of [
    { make: 'Toyota', model: 'RAV4' },
    {},
    { make: 'NoSuchMake' },
    { make: '' },
  ]) {
    assertNotJson((await client.call(TOOL, args)).text)
  }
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
