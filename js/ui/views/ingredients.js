import { COMPOSITION_FIELDS, INGREDIENT_CATEGORIES, POWER_FIELDS } from '../../config/catalog.js';
import { attempt, resolvingConflicts, toast } from '../dialogs.js';
import { formatValue } from '../format.js';
import { html, setHtml } from '../html.js';
import { ingredientDialog } from '../ingredient-dialog.js';

// Filtri ricordati finché l'app resta aperta.
const filters = { category: '', search: '' };
const CARD_FIELDS = [...COMPOSITION_FIELDS, ...POWER_FIELDS];

export function ingredientsView(root, { store }) {
  const card = (ingredient) => {
    const estimated = ingredient.label?.estimated ?? [];
    return html`
      <article class="card ingredient-card" data-id="${ingredient.id}">
        <header>
          <h3><button type="button" class="link" data-action="edit">${ingredient.name}</button>
            ${ingredient.demo && html`<span class="tag">Demo</span>`}</h3>
          <button type="button" class="icon-button" data-action="delete" aria-label="Elimina ${ingredient.name}">×</button>
        </header>
        <dl class="mini">${CARD_FIELDS.map((f) => html`<div><dt>${f.label}</dt>
          <dd>${estimated.includes(f.id) && html`<span title="Valore stimato">≈ </span>`}${formatValue(ingredient[f.id])}</dd></div>`)}</dl>
      </article>`;
  };

  function drawList() {
    const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
    const found = store.ingredients().filter((i) => (!filters.category || i.category === filters.category)
      && words.every((w) => i.name.toLowerCase().includes(w)));
    const groups = INGREDIENT_CATEGORIES
      .map((category) => ({ category, list: found.filter((i) => i.category === category) }))
      .filter((g) => g.list.length);
    setHtml(root.querySelector('#ingredient-list'), groups.length
      ? groups.map((g) => html`<section class="group"><h2>${g.category} <span class="count">${g.list.length}</span></h2>
          <div class="cards">${g.list.map(card)}</div></section>`)
      : html`<p class="empty">Nessun ingrediente trovato.</p>`);
    root.querySelectorAll('[data-category]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.category === filters.category)));
  }

  const actions = {
    edit: (ingredient) => ingredientDialog({
      ingredient,
      async onSave(data) {
        await resolvingConflicts((overwrite) => store.saveIngredient(data, { base: ingredient, overwrite }));
        drawList();
        toast('Ingrediente salvato.');
      },
    }),
    async delete(ingredient) {
      const uses = store.usesOf(ingredient.id);
      if (uses.length) {
        toast(`Non si può eliminare: è usato in ${uses.join(', ')}.`);
        return;
      }
      if (!confirm(`Eliminare «${ingredient.name}»? L’operazione non si può annullare.`)) return;
      if (await attempt(() => store.deleteIngredient(ingredient.id))) drawList();
    },
  };

  setHtml(root, html`
    <header class="page-header">
      <h1>Ingredienti</h1>
      <button class="button primary" type="button" id="new-ingredient">Nuovo ingrediente</button>
    </header>
    <p class="muted">Valori per 100 g. Il segno ≈ indica quelli stimati dall’app. Tocca un nome per modificarlo o fotografare l’etichetta.</p>
    <div class="filters">
      <input type="search" aria-label="Cerca ingrediente" placeholder="Cerca ingrediente" value="${filters.search}">
      <div class="chips" role="group" aria-label="Categoria">
        ${['', ...INGREDIENT_CATEGORIES].map((c) =>
          html`<button type="button" class="chip" data-category="${c}">${c || 'Tutti'}</button>`)}
      </div>
    </div>
    <div id="ingredient-list"></div>`);
  drawList();

  root.querySelector('[type=search]').addEventListener('input', (e) => { filters.search = e.target.value; drawList(); });
  root.querySelector('.chips').addEventListener('click', (e) => {
    const button = e.target.closest('[data-category]');
    if (button) { filters.category = button.dataset.category; drawList(); }
  });
  root.querySelector('#ingredient-list').addEventListener('click', (e) => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const { id } = button.closest('[data-id]').dataset;
    actions[button.dataset.action](store.ingredients().find((i) => i.id === id));
  });
  root.querySelector('#new-ingredient').addEventListener('click', () => ingredientDialog({
    async onSave(data) {
      await store.saveIngredient(data);
      drawList();
      toast('Ingrediente salvato.');
    },
  }));
}
