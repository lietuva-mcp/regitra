import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { PACE_MS } from '#site/pacer'
import { FakeSite } from '#test/fake-site'
import { labelsIn } from '#test/markdown'
import { closeWorlds, quick, world } from '#test/world'

afterEach(closeWorlds)

const TOOL = 'regitra_vehicle_count'
const MOVED = '/datasets/gov/regitra/ktpr/ValstybinisNumeris?marke="TOYOTA"&modelis="RAV4"&count()'

test('a redirect on the origin is followed, in its own turn', async () => {
  const { client, api } = await world(PACE_MS, {})
  api.redirecting = { location: MOVED, times: 1 }
  const started = performance.now()
  const answer = await client.call(TOOL, { make: 'TOYOTA', model: 'RAV4' })
  assert.equal(answer.isError, false, answer.text)
  assert.equal(labelsIn(answer.text, null).get('Count'), '9160')
  assert.equal(api.seen.length, 2)
  assert.ok(performance.now() - started >= PACE_MS - 5, 'the redirect was not paced')
})

test('a redirect off the origin is refused, and the other origin never asked', async () => {
  const elsewhere = await FakeSite.start((_request, response) =>
    response.end('{"_data":[{"count()":1}]}'),
  )
  try {
    const { client, api } = await quick()
    api.redirecting = { location: `${elsewhere.origin}${MOVED}`, times: 1 }
    const answer = await client.call(TOOL, { make: 'TOYOTA', model: 'RAV4' })
    assert.equal(answer.isError, true)
    assert.match(answer.text, /redirected away/)
    assert.equal(elsewhere.seen.length, 0)
  } finally {
    await elsewhere.close()
  }
})

test('a redirect loop is given up after 3 redirects', async () => {
  const { client, api } = await quick()
  api.redirecting = { location: MOVED, times: Number.POSITIVE_INFINITY }
  const answer = await client.call(TOOL, { make: 'TOYOTA', model: 'RAV4' })
  assert.equal(answer.isError, true)
  assert.match(answer.text, /redirected more than 3 times/)
  assert.equal(api.seen.length, 4)
})
