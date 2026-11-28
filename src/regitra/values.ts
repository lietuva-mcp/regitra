/**
 * The values Regitra's transaction documents take, as it writes them, read from the API on 2026-11-28 by asking for
 * each next value in order: a closed set, so a filter on one it does not take is refused rather than counted as none.
 */

/** dok_rusis: what kind of document recorded the transaction. */
export const DOCUMENT_TYPES = [
  'Deklaracija dėl bendrosios jungtinės nuosavybės (įgyta santuokoje)',
  'Dovanojimo sutartis',
  'ENTP priėmimo – perdavimo aktas',
  'Juridinio asmens reorganizavimo dokumentas',
  'Laimėjimą patvirtinantis dokumentas',
  'Lizingo sutarties pabaigos aktas (pažyma)',
  'Mainų sutartis',
  'Nuosavybės teisės liudijimas',
  'Pagaminimo deklaracija',
  'Paramos sutartis',
  'Paveldėjimo teisės liudijimas',
  'Pirkimo-pardavimo sutartis',
  'Prašymas dėl transporto priemonės registravimo, patvirtintas URM',
  'Sandorio anuliavimo dokumentas',
  'Sąskaita (mokėjimą patvirtinantis dokumentas)',
  'Teismo ar kitos teisėsaugos institucijos sprendimas (nutarimas)',
  // Regitra writes this one with two no-break spaces: after "priemonės" and after "įvežimo".
  'Transporto priemonės\u00a0registravimo dokumentas (savo turto įvežimo\u00a0į LR atveju)',
  'Valstybės ar savivaldybės juridinio asmens turto perdavimo kitam valstybės ar savivaldybės juridiniam asmeniui dokumentas',
  'Viešame prekių aukcione parduoto turto perdavimo aktas',
] as const

/** mokejimo_budas: how the transaction was paid. */
export const PAYMENT_METHODS = [
  'Bankiniu pavedimu',
  'Grynaisiais pinigais',
  'Grynaisiais pinigais ir bankiniu pavedimu',
  'Nenurodyta',
] as const

/** valiuta: the currency of the document's amount, in Lithuanian. */
export const CURRENCIES = [
  'Albanijos lekas',
  'Alžyro dinaras',
  'Baltarusijos rublis',
  'Brazilijos realas',
  'Bulgarijos levas',
  'Čekijos krona',
  'Danijos krona',
  'DB svarai',
  'Egipto svaras',
  'Etiopijos biras',
  'Euras',
  'Indijos rupija',
  'Islandijos krona',
  'JAE dirhamas',
  'Japonijos jena',
  'JAV doleris',
  'Jemeno rialas',
  'Jordanijos dinaras',
  'Kanados doleris',
  'Kataro rialas',
  'Kazachstano tengė',
  'Kinijos ženminbi juanis',
  'Konvertuojamoji markė',
  'Kroatijos kuna',
  'Kuveito dinaras',
  'Latvijos latas',
  'Lenkijos zlotas',
  'Lietuvos litas',
  'Maroko dirhamas',
  'Meksikos pesas',
  'Moldovos lėja',
  'Mozambiko metikalis',
  'Nežinomas, nenurodyta',
  'Norvegijos krona',
  'N. Zelandijos doleris',
  'PAR randas',
  'Pietų Korėjos vonas',
  'Rumunijos lėja',
  'Rusijos rublis',
  'Saudo Arabijos rijalas',
  'Serbijos dinaras',
  'Švedijos krona',
  'Šveicarijos frankas',
  'Tadžikistano somonis',
  'Tailando batas',
  'Turkijos lira',
  'Ukrainos grivina',
  'Urugvajaus pesas',
  'Uzbekistano sumas',
  'Venesuelos bolivaras',
  'Vengrijos forintas',
  'Vietnamo dongas',
] as const

export type DocumentType = (typeof DOCUMENT_TYPES)[number]
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export type Currency = (typeof CURRENCIES)[number]
