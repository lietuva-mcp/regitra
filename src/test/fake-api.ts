import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'
import { FakeSite } from '#test/fake-site'

/** The API's own answers, saved from get.data.gov.lt (2026-11-28): by model, each query's answer as it came. */
const FIXTURES = new URL('../../fixtures/', import.meta.url)

const PREFIX = '/datasets/gov/regitra/'

/** The saved answers of each model, by the query as the API decodes it. */
const SAVED: Record<string, Record<string, unknown>> = {
  'ktpr/ValstybinisNumeris': saved('ktpr.json'),
  'tpsais/Sandoris': saved('tpsais.json'),
}

function saved(file: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(file, FIXTURES), 'utf8')) as Record<string, unknown>
}

/** What Spinta answers a query it cannot run: an error, so a query nobody saved fails its test loudly. */
const UNKNOWN_QUERY = JSON.stringify({
  errors: [{ type: 'system', code: 'UnknownMethod', message: 'no answer saved for this query' }],
})

/** A redirect the API answers, to location, for the first times requests. */
type Redirecting = { location: string; times: number }

/** data.gov.lt's API on 127.0.0.1, answering the saved answers, every query recorded. */
export class FakeApi {
  /** Each query as model?query, its escapes decoded as the API decodes them. */
  readonly seen: string[] = []
  /** Each query as sent, before its escapes are decoded. */
  readonly raw: string[] = []
  /** When each request arrived, by performance.now(). */
  readonly arrived: number[] = []
  /** The status every request is answered with instead of a count, when not 0. */
  refusing = 0
  /** Whether every request is answered 403 with Cloudflare's challenge header. */
  challenging = false
  /** How many requests in a row are answered fault before the count is, as the real API does now and then. */
  failing = 0
  fault = 500
  /** The status answered once failing runs out, instead of the count, when not 0. */
  thenRefusing = 0
  /** A body answered to every request in place of the saved one: an outage page, or an API that changed. */
  answering: string | null = null
  /** Fields answered beside every saved count, as Spinta's own :summary answers carry rows' identifiers. */
  alongside: Record<string, unknown> = {}
  /** Counts answered in place of the saved ones, by the decoded query: the data as it changes. */
  readonly counts = new Map<string, number>()
  redirecting: Redirecting | null = null
  /** While set, every request is held until it settles: an API that hangs. */
  holding: Promise<void> | null = null
  /** Whether a held request's connection was closed by the client before it was answered. */
  dropped = false
  private site: FakeSite | null = null

  static async start(): Promise<FakeApi> {
    const api = new FakeApi()
    api.site = await FakeSite.start((request, response) => api.serve(request, response))
    return api
  }

  get origin(): string {
    return this.site?.origin ?? ''
  }

  get agents(): string[] {
    return this.site?.agents ?? []
  }

  /** Once a request has arrived; past two seconds without one, the test fails rather than hangs. */
  async firstRequest(): Promise<void> {
    const until = performance.now() + 2_000
    while (this.seen.length === 0) {
      if (performance.now() > until) assert.fail('the API was never asked')
      await sleep(5)
    }
  }

  close(): Promise<void> {
    return this.site?.close() ?? Promise.resolve()
  }

  private serve(request: IncomingMessage, response: ServerResponse): void {
    const target = request.url ?? '/'
    const at = target.indexOf('?')
    const model = (at < 0 ? target : target.slice(0, at)).replace(PREFIX, '')
    const raw = at < 0 ? '' : target.slice(at + 1)
    const query = decodeURIComponent(raw)
    this.seen.push(`${model}?${query}`)
    this.raw.push(raw)
    this.arrived.push(performance.now())
    if (this.holding === null) {
      this.answer(response, model, query)
      return
    }
    response.on('close', () => {
      if (!response.writableEnded) this.dropped = true
    })
    void this.holding.then(() => {
      if (!response.destroyed) this.answer(response, model, query)
    })
  }

  private answer(response: ServerResponse, model: string, query: string): void {
    if (this.redirecting !== null && this.redirecting.times-- > 0) {
      response.writeHead(307, { location: this.redirecting.location })
      response.end()
    } else if (this.challenging) {
      response.writeHead(403, { 'content-type': 'text/html', 'cf-mitigated': 'challenge' })
      response.end('<!doctype html><title>Just a moment...</title>')
    } else if (this.refusing !== 0) page(response, this.refusing, '')
    // Counted down only once past a refusal, so a fault's count is the faults answered.
    else if (this.failing-- > 0)
      page(response, this.fault, '<html><body>Internal Server Error</body></html>')
    else if (this.thenRefusing !== 0) page(response, this.thenRefusing, '')
    else if (this.answering !== null) json(response, 200, this.answering)
    else this.saved(response, model, query)
  }

  private saved(response: ServerResponse, model: string, query: string): void {
    const answer = this.counts.has(query)
      ? { _data: [{ 'count()': this.counts.get(query) }] }
      : SAVED[model]?.[query]
    if (answer === undefined) {
      json(response, 400, UNKNOWN_QUERY)
      return
    }
    const [row] = (answer as { _data: Record<string, unknown>[] })._data
    json(response, 200, JSON.stringify({ _data: [{ ...row, ...this.alongside }] }))
  }
}

/** A body that is not the API's count, answered with status: an outage page, or a refusal's. */
export function page(response: ServerResponse, status: number, body: string): void {
  response.writeHead(status, { 'content-type': 'text/html; charset=utf-8' })
  response.end(body)
}

function json(response: ServerResponse, status: number, body: string): void {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(body)
}
