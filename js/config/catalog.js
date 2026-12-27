export const RECIPE_CATEGORIES = [
  { id: 'base-bianca', label: 'Base bianca' },
  { id: 'base-frutta', label: 'Base frutta' },
  { id: 'granita', label: 'Granita' },
];

export const INGREDIENT_CATEGORIES = [
  'Latticini', 'Zuccheri', 'Frutta', 'Liquidi', 'Addensanti', 'Altro',
];

/** Campi numerici dell'ingrediente, per 100 g. */
export const COMPOSITION_FIELDS = [
  { id: 'sugars', label: 'Zuccheri' },
  { id: 'fats', label: 'Grassi' },
  { id: 'proteins', label: 'Proteine' },
  { id: 'otherSolids', label: 'Altri solidi' },
  { id: 'water', label: 'Acqua' },
];
/** Altri valori dell'etichetta: servono a stimare altri solidi e acqua. */
export const LABEL_FIELDS = [
  { id: 'carbs', label: 'Carboidrati' },
  { id: 'fiber', label: 'Fibre' },
  { id: 'salt', label: 'Sale' },
];
export const POWER_FIELDS = [
  { id: 'pod', label: 'POD' },
  { id: 'pac', label: 'PAC' },
];

export const recipeCategoryLabel = (id) =>
  RECIPE_CATEGORIES.find((c) => c.id === id)?.label ?? id;
