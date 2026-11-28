import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { configFrom } from '#config'
import { ConfigError } from '#errors/config-error'
import { closeWorlds, quick, TEST_PACE_MS, world } from '#test/world'
import { VERSION } from '#version'

afterEach(closeWorlds)

const MALFORMED = ['', 'a b', '-example.com', 'x) Mozilla/5.0 (', 'x'.repeat(101)]

test('the API is told who is asking, on every request, never as a browser', async () => {
  const { client, api } = await quick()
  await client.call('regitra_transaction_count', {
    document_type: 'Pirkimo-pardavimo sutartis',
    issued_from: '2026-10-01',
    issued_to: '2026-10-31',
    by: 'payment_method',
  })
  assert.equal(api.agents.length, 5)
  for (const agent of api.agents) {
    assert.match(
      agent,
      /^lietuva-mcp-regitra\/\d+\.\d+\.\d+ \(\+https:\/\/github\.com\/lietuva-mcp\/regitra\)$/,
    )
  }
})

test('the API is told who runs the server when someone hosts it', async () => {
  const { client, api } = await world(TEST_PACE_MS, { LIETUVA_MCP_OPERATOR: 'example.org' })
  await client.call('regitra_vehicle_count', {})
  assert.equal(
    api.agents[0],
    `lietuva-mcp-regitra/${VERSION} (+https://github.com/lietuva-mcp/regitra; operated by example.org)`,
  )
})

test('an operator name that could forge the user agent is refused', () => {
  for (const operator of MALFORMED) {
    assert.throws(() => configFrom({ LIETUVA_MCP_OPERATOR: operator }), ConfigError, operator)
  }
})

test('a malformed operator stops the server at start, saying why', () => {
  const started = spawnSync(
    process.execPath,
    [fileURLToPath(new URL('../main.ts', import.meta.url))],
    {
      env: { ...process.env, LIETUVA_MCP_OPERATOR: 'a b' },
      input: '{"jsonrpc":"2.0","id":1,"method":"ping"}\n',
      encoding: 'utf8',
      timeout: 10_000,
    },
  )
  assert.equal(started.status, 1)
  assert.equal(started.stdout, '')
  assert.match(
    started.stderr,
    /^regitra-mcp: LIETUVA_MCP_OPERATOR must be a name such as example\.com/,
  )
})
