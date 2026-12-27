// Stima i valori che l'etichetta non riporta. Funzioni pure.
import { SUGAR_TYPES } from '../config/sugars.js';

const known = (...values) => values.every(Number.isFinite);
const tidy = (n) => Math.max(0, Math.round(n * 100) / 100);
const orZero = (n) => (Number.isFinite(n) ? n : 0);

/**
 * Riceve i valori per 100 g e restituisce { otherSolids, water, pod, pac }; null dove mancano i dati.
 * Fibre e sale mancanti valgono 0: molte etichette non riportano le fibre.
 */
export function estimate({ fats, carbs, sugars, fiber, proteins, salt, sugarType }) {
  const otherSolids = known(carbs, sugars) ? tidy(Math.max(0, carbs - sugars) + orZero(fiber) + orZero(salt)) : null;
  const type = SUGAR_TYPES.find((t) => t.id === sugarType);
  const sweet = type?.basis === 'carbs' ? carbs : sugars;
  const power = (id) => {
    if (sweet === 0) return 0;
    return type && known(sweet) ? tidy((sweet * type[id]) / 100) : null;
  };
  return { otherSolids, water: waterFrom({ fats, sugars, proteins, otherSolids }), pod: power('pod'), pac: power('pac') };
}

/** L'acqua è ciò che resta tolti i solidi. */
export const waterFrom = ({ fats, sugars, proteins, otherSolids }) =>
  (known(fats, sugars, proteins, otherSolids ?? NaN) ? tidy(100 - fats - sugars - proteins - otherSolids) : null);
