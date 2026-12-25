/**
 * NASA eclipse catalogue, 2021–2040
 * =================================
 *
 * Every row is copied from the NASA GSFC eclipse prediction tables by
 * Fred Espenak (NASA's GSFC):
 *   Solar: https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2021.html
 *          https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2031.html
 *   Lunar: https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2021.html
 *          https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2031.html
 *
 * `td` is the instant of greatest eclipse in Terrestrial Dynamical Time,
 * as NASA prints it. `magnitude` is the eclipse magnitude for solar
 * eclipses and the umbral magnitude for lunar eclipses (negative for a
 * penumbral eclipse). Durations are NASA's: central duration for a solar
 * eclipse; partial and total phases for a lunar eclipse. `region` is
 * NASA's visibility text (small spelling fixes only).
 *
 * Changes from the printed tables: the 2038 Dec 11 time "17:44:60" is
 * written as 17:45:00.
 */

export type SolarEclipseType = 'total' | 'annular' | 'hybrid' | 'partial';
export type LunarEclipseType = 'total' | 'partial' | 'penumbral';

export interface NasaSolarEclipse {
  kind: 'solar';
  td: string;
  type: SolarEclipseType;
  saros: number;
  magnitude: number;
  centralDurationSeconds: number | null;
  region: string;
}

export interface NasaLunarEclipse {
  kind: 'lunar';
  td: string;
  type: LunarEclipseType;
  saros: number;
  magnitude: number;
  partialDurationSeconds: number | null;
  totalDurationSeconds: number | null;
  region: string;
}

export type NasaEclipse = NasaSolarEclipse | NasaLunarEclipse;

export const NASA_ECLIPSE_SOURCE = {
  name: 'NASA GSFC eclipse predictions (Fred Espenak)',
  solarUrl: 'https://eclipse.gsfc.nasa.gov/solar.html',
  lunarUrl: 'https://eclipse.gsfc.nasa.gov/lunar.html',
} as const;

/** The Gregorian years the catalogue covers completely. */
export const NASA_ECLIPSE_YEARS = { first: 2021, last: 2040 } as const;

