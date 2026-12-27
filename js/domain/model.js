/**
 * Modello dati
 *   Ingredient       { id, name, category, sugars, fats, proteins, otherSolids, water, pod, pac, demo, label? }
 *     label          { carbs, fiber, salt, sugarType, estimated } – altri valori dell'etichetta (null se mancano)
 *                    e campi stimati dall'app; manca negli ingredienti salvati prima che esistesse
 *   Recipe           { id, name, category, description }
 *   RecipeVersion    { id, recipeId, name, items: RecipeIngredient[], steps: ProcedureStep[], demo }
 *   RecipeIngredient { ingredientId, grams }
 *   ProcedureStep    { order, description }
 */
import { COMPOSITION_FIELDS, POWER_FIELDS, RECIPE_CATEGORIES } from '../config/catalog.js';

export const SCHEMA_VERSION = 1;

export const newId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const toSteps = (descriptions) =>
  descriptions.map((description, i) => ({ order: i + 1, description }));

export const createRecipe = ({ name, category, description = '' }) =>
  ({ id: newId('ric'), name, category, description });

export const createVersion = ({ recipeId, name, items = [], steps = [] }) => ({
  id: newId('ver'),
  recipeId,
  name,
  items: structuredClone(items),
  steps: structuredClone(steps),
  demo: false,
});

const isText = (v) => typeof v === 'string';
const isLabel = (v) => v === undefined || (v !== null && typeof v === 'object' && Array.isArray(v.estimated));
const isAmount = (v) => Number.isFinite(v) && v >= 0;

/** Controlla la struttura dei dati (archivio locale o copia importata). */
export function isValidDatabase(db) {
  if (!db || db.schema !== SCHEMA_VERSION) return false;
  const { ingredients, recipes, versions } = db;
  if (![ingredients, recipes, versions].every(Array.isArray)) return false;
  if (![...ingredients, ...recipes, ...versions].every((x) => x && isText(x.id) && isText(x.name))) return false;

  const unique = (list) => new Set(list.map((x) => x.id)).size === list.length;
  if (![ingredients, recipes, versions].every(unique)) return false;

  const numeric = [...COMPOSITION_FIELDS, ...POWER_FIELDS].map((f) => f.id);
  const ingredientIds = new Set(ingredients.map((i) => i.id));
  const recipeIds = new Set(recipes.map((r) => r.id));
  const categoryIds = new Set(RECIPE_CATEGORIES.map((c) => c.id));

  return ingredients.every((i) => isText(i.category) && isLabel(i.label) && numeric.every((f) => isAmount(i[f])))
    && recipes.every((r) => categoryIds.has(r.category) && isText(r.description)
      && versions.some((v) => v.recipeId === r.id))
    && versions.every((v) => recipeIds.has(v.recipeId)
      && Array.isArray(v.items)
      && v.items.every((i) => i && ingredientIds.has(i.ingredientId) && isAmount(i.grams))
      && Array.isArray(v.steps)
      && v.steps.every((s) => s && Number.isFinite(s.order) && isText(s.description)));
}
