import { RECIPE_CATEGORIES } from '../../config/catalog.js';
import { calculateBalance, resolveItems, totalGrams } from '../../domain/calculations.js';
import { recipeDialog } from '../dialogs.js';
import { formatValue, formatWeight } from '../format.js';
import { html, setHtml } from '../html.js';

// Filtri ricordati finché l'app resta aperta.
const filters = { category: '', search: '' };

export function recipesView(root, { store, navigate }) {
  const ingredients = store.ingredients();

  const card = (recipe) => {
    const versions = store.versionsOf(recipe.id);
    const [first] = versions;
    const balance = calculateBalance(resolveItems(first.items, ingredients));
    const value = (id) => {
      const p = balance.find((x) => x.id === id);
      return p && html`<div><dt>${p.label.replace(' totali', '')}</dt><dd>${formatValue(p.value, p.unit)}</dd></div>`;
    };
    return html`
      <article class="card recipe-card">
        <h3><a href="#/ricetta/${encodeURIComponent(first.id)}">${recipe.name}</a>
          ${versions.some((v) => v.demo) && html`<span class="tag">Demo</span>`}</h3>
        <p class="muted">${recipe.description || 'Nessuna descrizione.'}</p>
        <dl class="mini">
          <div><dt>Quantità</dt><dd>${formatWeight(totalGrams(first.items))}</dd></div>
          ${['sugars', 'pod', 'pac'].map(value)}
        </dl>
        <ul class="version-links" aria-label="Versioni">
          ${versions.map((v) => html`<li><a href="#/ricetta/${encodeURIComponent(v.id)}">${v.name}</a></li>`)}
        </ul>
      </article>`;
  };

  function drawList() {
    const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
    const found = store.recipes().filter((r) => {
      const content = [r.name, r.description, ...store.versionsOf(r.id).map((v) => v.name)].join(' ').toLowerCase();
      return (!filters.category || r.category === filters.category) && words.every((w) => content.includes(w));
    });
    const groups = RECIPE_CATEGORIES
      .map((c) => ({ ...c, recipes: found.filter((r) => r.category === c.id) }))
      .filter((c) => c.recipes.length);
    setHtml(root.querySelector('#recipe-list'), groups.length
      ? groups.map((g) => html`<section class="group"><h2>${g.label} <span class="count">${g.recipes.length}</span></h2>
          <div class="cards">${g.recipes.map(card)}</div></section>`)
      : html`<p class="empty">${store.recipes().length ? 'Nessuna ricetta corrisponde alla ricerca.' : 'Il ricettario è vuoto. Crea la prima ricetta.'}</p>`);
    root.querySelectorAll('[data-category]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.category === filters.category)));
  }

  setHtml(root, html`
    <header class="page-header">
      <h1>Ricettario</h1>
      <button class="button primary" type="button" id="new-recipe">Nuova ricetta</button>
    </header>
    <p class="notice">Le ricette e gli ingredienti segnati «Demo» servono a provare l’app: non sono ricette professionali validate.</p>
    <div class="filters">
      <input type="search" aria-label="Cerca ricetta" placeholder="Cerca ricetta" value="${filters.search}">
      <div class="chips" role="group" aria-label="Categoria">
        ${[{ id: '', label: 'Tutte' }, ...RECIPE_CATEGORIES].map((c) =>
          html`<button type="button" class="chip" data-category="${c.id}">${c.label}</button>`)}
      </div>
    </div>
    <div id="recipe-list"></div>`);
  drawList();

  root.querySelector('[type=search]').addEventListener('input', (e) => { filters.search = e.target.value; drawList(); });
  root.querySelector('.chips').addEventListener('click', (e) => {
    const button = e.target.closest('[data-category]');
    if (button) { filters.category = button.dataset.category; drawList(); }
  });
  root.querySelector('#new-recipe').addEventListener('click', () => recipeDialog({
    async onSave(data) {
      const { version } = await store.addRecipe(data);
      navigate(`#/ricetta/${version.id}`);
    },
  }));
}