/** Sorted by instant. */
export const NASA_ECLIPSES: readonly NasaEclipse[] = [
  { kind: 'lunar', td: '2021-05-26T11:19:53', type: 'total', saros: 121, magnitude: 1.009, partialDurationSeconds: 11220, totalDurationSeconds: 900, region: "e Asia, Australia, Pacific, Americas" },
  { kind: 'solar', td: '2021-06-10T10:43:06', type: 'annular', saros: 147, magnitude: 0.943, centralDurationSeconds: 231, region: "n N. America, Europe, Asia [Annular: n Canada, Greenland, Russia]" },
  { kind: 'lunar', td: '2021-11-19T09:04:06', type: 'partial', saros: 126, magnitude: 0.974, partialDurationSeconds: 12480, totalDurationSeconds: null, region: "Americas, n Europe, e Asia, Australia, Pacific" },
  { kind: 'solar', td: '2021-12-04T07:34:38', type: 'total', saros: 152, magnitude: 1.037, centralDurationSeconds: 114, region: "Antarctica, S. Africa, s Atlantic [Total: Antarctica]" },
  { kind: 'solar', td: '2022-04-30T20:42:36', type: 'partial', saros: 119, magnitude: 0.640, centralDurationSeconds: null, region: "se Pacific, s S. America" },
  { kind: 'lunar', td: '2022-05-16T04:12:42', type: 'total', saros: 131, magnitude: 1.414, partialDurationSeconds: 12420, totalDurationSeconds: 5100, region: "Americas, Europe, Africa" },
  { kind: 'solar', td: '2022-10-25T11:01:19', type: 'partial', saros: 124, magnitude: 0.862, centralDurationSeconds: null, region: "Europe, ne Africa, Mid East, w Asia" },
  { kind: 'lunar', td: '2022-11-08T11:00:22', type: 'total', saros: 136, magnitude: 1.359, partialDurationSeconds: 13200, totalDurationSeconds: 5100, region: "Asia, Australia, Pacific, Americas" },
  { kind: 'solar', td: '2023-04-20T04:17:55', type: 'hybrid', saros: 129, magnitude: 1.013, centralDurationSeconds: 76, region: "se Asia, E. Indies, Australia, Philippines. N.Z. [Hybrid: Indonesia, Australia, Papua New Guinea]" },
  { kind: 'lunar', td: '2023-05-05T17:24:05', type: 'penumbral', saros: 141, magnitude: -0.046, partialDurationSeconds: null, totalDurationSeconds: null, region: "Africa, Asia, Australia" },
  { kind: 'solar', td: '2023-10-14T18:00:40', type: 'annular', saros: 134, magnitude: 0.952, centralDurationSeconds: 317, region: "N. America, C. America, S. America [Annular: w US, C. America, Colombia, Brazil]" },
  { kind: 'lunar', td: '2023-10-28T20:15:18', type: 'partial', saros: 146, magnitude: 0.122, partialDurationSeconds: 4620, totalDurationSeconds: null, region: "e Americas, Europe, Africa, Asia, Australia" },
  { kind: 'lunar', td: '2024-03-25T07:13:59', type: 'penumbral', saros: 113, magnitude: -0.132, partialDurationSeconds: null, totalDurationSeconds: null, region: "Americas" },
  { kind: 'solar', td: '2024-04-08T18:18:29', type: 'total', saros: 139, magnitude: 1.057, centralDurationSeconds: 268, region: "N. America, C. America [Total: Mexico, c US, e Canada]" },
  { kind: 'lunar', td: '2024-09-18T02:45:25', type: 'partial', saros: 118, magnitude: 0.085, partialDurationSeconds: 3780, totalDurationSeconds: null, region: "Americas, Europe, Africa" },
  { kind: 'solar', td: '2024-10-02T18:46:13', type: 'annular', saros: 144, magnitude: 0.933, centralDurationSeconds: 445, region: "Pacific, s S. America [Annular: s Chile, s Argentina]" },
  { kind: 'lunar', td: '2025-03-14T06:59:56', type: 'total', saros: 123, magnitude: 1.178, partialDurationSeconds: 13080, totalDurationSeconds: 3900, region: "Pacific, Americas, w Europe, w Africa" },
  { kind: 'solar', td: '2025-03-29T10:48:36', type: 'partial', saros: 149, magnitude: 0.938, centralDurationSeconds: null, region: "nw Africa, Europe, n Russia" },
  { kind: 'lunar', td: '2025-09-07T18:12:58', type: 'total', saros: 128, magnitude: 1.362, partialDurationSeconds: 12540, totalDurationSeconds: 4920, region: "Europe, Africa, Asia, Australia" },
  { kind: 'solar', td: '2025-09-21T19:43:04', type: 'partial', saros: 154, magnitude: 0.855, centralDurationSeconds: null, region: "s Pacific, N.Z., Antarctica" },
  { kind: 'solar', td: '2026-02-17T12:13:05', type: 'annular', saros: 121, magnitude: 0.963, centralDurationSeconds: 140, region: "s Argentina & Chile, s Africa, Antarctica [Annular: Antarctica]" },
  { kind: 'lunar', td: '2026-03-03T11:34:52', type: 'total', saros: 133, magnitude: 1.151, partialDurationSeconds: 12420, totalDurationSeconds: 3480, region: "e Asia, Australia, Pacific, Americas" },
  { kind: 'solar', td: '2026-08-12T17:47:05', type: 'total', saros: 126, magnitude: 1.039, centralDurationSeconds: 138, region: "n N. America, w Africa, Europe [Total: Arctic, Greenland, Iceland, Spain]" },
  { kind: 'lunar', td: '2026-08-28T04:14:04', type: 'partial', saros: 138, magnitude: 0.930, partialDurationSeconds: 11880, totalDurationSeconds: null, region: "e Pacific, Americas, Europe, Africa" },
  { kind: 'solar', td: '2027-02-06T16:00:47', type: 'annular', saros: 131, magnitude: 0.928, centralDurationSeconds: 471, region: "S. America, Antarctica, w & s Africa [Annular: Chile, Argentina, Atlantic]" },
  { kind: 'lunar', td: '2027-02-20T23:14:06', type: 'penumbral', saros: 143, magnitude: -0.057, partialDurationSeconds: null, totalDurationSeconds: null, region: "Americas, Europe, Africa, Asia" },
  { kind: 'lunar', td: '2027-07-18T16:04:09', type: 'penumbral', saros: 110, magnitude: -1.068, partialDurationSeconds: null, totalDurationSeconds: null, region: "e Africa, Asia, Australia, Pacific" },
  { kind: 'solar', td: '2027-08-02T10:07:49', type: 'total', saros: 136, magnitude: 1.079, centralDurationSeconds: 383, region: "Africa, Europe, Mid East, w & s Asia [Total: Morocco, Spain, Algeria, Libya, Egypt, Saudi Arabia, Yemen, Somalia]" },
  { kind: 'lunar', td: '2027-08-17T07:14:59', type: 'penumbral', saros: 148, magnitude: -0.525, partialDurationSeconds: null, totalDurationSeconds: null, region: "Pacific, Americas" },
  { kind: 'lunar', td: '2028-01-12T04:14:13', type: 'partial', saros: 115, magnitude: 0.066, partialDurationSeconds: 3360, totalDurationSeconds: null, region: "Americas, Europe, Africa" },
  { kind: 'solar', td: '2028-01-26T15:08:58', type: 'annular', saros: 141, magnitude: 0.921, centralDurationSeconds: 627, region: "e N. America, C. & S. America, w Europe, nw Africa [Annular: Ecuador, Peru, Brazil, Suriname, Spain, Portugal]" },
  { kind: 'lunar', td: '2028-07-06T18:20:57', type: 'partial', saros: 120, magnitude: 0.389, partialDurationSeconds: 8460, totalDurationSeconds: null, region: "Europe, Africa, Asia, Australia" },
  { kind: 'solar', td: '2028-07-22T02:56:39', type: 'total', saros: 146, magnitude: 1.056, centralDurationSeconds: 310, region: "SE Asia, E. Indies, Australia, N.Z. [Total: Australia, N. Z.]" },
  { kind: 'lunar', td: '2028-12-31T16:53:15', type: 'total', saros: 125, magnitude: 1.246, partialDurationSeconds: 12540, totalDurationSeconds: 4260, region: "Europe, Africa, Asia, Australia, Pacific" },
  { kind: 'solar', td: '2029-01-14T17:13:47', type: 'partial', saros: 151, magnitude: 0.871, centralDurationSeconds: null, region: "N. America, C. America" },
  { kind: 'solar', td: '2029-06-12T04:06:13', type: 'partial', saros: 118, magnitude: 0.458, centralDurationSeconds: null, region: "Arctic, Scandinavia, Alaska, n Asia, n Canada" },
  { kind: 'lunar', td: '2029-06-26T03:23:22', type: 'total', saros: 130, magnitude: 1.844, partialDurationSeconds: 13200, totalDurationSeconds: 6120, region: "Americas, Europe, Africa, Mid East" },
  { kind: 'solar', td: '2029-07-11T15:37:18', type: 'partial', saros: 156, magnitude: 0.230, centralDurationSeconds: null, region: "s Chile, s Argentina" },
  { kind: 'solar', td: '2029-12-05T15:03:57', type: 'partial', saros: 123, magnitude: 0.891, centralDurationSeconds: null, region: "s Argentina, s Chile, Antarctica" },
  { kind: 'lunar', td: '2029-12-20T22:43:12', type: 'total', saros: 135, magnitude: 1.117, partialDurationSeconds: 12780, totalDurationSeconds: 3240, region: "Americas, Europe, Africa, Asia" },
  { kind: 'solar', td: '2030-06-01T06:29:13', type: 'annular', saros: 128, magnitude: 0.944, centralDurationSeconds: 321, region: "Europe, n Africa, Mid East, Asia, Arctic, Alaska [Annular: Algeria, Tunisia, Greece, Turkey, Russia, n. China, Japan]" },
  { kind: 'lunar', td: '2030-06-15T18:34:34', type: 'partial', saros: 140, magnitude: 0.502, partialDurationSeconds: 8640, totalDurationSeconds: null, region: "Europe, Africa, Asia, Australia" },
  { kind: 'solar', td: '2030-11-25T06:51:37', type: 'total', saros: 133, magnitude: 1.047, centralDurationSeconds: 224, region: "s Africa, s Indian Oc., E. Indies, Australia, Antarctica [Total: Botswana, S. Africa, Australia]" },
  { kind: 'lunar', td: '2030-12-09T22:28:51', type: 'penumbral', saros: 145, magnitude: -0.163, partialDurationSeconds: null, totalDurationSeconds: null, region: "Americas, Europe, Africa, Asia" },
  { kind: 'lunar', td: '2031-05-07T03:52:02', type: 'penumbral', saros: 112, magnitude: -0.090, partialDurationSeconds: null, totalDurationSeconds: null, region: "Americas, Europe, Africa" },
  { kind: 'solar', td: '2031-05-21T07:16:04', type: 'annular', saros: 138, magnitude: 0.959, centralDurationSeconds: 326, region: "Africa, s Asia, E. Indies, Australia [Annular: Angola, Congo, Zambia, Tanzania, s. India, Malaysia, Indonesia]" },
  { kind: 'lunar', td: '2031-06-05T11:45:17', type: 'penumbral', saros: 150, magnitude: -0.820, partialDurationSeconds: null, totalDurationSeconds: null, region: "East Indies, Australia, Pacific" },
  { kind: 'lunar', td: '2031-10-30T07:46:45', type: 'penumbral', saros: 117, magnitude: -0.320, partialDurationSeconds: null, totalDurationSeconds: null, region: "Americas" },
  { kind: 'solar', td: '2031-11-14T21:07:30', type: 'hybrid', saros: 143, magnitude: 1.011, centralDurationSeconds: 68, region: "Pacific, s US, C. America, nw S. America [Hybrid: Pacific, Panama]" },
  { kind: 'lunar', td: '2032-04-25T15:14:51', type: 'total', saros: 122, magnitude: 1.191, partialDurationSeconds: 12660, totalDurationSeconds: 3960, region: "e Africa, Asia, Australia, Pacific" },
  { kind: 'solar', td: '2032-05-09T13:26:42', type: 'annular', saros: 148, magnitude: 0.996, centralDurationSeconds: 22, region: "s S. America, s Africa [Annular: s Atlantic]" },
  { kind: 'lunar', td: '2032-10-18T19:03:40', type: 'total', saros: 127, magnitude: 1.103, partialDurationSeconds: 11760, totalDurationSeconds: 2820, region: "Africa, Europe, Asia, Australia" },
  { kind: 'solar', td: '2032-11-03T05:34:12', type: 'partial', saros: 153, magnitude: 0.855, centralDurationSeconds: null, region: "Asia" },
  { kind: 'solar', td: '2033-03-30T18:02:35', type: 'total', saros: 120, magnitude: 1.046, centralDurationSeconds: 157, region: "N. America [Total: e Russia, Alaska]" },
  { kind: 'lunar', td: '2033-04-14T19:13:51', type: 'total', saros: 132, magnitude: 1.094, partialDurationSeconds: 12900, totalDurationSeconds: 2940, region: "Europe, Africa, Asia, Australia" },
  { kind: 'solar', td: '2033-09-23T13:54:31', type: 'partial', saros: 125, magnitude: 0.689, centralDurationSeconds: null, region: "s S. America, Antarctica" },
  { kind: 'lunar', td: '2033-10-08T10:56:23', type: 'total', saros: 137, magnitude: 1.350, partialDurationSeconds: 12120, totalDurationSeconds: 4740, region: "Asia, Australia, Pacific, Americas" },
  { kind: 'solar', td: '2034-03-20T10:18:45', type: 'total', saros: 130, magnitude: 1.046, centralDurationSeconds: 249, region: "Africa, Europe, w Asia [Total: Nigeria, Cameroon, Chad, Sudan, Egypt, Saudi Arabia, Iran, Afghanistan, Pakistan, India, China]" },
  { kind: 'lunar', td: '2034-04-03T19:06:59', type: 'penumbral', saros: 142, magnitude: -0.227, partialDurationSeconds: null, totalDurationSeconds: null, region: "Europe, Africa, Asia, Australia" },
  { kind: 'solar', td: '2034-09-12T16:19:27', type: 'annular', saros: 135, magnitude: 0.974, centralDurationSeconds: 178, region: "C. America, S. America [Annular: Chile, Bolivia, Argentina, Paraguay, Brazil]" },
  { kind: 'lunar', td: '2034-09-28T02:47:37', type: 'partial', saros: 147, magnitude: 0.014, partialDurationSeconds: 1620, totalDurationSeconds: null, region: "Americas, Europe, Africa" },
  { kind: 'lunar', td: '2035-02-22T09:06:12', type: 'penumbral', saros: 114, magnitude: -0.053, partialDurationSeconds: null, totalDurationSeconds: null, region: "e Asia, Pacific, Americas" },
  { kind: 'solar', td: '2035-03-09T23:05:53', type: 'annular', saros: 140, magnitude: 0.992, centralDurationSeconds: 48, region: "Australia, New Zealand, s Pacific, Mexico, Antarctica [Annular: New Zealand, Pacific]" },
  { kind: 'lunar', td: '2035-08-19T01:12:15', type: 'partial', saros: 119, magnitude: 0.104, partialDurationSeconds: 4620, totalDurationSeconds: null, region: "Americas, Europe, Africa, Mid East" },
  { kind: 'solar', td: '2035-09-02T01:56:46', type: 'total', saros: 145, magnitude: 1.032, centralDurationSeconds: 174, region: "e Asia, Pacific [Total: China, Korea, Japan, Pacific]" },
  { kind: 'lunar', td: '2036-02-11T22:13:06', type: 'total', saros: 124, magnitude: 1.299, partialDurationSeconds: 12120, totalDurationSeconds: 4440, region: "Americas, Europe, Africa, Asia, w Australia" },
  { kind: 'solar', td: '2036-02-27T04:46:49', type: 'partial', saros: 150, magnitude: 0.629, centralDurationSeconds: null, region: "Antarctica, s Australia, New Zealand" },
  { kind: 'solar', td: '2036-07-23T10:32:06', type: 'partial', saros: 117, magnitude: 0.199, centralDurationSeconds: null, region: "s Atlantic" },
  { kind: 'lunar', td: '2036-08-07T02:52:32', type: 'total', saros: 129, magnitude: 1.454, partialDurationSeconds: 13860, totalDurationSeconds: 5700, region: "Americas, Europe, Africa, w Asia" },
  { kind: 'solar', td: '2036-08-21T17:25:45', type: 'partial', saros: 155, magnitude: 0.862, centralDurationSeconds: null, region: "Alaska, Canada, Arctic, w Europe, nw Africa" },
  { kind: 'solar', td: '2037-01-16T09:48:55', type: 'partial', saros: 122, magnitude: 0.705, centralDurationSeconds: null, region: "n Africa, Europe, Mid East, w Asia" },
  { kind: 'lunar', td: '2037-01-31T14:01:38', type: 'total', saros: 134, magnitude: 1.207, partialDurationSeconds: 11820, totalDurationSeconds: 3840, region: "e Europe, e Africa, Asia, Australia, Pacific, N. America" },
  { kind: 'solar', td: '2037-07-13T02:40:35', type: 'total', saros: 127, magnitude: 1.041, centralDurationSeconds: 238, region: "E. Indies, Australia, Pacific [Total: Australia, New Zealand]" },
  { kind: 'lunar', td: '2037-07-27T04:09:53', type: 'partial', saros: 139, magnitude: 0.809, partialDurationSeconds: 11520, totalDurationSeconds: null, region: "Americas, Europe, Africa" },
  { kind: 'solar', td: '2038-01-05T13:47:10', type: 'annular', saros: 132, magnitude: 0.973, centralDurationSeconds: 198, region: "e N. America, n S. America, Atlantic, Africa, Europe [Annular: Cuba, Dom. Rep., Cote d'Ivoire, Ghana, Niger, Chad, Egypt]" },
  { kind: 'lunar', td: '2038-01-21T03:49:52', type: 'penumbral', saros: 144, magnitude: -0.114, partialDurationSeconds: null, totalDurationSeconds: null, region: "Americas, Europe, Africa" },
  { kind: 'lunar', td: '2038-06-17T02:45:02', type: 'penumbral', saros: 111, magnitude: -0.527, partialDurationSeconds: null, totalDurationSeconds: null, region: "e N. America, C. & S. America, Africa, w Europe" },
  { kind: 'solar', td: '2038-07-02T13:32:54', type: 'annular', saros: 137, magnitude: 0.991, centralDurationSeconds: 60, region: "N. & C. America, S. America, Africa, Europe, Mid East [Annular: Colombia, Venezuela, Mauritania, Morocco, Mali, Niger, Chad, Sudan, Ethiopia, Kenya]" },
  { kind: 'lunar', td: '2038-07-16T11:35:56', type: 'penumbral', saros: 149, magnitude: -0.495, partialDurationSeconds: null, totalDurationSeconds: null, region: "Australia, e Asia, Pacific, w Americas" },
  { kind: 'lunar', td: '2038-12-11T17:45:00', type: 'penumbral', saros: 116, magnitude: -0.289, partialDurationSeconds: null, totalDurationSeconds: null, region: "Europe, Africa, Asia, Australia" },
  { kind: 'solar', td: '2038-12-26T01:00:10', type: 'total', saros: 142, magnitude: 1.027, centralDurationSeconds: 138, region: "se Asia, E. Indies, Australia, New Zealand, s Pacific, Antarctica [Total: Australia, New Zealand, s Pacific]" },
  { kind: 'lunar', td: '2039-06-06T18:54:25', type: 'partial', saros: 121, magnitude: 0.885, partialDurationSeconds: 10740, totalDurationSeconds: null, region: "Europe, Africa, Asia, Australia" },
  { kind: 'solar', td: '2039-06-21T17:12:53', type: 'annular', saros: 147, magnitude: 0.945, centralDurationSeconds: 245, region: "N. America, w Europe [Annular: Alaska, n Canada, Norway, Sweden, Finland, Estonia, Russia]" },
  { kind: 'lunar', td: '2039-11-30T16:56:28', type: 'partial', saros: 126, magnitude: 0.943, partialDurationSeconds: 12360, totalDurationSeconds: null, region: "Europe, Africa, Asia, Australia, Pacific" },
  { kind: 'solar', td: '2039-12-15T16:23:46', type: 'total', saros: 152, magnitude: 1.036, centralDurationSeconds: 111, region: "s S. America, Antarctica [Total: Antarctica]" },
  { kind: 'solar', td: '2040-05-11T03:43:02', type: 'partial', saros: 119, magnitude: 0.531, centralDurationSeconds: null, region: "Australia, N.Z., Antarctica" },
  { kind: 'lunar', td: '2040-05-26T11:46:22', type: 'total', saros: 131, magnitude: 1.535, partialDurationSeconds: 12660, totalDurationSeconds: 5520, region: "e Asia, Australia, Pacific, w Americas" },
  { kind: 'solar', td: '2040-11-04T19:09:01', type: 'partial', saros: 124, magnitude: 0.807, centralDurationSeconds: null, region: "N. & C. America" },
  { kind: 'lunar', td: '2040-11-18T19:04:41', type: 'total', saros: 136, magnitude: 1.397, partialDurationSeconds: 13200, totalDurationSeconds: 5280, region: "e Americas, Europe, Africa, Asia, Australia" },
];
