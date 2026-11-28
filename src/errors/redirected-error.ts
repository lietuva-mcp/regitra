import { ToolError } from '#errors/tool-error'

/** A redirect off the API's origin: following it would answer, as Regitra's, a count nobody published. */
export class RedirectedError extends ToolError {
  override name = 'RedirectedError'
  constructor() {
    super('the open-data API redirected away from its own address, so nothing was counted')
  }
}
