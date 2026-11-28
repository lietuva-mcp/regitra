import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { ANSWER_LIMIT } from '#site/reader'
import { labelsIn } from '#test/markdown'
import { closeWorlds, quick } from '#test/world'

afterEach(closeWorlds)

const TOOL = 'regitra_vehicle_count'
const RAV4 = { make: 'TOYOTA', model: 'RAV4' }

test('the API refusing is an error, sent once and never retried', async () => {
  for (const status of [403, 429, 503, 400]) {
    const { client, api } = await quick()
    api.refusing = status
    const answer = await client.call(TOOL, RAV4)
    assert.equal(answer.isError, true, answer.text)
    assert.equal(
      answer.text,
      `the open-data API answered HTTP ${status}, asked once; it is not asked again`,
    )
    assert.equal(api.seen.length, 1, `${status} was asked ${api.seen.length} times`)
  }
})

test('a dataset the API does not have is an error saying so, asked once', async () => {
  const { client, api } = await quick()
  api.refusing = 404
  const answer = await client.call(TOOL, RAV4)
  assert.equal(answer.isError, true)
  assert.match(answer.text, /no such dataset \(HTTP 404\)/)
  assert.equal(api.seen.length, 1)
})

test('a bot challenge is an error saying so, sent once and never retried', async () => {
  const { client, api } = await quick()
  api.challenging = true
  const answer = await client.call(TOOL, RAV4)
  assert.equal(answer.isError, true)
  assert.match(answer.text, /HTTP 403 with a bot check/)
  assert.equal(api.seen.length, 1)
})

// The API answers 500 now and then by itself, the same request answering a moment later (2026-11-28).
test('a server fault is asked once more, in its turn, and answered when it passes', async () => {
  for (const fault of [500, 502, 504]) {
    const { client, api } = await quick()
    api.failing = 1
    api.fault = fault
    const answer = await client.call(TOOL, RAV4)
    assert.equal(answer.isError, false, `${fault}: ${answer.text}`)
    assert.equal(labelsIn(answer.text, null).get('Count'), '24590')
    assert.equal(api.seen.length, 2, `${fault} was not asked again once`)
  }
})

test('a server fault twice in a row is an error and not asked a third time', async () => {
  const { client, api } = await quick()
  api.failing = 5
  const answer = await client.call(TOOL, RAV4)
  assert.equal(answer.isError, true, answer.text)
  assert.match(answer.text, /failed with HTTP 500 twice in a row/)
  assert.equal(api.seen.length, 2)
})

test('a refusal after a fault says the request was sent twice', async () => {
  const { client, api } = await quick()
  api.failing = 1
  api.thenRefusing = 429
  const answer = await client.call(TOOL, RAV4)
  assert.equal(answer.isError, true, answer.text)
  assert.match(answer.text, /HTTP 429, asked twice, the first a server fault/)
  assert.equal(api.seen.length, 2)
})

test('one part of a breakdown failing fails the whole call, and the parts after it are not asked', async () => {
  const { client, api } = await quick()
  api.counts.set('count()', 10)
  api.counts.set('mokejimo_budas="Bankiniu pavedimu"&count()', 4)
  // The next part, cash, has no saved answer: refused with a 400, as Spinta refuses a query it cannot run.
  const answer = await client.call('regitra_transaction_count', { by: 'payment_method' })
  assert.equal(answer.isError, true, answer.text)
  assert.match(answer.text, /^the open-data API answered HTTP 400, asked once/)
  assert.equal(api.seen.length, 3)
})

test('an answer that is no count is an error, and is not asked again', async () => {
  for (const body of [
    '<html><body>The URL you requested has been blocked</body></html>',
    '{"_data":[]}',
    '{"_data":[{"count()":1},{"count()":2}]}',
    '{"_data":[{}]}',
    '{"_data":[{"count()":"5"}]}',
    '{"_data":[{"count()":-1}]}',
    '{"_data":[{"count()":1.5}]}',
    '{"_data":{"count()":1}}',
    '{"errors":[{"code":"UnknownMethod"}]}',
    'null',
    '[]',
  ]) {
    const { client, api } = await quick()
    api.answering = body
    const answer = await client.call(TOOL, RAV4)
    assert.equal(answer.isError, true, `${body} answered ${answer.text}`)
    assert.match(answer.text, /not a count/, body)
    assert.equal(api.seen.length, 1, `${body} was asked again`)
  }
})

test('an answer past the size limit is an error saying so', async () => {
  const { client, api } = await quick()
  api.answering = `{"_data":[{"count()":1}],"padding":"${'x'.repeat(ANSWER_LIMIT)}"}`
  const answer = await client.call(TOOL, RAV4)
  assert.equal(answer.isError, true, answer.text)
  assert.match(answer.text, /larger than the 12 MB this server reads/)
})

test('an API that cannot be reached says so', async () => {
  const { client, api } = await quick()
  await api.close()
  const answer = await client.call(TOOL, RAV4)
  assert.equal(answer.isError, true, answer.text)
  assert.match(answer.text, /could not be reached/)
})
