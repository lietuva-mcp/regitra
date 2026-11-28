import type { Config } from '#config'
import { McpServer } from '#mcp/server'
import { Spinta } from '#regitra/spinta'
import { transactionCountTool } from '#regitra/transactions'
import { vehicleCountTool } from '#regitra/vehicles'
import { Reader } from '#site/reader'
import { VERSION } from '#version'

const INSTRUCTIONS =
  "Statistics from AB „Regitra“'s open data on get.data.gov.lt, counted by the API itself: " +
  'regitra_vehicle_count counts the vehicles registered in Lithuania by make and model, and ' +
  'regitra_transaction_count counts vehicle transaction documents (sale contracts, invoices and others) by kind, ' +
  'day of issue, country, currency, payment method and amount, optionally broken down by payment method. They ' +
  "answer counts only: the API cannot add amounts up, list a make's models or group, and nothing names a " +
  'vehicle, a document or a person. Names and values are in Lithuanian, as Regitra writes them. The data is ' +
  'CC BY 4.0: name AB „Regitra“ as its source, as every answer does.'

/** The server config describes: every tool asks one API, through one reader and one pace. */
export function serverFor(config: Config): McpServer {
  const api = new Spinta(config.origin, new Reader(config.userAgent, config.pace))
  return new McpServer({ name: 'regitra', version: VERSION, instructions: INSTRUCTIONS }, [
    vehicleCountTool(api, config.clock),
    transactionCountTool(api, config.clock),
  ])
}
