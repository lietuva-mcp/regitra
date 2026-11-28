import { ToolError } from '#errors/tool-error'

/** An answer that is not the API's count: an outage page, or an API that changed its shape. */
export class UnreadableError extends ToolError {
  override name = 'UnreadableError'
  constructor() {
    super(
      'the open-data API answered something that is not a count; it may be down or have changed',
    )
  }
}
