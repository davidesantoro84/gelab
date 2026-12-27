import { RECIPE_CATEGORIES } from '../../config/catalog.js';
import { calculateBalance, resolveItems, scaleItems, totalGrams } from '../../domain/calculations.js';
import { balanceTable } from '../balance-table.js';
import { formatGrams, formatWeight, parseNumber, toInput } from '../format.js';
import { html, setHtml } from '../html.js';

const PRESETS_KG = [1, 3, 5, 10];
const target = { text: '3', unit: 'kg' };

const targetGrams = () => (target.unit === 'kg'
  ? parseNumber(target.text) * 1000
  : parseNumber(target.text, { thousands: true }));

/** Calcola senza mai modificare la ricetta salvata. */
export function calculatorView(root, { store, navigate, versionId }) {
  const version = store.version(versionId);
  if (!version) {
    setHtml(root, html`<header class="page-header"><h1>Calcolatore</h1></header>
      <p class="empty">Serve almeno una ricetta. <a href="#/ricettario">Vai al ricettario</a></p>`);
    return;
  }
  const recipe = store.recipe(version.recipeId);
  const ingredients = store.ingredients();
  const nameOf = (id) => ingredients.find((i) => i.id === id).name;
  const originalTotal = totalGrams(version.items);
  const recipes = store.recipes();

  setHtml(root, html`
    <header class="page-header"><h1>Calcolatore</h1></header>
    <div class="columns calculator">
      <section class="card panel controls">
        <label class="field"><span>Ricetta</span><select id="recipe">
          ${RECIPE_CATEGORIES.map((c) => {
            const list = recipes.filter((r) => r.category === c.id);
            return list.length > 0 && html`<optgroup label="${c.label}">${list.map((r) =>
              html`<option value="${r.id}" ${r.id === recipe.id && html`selected`}>${r.name}</option>`)}</optgroup>`;
          })}</select></label>
        <label class="field"><span>Versione</span><select id="version">
          ${store.versionsOf(recipe.id).map((v) =>
            html`<option value="${v.id}" ${v.id === version.id && html`selected`}>${v.name}</option>`)}</select></label>
        <div class="field"><label for="amount">Quantità finale</label>
          <div class="amount"><input id="amount" inputmode="decimal" autocomplete="off" value="${target.text}">
            <select id="unit" aria-label="Unità di misura">${['kg', 'g'].map((u) =>
              html`<option ${u === target.unit && html`selected`}>${u}</option>`)}</select></div>
          <div class="chips">${PRESETS_KG.map((kg) => html`<button type="button" class="chip" data-kg="${kg}">${kg} kg</button>`)}</div>
        </div>
        <p class="muted small">Ricetta di partenza: ${formatWeight(originalTotal)}. <a href="#/ricetta/${encodeURIComponent(version.id)}">Apri la ricetta</a></p>
      </section>
      <section class="card panel"><h2>Quantità ricalcolate</h2><div id="scaled" aria-live="polite"></div></section>
      <section class="card panel"><h2>Bilanciamento</h2><div id="balance"></div></section>
    </div>`);

  const amount = root.querySelector('#amount');
  const unit = root.querySelector('#unit');

  function update() {
    const grams = targetGrams();
    const valid = grams > 0;
    const scaled = scaleItems(version.items, grams);
    amount.setAttribute('aria-invalid', String(!valid));
    root.querySelectorAll('[data-kg]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kg * 1000 === grams)));

    setHtml(root.querySelector('#scaled'), scaled
      ? html`<table class="items"><thead><tr><th scope="col">Ingrediente</th><th scope="col" class="num">Originale</th><th scope="col" class="num">Nuova</th></tr></thead>
          <tbody>${scaled.map((item, i) => html`<tr><th scope="row">${nameOf(item.ingredientId)}</th>
            <td class="num muted">${formatGrams(version.items[i].grams)}</td><td class="num strong">${formatGrams(item.grams)}</td></tr>`)}</tbody>
          <tfoot><tr><th scope="row">Totale</th><td class="num muted">${formatGrams(originalTotal)}</td><td class="num strong">${formatGrams(totalGrams(scaled))}</td></tr></tfoot></table>`
      : html`<p class="empty">${originalTotal > 0
          ? 'Scrivi una quantità finale maggiore di zero, per esempio 3 o 2,5.'
          : 'Questa ricetta non ha ancora quantità: aggiungile nel dettaglio.'}</p>`);
    setHtml(root.querySelector('#balance'), html`${balanceTable(calculateBalance(resolveItems(scaled ?? [], ingredients)))}
      ${scaled && html`<p class="muted small">I valori su 100 g non cambiano, perché le proporzioni restano le stesse. Cambiano i grammi totali.</p>`}`);
  }

  amount.addEventListener('input', () => { target.text = amount.value; update(); });
  unit.addEventListener('change', () => {
    // Converte il numero: 3 kg diventano 3000 g, non 3 g.
    const grams = targetGrams();
    target.unit = unit.value;
    if (Number.isFinite(grams)) target.text = toInput(target.unit === 'kg' ? grams / 1000 : grams);
    amount.value = target.text;
    update();
  });
  root.querySelector('.controls .chips').addEventListener('click', (e) => {
    const { kg } = e.target.dataset;
    if (!kg) return;
    Object.assign(target, { text: kg, unit: 'kg' });
    amount.value = kg;
    unit.value = 'kg';
    update();
  });
  root.querySelector('#recipe').addEventListener('change', (e) =>
    navigate(`#/calcolatore/${store.versionsOf(e.target.value)[0].id}`));
  root.querySelector('#version').addEventListener('change', (e) => navigate(`#/calcolatore/${e.target.value}`));
  update();
}
