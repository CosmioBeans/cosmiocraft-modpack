// The paper the key sheet is laid out for: Letter where it is the usual size, A4 everywhere else.

export type PaperSize = 'Letter' | 'A4';

/** The countries whose printers hold Letter paper. */
const LETTER = new Set([
  'US',
  'CA',
  'MX',
  'PH',
  'CL',
  'CO',
  'CR',
  'DO',
  'SV',
  'GT',
  'NI',
  'PA',
  'PR',
  'VE',
]);

/** The usual paper of a country, by its two-letter code as the system gives it; A4 when the system gives none. */
export function paperSize(country: string): PaperSize {
  return LETTER.has(country.toUpperCase()) ? 'Letter' : 'A4';
}
