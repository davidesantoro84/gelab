import { createRecipe, createVersion, isValidDatabase, newId } from '../domain/model.js';
import { createSeed } from './seed.js';

const byName = (a, b) => a.name.localeCompare(b.name, 'it');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Salvataggio rifiutato perché i dati sono cambiati in un'altra scheda. Il messaggio è per l'utente. */
export class ConflictError extends Error {}

/**
 * Riporta su `current` (dati salvati adesso) solo i campi di `mine` cambiati rispetto a `base`
 * (dati di partenza). Se lo stesso campo è cambiato anche altrove serve `overwrite`.
 */
function merge(current, mine, { base, overwrite = false } = {}) {
  if (!current || !base) return mine;
  const merged = { ...current };
  for (const key of Object.keys(mine)) {
    if (same(mine[key], base[key])) continue;
    if (!overwrite && !same(current[key], base[key]) && !same(current[key], mine[key])) {
      throw new ConflictError('Non salvato: gli stessi dati sono cambiati in un’altra scheda.');
    }
    merged[key] = mine[key];
  }
  return merged;
}

const usesIn = ({ recipes, versions }, ingredientId) => [...new Set(versions
  .filter((v) => v.items.some((i) => i.ingredientId === ingredientId))
  .map((v) => recipes.find((r) => r.id === v.recipeId).name))];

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

  /** Dati salvati adesso, comprese le modifiche fatte in altre schede. */
  async function latest() {
    const saved = await adapter.load();
    if (isValidDatabase(saved)) return saved;
    if (saved !== null) await adapter.setAside();
    return db;
  }

  /** Applica la modifica a una copia: se il salvataggio fallisce, i dati restano invariati. */
  async function commit(change) {
    const next = structuredClone(await latest());
    const result = change(next);
    // Dati non validi non sarebbero più leggibili alla prossima apertura.
    if (!isValidDatabase(next)) throw new Error('La modifica renderebbe i dati non validi.');
    await adapter.save(next);
    db = next;
    return result;
  }

  const upsert = (list, entry) => {
    const index = list.findIndex((x) => x.id === entry.id);
    if (index < 0) list.push(structuredClone(entry));
    else list[index] = structuredClone(entry);
  };

  const mergeInto = (list, entry, options) =>
    upsert(list, merge(list.find((x) => x.id === entry.id), entry, options));

  /** Se un'altra scheda ha sostituito i dati, conserva gli ingredienti usati dalla versione. */
  const keepIngredients = (next, { items }) => {
    for (const { ingredientId } of items) {
      const known = db.ingredients.find((i) => i.id === ingredientId);
      if (known && !next.ingredients.some((i) => i.id === ingredientId)) next.ingredients.push(structuredClone(known));
    }
  };

  await load();

  // `base` contiene i dati da cui è partita la modifica; `overwrite` conferma la sostituzione.
  return {
    get recovered() { return recovered; },
    reload: load,

    ingredients: () => [...db.ingredients].sort(byName),
    recipes: () => [...db.recipes].sort(byName),
    recipe: (id) => db.recipes.find((r) => r.id === id),
    version: (id) => db.versions.find((v) => v.id === id),
    versionsOf: (recipeId) => db.versions.filter((v) => v.recipeId === recipeId),

    saveIngredient: (data, options) => commit((next) => {
      const entry = { ...data, id: data.id ?? newId('ing'), demo: false };
      mergeInto(next.ingredients, entry, options);
      return entry;
    }),

    /** Nomi delle ricette che usano l'ingrediente. */
    usesOf: (id) => usesIn(db, id),

    deleteIngredient: (id) => commit((next) => {
      if (usesIn(next, id).length) throw new ConflictError('Non eliminato: l’ingrediente è usato in una ricetta.');
      next.ingredients = next.ingredients.filter((i) => i.id !== id);
    }),

    addRecipe: (data) => commit((next) => {
      const recipe = createRecipe(data);
      const version = createVersion({ recipeId: recipe.id, name: 'Standard' });
      next.recipes.push(recipe);
      next.versions.push(version);
      return { recipe, version };
    }),

    saveRecipe: (recipe, version, { base, overwrite } = {}) => commit((next) => {
      mergeInto(next.recipes, recipe, { base: base?.recipe, overwrite });
      mergeInto(next.versions, version, { base: base?.version, overwrite });
      keepIngredients(next, version);
    }),

    /** Con `recipe` e `source` salva anche i dati cambiati della ricetta e della versione di partenza. */
    addVersion: (data, { recipe, source, base, overwrite } = {}) => commit((next) => {
      if (recipe) mergeInto(next.recipes, recipe, { base: base?.recipe, overwrite });
      if (source && next.versions.some((v) => v.id === source.id)) {
        mergeInto(next.versions, source, { base: base?.version, overwrite });
      }
      const version = createVersion(data);
      keepIngredients(next, version);
      next.versions.push(version);
      return version;
    }),

    deleteVersion: (id) => commit((next) => {
      const version = next.versions.find((v) => v.id === id);
      if (version && next.versions.filter((v) => v.recipeId === version.recipeId).length === 1) {
        throw new ConflictError('Non eliminata: è rimasta l’unica versione della ricetta.');
      }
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
