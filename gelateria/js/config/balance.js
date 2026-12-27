/**
 * CONFIGURAZIONE DEL BILANCIAMENTO
 *
 * Unico punto da modificare per cambiare coefficienti e formule.
 *
 * I valori degli ingredienti sono espressi per 100 g di ingrediente.
 * Ogni parametro è la media, pesata sulle quantità, di una somma lineare:
 *
 *   Σ grammi × (Σ coefficiente × campo ingrediente) / Σ grammi
 *
 * `terms` contiene i coefficienti, per campo dell'ingrediente.
 * Per una formula non lineare si può indicare, al posto di `terms`,
 * `compute({ items, total })`, che restituisce il valore finale;
 * `items` è un elenco di { ingredient, grams }.
 *
 * ATTENZIONE: è un'impostazione dimostrativa, non una formula validata.
 */
export const BALANCE_PARAMETERS = [
  { id: 'sugars', label: 'Zuccheri totali', unit: '%', main: true, terms: { sugars: 1 } },
  { id: 'pod', label: 'POD', hint: 'Potere dolcificante', unit: '', main: true, terms: { pod: 1 } },
  { id: 'pac', label: 'PAC', hint: 'Potere anticongelante', unit: '', main: true, terms: { pac: 1 } },
  { id: 'fats', label: 'Grassi', unit: '%', main: true, terms: { fats: 1 } },
  {
    id: 'solids', label: 'Solidi totali', unit: '%', main: true,
    terms: { sugars: 1, fats: 1, proteins: 1, otherSolids: 1 },
  },
  { id: 'water', label: 'Acqua', unit: '%', main: true, terms: { water: 1 } },
  { id: 'proteins', label: 'Proteine', unit: '%', main: false, terms: { proteins: 1 } },
  { id: 'otherSolids', label: 'Altri solidi', unit: '%', main: false, terms: { otherSolids: 1 } },
];
