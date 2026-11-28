import { ToolError } from '#errors/tool-error'

/** The API has no such dataset or model: Regitra's open data moved, or this server asks a wrong address. */
export class NotFoundError extends ToolError {
  override name = 'NotFoundError'
  constructor() {
    super("the open-data API has no such dataset (HTTP 404); Regitra's open data may have moved")
  }
}
