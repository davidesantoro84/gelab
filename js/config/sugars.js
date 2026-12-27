/**
 * POD e PAC per 100 g di ogni tipo di zucchero (saccarosio = 100), usati per stimare quelli di un
 * ingrediente: l'etichetta non li riporta. Sono valori medi indicativi, in linea con gli ingredienti dimostrativi.
 * `basis: 'carbs'` calcola sui carboidrati totali: negli sciroppi di glucosio contano anche quelli non zuccherini.
 */
export const SUGAR_TYPES = [
  { id: 'saccarosio', label: 'Zucchero comune (saccarosio)', pod: 100, pac: 100 },
  { id: 'lattosio', label: 'Zucchero del latte (lattosio)', pod: 16, pac: 100 },
  { id: 'frutta', label: 'Zuccheri della frutta', pod: 115, pac: 175 },
  { id: 'destrosio', label: 'Destrosio', pod: 70, pac: 190 },
  { id: 'glucosio', label: 'Sciroppo di glucosio', pod: 24, pac: 47, basis: 'carbs' },
  { id: 'fruttosio', label: 'Fruttosio', pod: 170, pac: 190 },
  { id: 'invertito', label: 'Zucchero invertito o miele', pod: 130, pac: 190 },
];

/** Tipo più probabile per categoria; per le altre lo sceglie l'utente. */
export const USUAL_SUGAR = { Latticini: 'lattosio', Zuccheri: 'saccarosio', Frutta: 'frutta' };
