import { ToolError } from '#errors/tool-error'

/**
 * A breakdown's parts adding up to more than the total counted just before them: the data changed between the
 * requests (Regitra updates it daily), so neither the total nor the parts can be told as one moment's.
 */
export class ShiftedError extends ToolError {
  override name = 'ShiftedError'
  constructor() {
    super(
      "Regitra's data changed while it was being counted (its parts add up to more than its total); ask again",
    )
  }
}
