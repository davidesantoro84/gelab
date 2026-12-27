const number = (max, min = 0) =>
  new Intl.NumberFormat('it-IT', { maximumFractionDigits: max, minimumFractionDigits: min, useGrouping: 'always' });
const [whole, tenth, hundredth, fixed] = [number(0), number(1), number(2), number(1, 1)];

export function formatGrams(g) {
  const formatter = g >= 1000 ? whole : g >= 10 ? tenth : hundredth;
  return `${formatter.format(g)} g`;
}

export const formatWeight = (g) => (g >= 1000 ? `${hundredth.format(g / 1000)} kg` : formatGrams(g));

export const formatValue = (value, unit = '') =>
  (value === null ? '–' : `${fixed.format(value)}${unit ? ` ${unit}` : ''}`);

/** Numero da mostrare in un campo modificabile: virgola decimale, nessun separatore delle migliaia. */
export const toInput = (n) =>
  (Number.isFinite(n) ? String(Math.round(n * 1000) / 1000).replace('.', ',') : '');

/**
 * Legge un numero scritto all'italiana. Restituisce NaN se non valido o negativo.
 * Con `thousands` "1.250" vale 1250 (grammi); altrimenti 1,25 (chili, valori per 100 g).
 */
export function parseNumber(text, { thousands = false } = {}) {
  let s = text.trim().replace(/\s/g, '');
  if (s.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+)?,\d*$/.test(s)) return NaN;
    s = s.replaceAll('.', '').replace(',', '.');
  } else if (thousands && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
    s = s.replaceAll('.', '');
  }
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}
