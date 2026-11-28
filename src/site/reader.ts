import { ChallengedError } from '#errors/challenged-error'
import { NotFoundError } from '#errors/not-found-error'
import { RedirectedError } from '#errors/redirected-error'
import { RefusedError } from '#errors/refused-error'
import { TooLargeError } from '#errors/too-large-error'
import { TooManyRedirectsError } from '#errors/too-many-redirects-error'
import type { ToolError } from '#errors/tool-error'
import { UnreachableError } from '#errors/unreachable-error'
import { messageOf } from '#mcp/server'
import { Pacer } from '#site/pacer'

/** Well past any answer a tool needs (a count is some 30 bytes), so an answer cannot fill this process's memory. */
export const ANSWER_LIMIT = 12 * 1024 * 1024
const MAX_REDIRECTS = 3
const TIMEOUT_MS = 20_000

export type Page = { at: URL; text: string }

/**
 * Reads the API's answers as an anonymous client, paced: no cookie is kept, so no call carries another's, a redirect
 * is followed only within the origin asked, in its own turn, and nothing is retried here.
 */
export class Reader {
  private readonly pacer: Pacer
  private readonly userAgent: string

  constructor(userAgent: string, pace: number) {
    this.userAgent = userAgent
    this.pacer = new Pacer(pace)
  }

  /** The answer at target and the address it was finally read from. */
  async get(target: URL, signal: AbortSignal): Promise<Page> {
    let at = target
    for (let redirects = 0; ; redirects++) {
      await this.pacer.wait(signal)
      const response = await this.fetch(at, signal)
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel()
        const next = redirected(response.headers.get('location'), at)
        if (next === null || next.origin !== target.origin) throw new RedirectedError()
        if (redirects === MAX_REDIRECTS) throw new TooManyRedirectsError(MAX_REDIRECTS)
        at = next
        continue
      }
      if (response.status !== 200) {
        await response.body?.cancel()
        throw refusal(response)
      }
      return { at, text: await limited(response, signal) }
    }
  }

  private async fetch(at: URL, signal: AbortSignal): Promise<Response> {
    try {
      return await fetch(at, {
        headers: { 'user-agent': this.userAgent, accept: 'application/json' },
        redirect: 'manual',
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      })
    } catch (error) {
      throw unreachable(error, signal)
    }
  }
}

function redirected(location: string | null, from: URL): URL | null {
  if (location === null) return null
  try {
    return new URL(location, from)
  } catch {
    return null
  }
}

/** Why the API did not answer: a bot check, a dataset it does not have, or a plain refusal. */
function refusal(response: Response): ToolError {
  if (response.headers.get('cf-mitigated') === 'challenge')
    return new ChallengedError(response.status)
  if (response.status === 404) return new NotFoundError()
  return new RefusedError(response.status, 1)
}

/** The caller giving up is theirs to see as it is; anything else failing the request is the API out of reach. */
function unreachable(error: unknown, signal: AbortSignal): unknown {
  if (signal.aborted) return error
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
  return new UnreachableError(messageOf(cause))
}

async function limited(response: Response, signal: AbortSignal): Promise<string> {
  const chunks: Uint8Array[] = []
  let size = 0
  if (response.body === null) return ''
  try {
    for await (const chunk of response.body) {
      size += chunk.byteLength
      // Leaving the loop cancels the stream; a cancel() of our own here throws, the stream being locked to the loop.
      if (size > ANSWER_LIMIT) throw new TooLargeError(ANSWER_LIMIT)
      chunks.push(chunk)
    }
  } catch (error) {
    throw error instanceof TooLargeError ? error : unreachable(error, signal)
  }
  return Buffer.concat(chunks).toString('utf8')
}
