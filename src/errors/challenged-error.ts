import { ToolError } from '#errors/tool-error'

/** The API answered with a bot check: a refusal, never solved, worked around or retried. */
export class ChallengedError extends ToolError {
  override name = 'ChallengedError'
  constructor(status: number) {
    super(
      `the open-data API answered HTTP ${status} with a bot check; it refuses scripted clients from here, so ` +
        'nothing was counted and the request is not retried',
    )
  }
}
