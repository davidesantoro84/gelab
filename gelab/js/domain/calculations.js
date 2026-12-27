// Logica di calcolo pura: non conosce né l'interfaccia né il salvataggio.
import { BALANCE_PARAMETERS } from '../config/balance.js';

const safe = (n) => (Number.isFinite(n) ? n : 0);

export const totalGrams = (items) => items.reduce((sum, i) => sum + safe(i.grams), 0);

/** Abbina le righe della ricetta ({ ingredientId, grams }) ai dati degli ingredienti. */
export function resolveItems(items, ingredients) {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  return items
    .filter((i) => byId.has(i.ingredientId))
    .map((i) => ({ ingredient: byId.get(i.ingredientId), grams: safe(i.grams) }));
}

/**
 * Restituisce un elenco { id, label, unit, value, grams }.
 * `value` è riferito a 100 g di miscela; `grams` è la quantità assoluta (solo parametri in %).
 * Senza quantità `value` è null.
 */
export function calculateBalance(resolved, parameters = BALANCE_PARAMETERS) {
  const total = totalGrams(resolved);
  return parameters.map((p) => {
    let value = null;
    if (total > 0) {
      value = p.compute
        ? p.compute({ items: resolved, total })
        : resolved.reduce((sum, { ingredient, grams }) => {
            const perHundred = Object.entries(p.terms)
              .reduce((s, [field, coefficient]) => s + coefficient * safe(ingredient[field]), 0);
            return sum + grams * perHundred;
          }, 0) / total;
    }
    const grams = value !== null && p.unit === '%' ? (value * total) / 100 : null;
    return { ...p, value, grams };
  });
}

/** Porta la ricetta alla quantità finale indicata, mantenendo le proporzioni. */
export function scaleItems(items, targetGrams) {
  const total = totalGrams(items);
  if (!(total > 0) || !(targetGrams > 0)) return null;
  return items.map((i) => ({ ...i, grams: (safe(i.grams) * targetGrams) / total }));
}
