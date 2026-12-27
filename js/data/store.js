import { createRecipe, createVersion, isValidDatabase, newId } from '../domain/model.js';
import { createSeed } from './seed.js';

const byName = (a, b) => a.name.localeCompare(b.name, 'it');

/** Unico punto di accesso ai dati per l'interfaccia. */
export async function createStore(adapter) {
  let db;
  let recovered = false;

  async function load() {
    const saved = await adapter.load();
    if (isValidDatabase(saved)) {
      db = saved;
      return;
    }
    if (saved !== null) {
      await adapter.setAside();
      recovered = true;
    }
    db = createSeed();
  }

  /** Applica la modifica a una copia: se il salvataggio fallisce, i dati restano invariati. */
  async function commit(change) {
    const next = structuredClone(db);
    const result = change(next);
    await adapter.save(next);
    db = next;
    return result;
  }

  const upsert = (list, entry) => {
    const index = list.findIndex((x) => x.id === entry.id);
    if (index < 0) list.push(structuredClone(entry));
    else list[index] = structuredClone(entry);
  };

  await load();

  return {
    get recovered() { return recovered; },
    reload: load,

    ingredients: () => [...db.ingredients].sort(byName),
    recipes: () => [...db.recipes].sort(byName),
    recipe: (id) => db.recipes.find((r) => r.id === id),
    version: (id) => db.versions.find((v) => v.id === id),
    versionsOf: (recipeId) => db.versions.filter((v) => v.recipeId === recipeId),

    saveIngredient: (data) => commit((next) => {
      const entry = { ...data, id: data.id ?? newId('ing'), demo: false };
      upsert(next.ingredients, entry);
      return entry;
    }),

    addRecipe: (data) => commit((next) => {
      const recipe = createRecipe(data);
      const version = createVersion({ recipeId: recipe.id, name: 'Standard' });
      next.recipes.push(recipe);
      next.versions.push(version);
      return { recipe, version };
    }),

    saveRecipe: (recipe, version) => commit((next) => {
      upsert(next.recipes, recipe);
      upsert(next.versions, version);
    }),

    addVersion: (data) => commit((next) => {
      const version = createVersion(data);
      next.versions.push(version);
      return version;
    }),

    deleteVersion: (id) => commit((next) => {
      next.versions = next.versions.filter((v) => v.id !== id);
    }),

    deleteRecipe: (id) => commit((next) => {
      next.recipes = next.recipes.filter((r) => r.id !== id);
      next.versions = next.versions.filter((v) => v.recipeId !== id);
    }),

    exportData: () => JSON.stringify(db, null, 2),

    /** Sostituisce tutti i dati. Solleva un errore se il contenuto non è valido. */
    async importData(text) {
      let data;
      try { data = JSON.parse(text); } catch { data = null; }
      if (!isValidDatabase(data)) throw new Error('Il file non è una copia valida di Gelato Assistant.');
      await adapter.save(data);
      db = data;
    },
  };
}
