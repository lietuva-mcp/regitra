import { ToolError } from '#errors/tool-error'

/** No answer at all: the API down, out of reach, or slower than this server waits. */
export class UnreachableError extends ToolError {
  override name = 'UnreachableError'
  constructor(cause: string) {
    super(`the open-data API could not be reached (${cause})`)
  }
}
