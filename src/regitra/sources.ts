import type { Source } from '#mcp/markdown'

/** The attribution CC BY 4.0 asks of an answer from Regitra's registration-plate dataset. */
export const VEHICLES_SOURCE: Source = {
  from:
    'AB „Regitra“, Transporto priemonių valstybiniai numeriai pagal markę ir modelį (open data published by ' +
    'Valstybės duomenų agentūra, data.gov.lt/datasets/2749)',
  licence: 'CC BY 4.0',
}

/** The attribution CC BY 4.0 asks of an answer from Regitra's transaction-document dataset. */
export const TRANSACTIONS_SOURCE: Source = {
  from:
    'AB „Regitra“, Transporto priemonių sandorių duomenys (open data published by Valstybės duomenų agentūra, ' +
    'data.gov.lt/datasets/2812)',
  licence: 'CC BY 4.0',
}
