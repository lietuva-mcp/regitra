import { ArgumentError } from '#errors/argument-error'
import type { Tool } from '#mcp/server'
import { type Args, MAX_NAME, nameFrom } from '#regitra/args'
import { contains, equals } from '#regitra/filter'
import { MODELS, type Spinta } from '#regitra/spinta'
import { vehicleCountMarkdown } from '#regitra/vehicles-markdown'

/** How a make or model is compared with the names Regitra writes. */
const MATCHES = ['contains', 'exact'] as const

type Match = (typeof MATCHES)[number]

type VehicleCount = { make: string | null; model: string | null; match: Match }

/** The tool counting vehicles with api; clock tells the day each answer says it was read on. */
export function vehicleCountTool(api: Spinta, clock: () => Date): Tool {
  return {
    name: 'regitra_vehicle_count',
    description:
      "How many vehicles Lithuania's Road Vehicle Register (Regitra) holds with a registration plate, of a make, " +
      "a model, or both, counted by the open-data API itself: one row per plate in Regitra's dataset of plates by " +
      'make and model (motor vehicles and their trailers, updated daily). Leave both out for every vehicle. ' +
      'Regitra writes names in upper case and not always alike (a Toyota RAV4 is "RAV4", "TOYOTA RAV4" or ' +
      '"RAV4 HYBRID"; Škoda is "SKODA"), so by default a make or model is counted wherever it appears in the ' +
      'name; match "exact" counts only names written just so. A name Regitra never writes is a count of 0. ' +
      'Answers the count only: the dataset has no year, fuel, colour, owner or place, and the API cannot list ' +
      'the models of a make or group by model, so ask for each model by name. Never names a vehicle or its plate. ' +
      'The answer is Markdown: a heading naming what was counted, the count and the make, model and match as ' +
      '**Label:** value lines (— for one left out), and the source on the last line.',
    inputSchema: {
      type: 'object',
      properties: {
        make: {
          type: 'string',
          minLength: 1,
          maxLength: MAX_NAME,
          description: 'The make, such as "Toyota" or "Skoda"; compared in upper case.',
        },
        model: {
          type: 'string',
          minLength: 1,
          maxLength: MAX_NAME,
          description: 'The model, such as "RAV4" or "Octavia"; compared in upper case.',
        },
        match: {
          type: 'string',
          enum: [...MATCHES],
          description:
            '"contains" (the default): the make or model anywhere in Regitra\'s name for it. "exact": the whole ' +
            'name, just so.',
        },
      },
      required: [],
    },
    annotations: {
      title: 'Count registered vehicles by make and model',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    async handle(args, signal) {
      const asked = vehicleCountFrom(args)
      const compare = asked.match === 'exact' ? equals : contains
      const conditions = [
        ...(asked.make === null ? [] : [compare('marke', asked.make)]),
        ...(asked.model === null ? [] : [compare('modelis', asked.model)]),
      ]
      const count = await api.count(MODELS.vehicles, conditions, signal)
      return [{ type: 'text', text: vehicleCountMarkdown({ count, ...asked }, clock()) }]
    },
  }
}

function vehicleCountFrom(args: Args): VehicleCount {
  const asked = args.match ?? 'contains'
  const match = MATCHES.find((m) => m === asked)
  if (match === undefined) throw new ArgumentError('match must be "contains" or "exact"')
  return { make: nameFrom(args, 'make'), model: nameFrom(args, 'model'), match }
}
