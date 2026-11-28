import { ConfigError } from '#errors/config-error'
import { PACE_MS } from '#site/pacer'
import { VERSION } from '#version'

/** Where data.gov.lt's open-data API (Spinta) answers, Regitra's datasets among its others. */
export const ORIGIN = 'https://get.data.gov.lt'

const HOME = 'https://github.com/lietuva-mcp/regitra'

/** A name such as example.com: nothing that could close the comment and forge the rest of the header. */
const OPERATOR = /^[A-Za-z0-9][A-Za-z0-9.-]{0,99}$/

export type Config = {
  /** Where the API answers: ORIGIN, or a test's in its place. */
  origin: URL
  /** The least time between two requests to the API, in milliseconds. */
  pace: number
  /** Who is asking, sent with every request rather than passing for a browser. */
  userAgent: string
  /** The time now, whose day every answer says it was read on: the system's, or a test's fixed one. */
  clock: () => Date
}

/**
 * The config this process's environment describes. LIETUVA_MCP_OPERATOR is for whoever hosts the server for others:
 * their name goes into the user agent, so an API seeing many people's requests from one address knows whose they are.
 */
export function configFrom(env: Record<string, string | undefined>): Config {
  return {
    origin: new URL(ORIGIN),
    pace: PACE_MS,
    userAgent: userAgent(env.LIETUVA_MCP_OPERATOR),
    clock: () => new Date(),
  }
}

function userAgent(operator: string | undefined): string {
  if (operator === undefined) return `lietuva-mcp-regitra/${VERSION} (+${HOME})`
  if (!OPERATOR.test(operator)) {
    throw new ConfigError(
      'LIETUVA_MCP_OPERATOR must be a name such as example.com: letters, digits, dots and hyphens, at most 100.',
    )
  }
  return `lietuva-mcp-regitra/${VERSION} (+${HOME}; operated by ${operator})`
}
