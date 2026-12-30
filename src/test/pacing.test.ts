import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { configFrom } from '#config'
import { BusyError } from '#errors/busy-error'
import { MAX_QUEUE_MS, PACE_MS, Pacer } from '#site/pacer'
import { closeWorlds, quick, world } from '#test/world'

afterEach(closeWorlds)

const OCTOBER = {
  document_type: 'Pirkimo-pardavimo sutartis',
  issued_from: '2026-10-01',
  issued_to: '2026-10-31',
}

test('the API is asked at most once per pace, a fault asked again in its turn, the first at once', async () => {
  const { client, api } = await world(PACE_MS, {})
  api.failing = 1
  const started = performance.now()
  const answer = await client.call('regitra_transaction_count', {
    ...OCTOBER,
    by: 'payment_method',
  })
  assert.equal(answer.isError, false, answer.text)
  const [first, ...rest] = api.arrived
  assert.equal(rest.length, 5, api.seen.join('\n'))
  assert.ok((first ?? Number.POSITIVE_INFINITY) - started < PACE_MS, 'the first request waited')
  // Held to the first call, not to the request before: one that arrives late shortens the gap after it, never this.
  rest.forEach((at, i) => {
    const since = at - started
    assert.ok(
      since >= PACE_MS * (i + 1) - 1,
      `request ${i + 2} came ${since.toFixed(0)} ms after the first call`,
    )
  })
})

test('the API is paced at 250 ms, as data.gov.lt keeps up with', () => {
  assert.equal(PACE_MS, 250)
  assert.equal(configFrom({}).pace, PACE_MS)
  assert.equal(configFrom({}).origin.href, 'https://get.data.gov.lt/')
})

// One agent's burst would otherwise book minutes of turns and queue every other call behind it.
test('a turn further off than the queue is refused at once and books nothing', async () => {
  const pacer = new Pacer(MAX_QUEUE_MS / 2 + 100)
  const waiting = new AbortController()
  const booked = [pacer.wait(waiting.signal), pacer.wait(waiting.signal)]
  const started = performance.now()
  await assert.rejects(pacer.wait(waiting.signal), BusyError)
  assert.ok(performance.now() - started < 50, 'refusing was not at once')
  await sleep(300)
  // Had the refused call booked its turn, this one's would be past the queue too.
  const next = pacer.wait(waiting.signal)
  const refused = await Promise.race([
    next.then(
      () => false,
      (error: unknown) => error instanceof BusyError,
    ),
    sleep(50, false),
  ])
  assert.equal(refused, false, 'the refused call booked a turn')
  waiting.abort()
  await Promise.allSettled([...booked, next])
})

test('a call the client cancels while waiting its turn is dropped, the API never asked for it', async () => {
  const { client, api } = await world(PACE_MS, {})
  await client.call('regitra_vehicle_count', {})
  const pending = client.call('regitra_vehicle_count', {})
  client.notify('notifications/cancelled', { requestId: client.lastId })
  const answered = await Promise.race([pending.then(() => true), sleep(PACE_MS * 2, false)])
  assert.equal(answered, false, 'the cancelled call was answered')
  assert.equal(api.seen.length, 1, 'the cancelled call still asked the API')
  const ping = await client.request('ping', {})
  assert.deepEqual(ping.result, {})
})

test('a call the client cancels while the API holds its answer is dropped mid-request', {
  timeout: 5_000,
}, async () => {
  const { client, api } = await quick()
  let release = () => {}
  api.holding = new Promise((resolve) => {
    release = resolve
  })
  const pending = client.call('regitra_vehicle_count', {})
  await api.firstRequest()
  client.notify('notifications/cancelled', { requestId: client.lastId })
  const until = performance.now() + 2_000
  while (!api.dropped && performance.now() < until) await sleep(5)
  assert.equal(api.dropped, true, 'the request was not dropped')
  const answered = await Promise.race([pending.then(() => true), sleep(100, false)])
  assert.equal(answered, false, 'the cancelled call was answered')
  assert.equal(api.seen.length, 1, 'asked on after the cancelling')
  release()
})
