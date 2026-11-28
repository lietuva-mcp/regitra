import { answer, heading, labelled, sourceLine } from '#mcp/markdown'
import { VEHICLES_SOURCE } from '#regitra/sources'

/** A count of vehicles, and the make, model and match it was counted by. */
export type VehicleCounted = {
  count: number
  make: string | null
  model: string | null
  match: string
}

/** The count as Markdown: what was counted in the heading, the count and its filters, the source last. */
export function vehicleCountMarkdown(counted: VehicleCounted, read: Date): string {
  const names = [counted.make, counted.model].filter((name) => name !== null)
  return answer([
    heading(
      `Registered vehicles: ${names.length === 0 ? 'every make and model' : names.join(' ')}`,
    ),
    [
      labelled('Count', counted.count),
      labelled('Make', counted.make),
      labelled('Model', counted.model),
      labelled('Match', counted.match),
    ].join('\n'),
    sourceLine(VEHICLES_SOURCE, read),
  ])
}
