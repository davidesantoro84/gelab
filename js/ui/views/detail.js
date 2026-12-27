import { INGREDIENT_CATEGORIES, recipeCategoryLabel } from '../../config/catalog.js';
import { calculateBalance, resolveItems, totalGrams } from '../../domain/calculations.js';
import { ConflictError } from '../../data/store.js';
import { toSteps } from '../../domain/model.js';
import { balanceTable } from '../balance-table.js';
import { attempt, ingredientDialog, recipeDialog, toast, versionDialog } from '../dialogs.js';
import { formatGrams, formatValue, parseNumber, toInput } from '../format.js';
import { html, setHtml } from '../html.js';

/** Si lavora su una bozza: la ricetta salvata cambia solo premendo «Salva». */
export function detailView(root, { store, navigate, versionId }) {
  const savedVersion = store.version(versionId);
  if (!savedVersion) {
    setHtml(root, html`<header class="page-header"><h1>Dettaglio ricetta</h1></header>
      <p class="empty">Nessuna ricetta da mostrare. <a href="#/ricettario">Vai al ricettario</a></p>`);
    return null;
  }

  const savedRecipe = store.recipe(savedVersion.recipeId);
  const base = { recipe: savedRecipe, version: savedVersion };
  const recipe = { ...savedRecipe };
  const version = structuredClone(savedVersion);
  version.steps.sort((a, b) => a.order - b.order);
  const siblings = store.versionsOf(recipe.id);

  const snapshot = () => JSON.stringify([recipe, version.name, version.items, version.steps]);
  let clean = snapshot();
  const isDirty = () => snapshot() !== clean;

  const ingredientOf = (id) => store.ingredients().find((i) => i.id === id);
  const $ = (selector) => root.querySelector(selector);

  // ---- Disegno ----

  const itemRow = (item, index) => {
    const { name, demo } = ingredientOf(item.ingredientId);
    return html`<tr data-index="${index}">
      <th scope="row"><button type="button" class="link" data-action="edit-ingredient" title="Vedi e modifica i dati">${name}</button>
        ${demo && html`<span class="tag">Demo</span>`}</th>
      <td class="num"><span class="unit-input"><input data-grams inputmode="decimal" autocomplete="off" aria-label="Grammi di ${name}"
        value="${toInput(item.grams)}"><span aria-hidden="true">g</span></span></td>
      <td class="num muted" data-share></td>
      <td class="row-action"><button type="button" class="icon-button" data-action="remove-item" aria-label="Rimuovi ${name}">×</button></td>
    </tr>`;
  };

  const picker = () => {
    const available = store.ingredients();
    return html`<select id="new-ingredient" aria-label="Ingrediente da aggiungere">
      <option value="">Scegli un ingrediente…</option>
      ${INGREDIENT_CATEGORIES.map((category) => {
        const list = available.filter((i) => i.category === category);
        return list.length > 0 && html`<optgroup label="${category}">
          ${list.map((i) => html`<option value="${i.id}">${i.name}</option>`)}</optgroup>`;
      })}</select>`;
  };

  function drawItems() {
    setHtml($('#items'), html`
      ${version.items.length ? html`<table class="items">
        <thead><tr><th scope="col">Ingrediente</th><th scope="col" class="num">Quantità</th><th scope="col" class="num">Quota</th><th><span class="sr-only">Azioni</span></th></tr></thead>
        <tbody>${version.items.map(itemRow)}</tbody>
        <tfoot><tr><th scope="row">Totale</th><td class="num strong" id="total"></td><td></td><td></td></tr></tfoot>
      </table>` : html`<p class="empty">Nessun ingrediente. Aggiungi il primo qui sotto.</p>`}
      <div class="add-row">${picker()}
        <button type="button" class="button" data-action="new-ingredient">Nuovo ingrediente</button></div>`);
    updateNumbers();
  }

  function drawSteps(focusIndex) {
    setHtml($('#steps'), html`
      ${version.steps.length ? html`<ol class="steps">${version.steps.map((step, i) => html`
        <li data-index="${i}"><span class="step-number" aria-hidden="true">${i + 1}</span>
          <textarea rows="2" aria-label="Passaggio ${i + 1}" placeholder="Descrivi il passaggio">${step.description}</textarea>
          <div class="step-actions">
            <button type="button" class="icon-button" data-action="step-up" aria-label="Sposta su il passaggio ${i + 1}" ${i === 0 && html`disabled`}>↑</button>
            <button type="button" class="icon-button" data-action="step-down" aria-label="Sposta giù il passaggio ${i + 1}" ${i === version.steps.length - 1 && html`disabled`}>↓</button>
            <button type="button" class="icon-button" data-action="remove-step" aria-label="Rimuovi il passaggio ${i + 1}">×</button>
          </div></li>`)}</ol>` : html`<p class="empty">Nessun passaggio inserito.</p>`}
      <button type="button" class="button" data-action="add-step">Aggiungi passaggio</button>`);
    if (focusIndex !== undefined) root.querySelectorAll('.steps textarea')[focusIndex]?.focus();
  }

  function drawHeader() {
    setHtml($('#recipe-header'), html`
      <p class="breadcrumb"><a href="#/ricettario">Ricettario</a> / ${recipeCategoryLabel(recipe.category)}</p>
      <div class="page-header">
        <h1>${recipe.name} ${version.demo && html`<span class="tag">Demo</span>`}</h1>
        <div class="header-actions">
          <button type="button" class="button" data-action="edit-recipe">Modifica dati</button>
          <a class="button" href="#/calcolatore/${encodeURIComponent(version.id)}">Cambia quantità</a>
        </div>
      </div>
      ${recipe.description && html`<p class="description">${recipe.description}</p>`}
      <nav class="tabs" aria-label="Versioni">
        ${siblings.map((v) => (v.id === version.id
          ? html`<a href="#/ricetta/${encodeURIComponent(v.id)}" aria-current="page">${version.name}</a>`
          : html`<a href="#/ricetta/${encodeURIComponent(v.id)}">${v.name}</a>`))}
        <button type="button" data-action="new-version">+ Nuova versione</button>
      </nav>`);
  }

  /** Aggiorna solo i valori calcolati, senza toccare il campo in uso. */
  function updateNumbers() {
    const total = totalGrams(version.items);
    root.querySelectorAll('#items tbody tr').forEach((row, i) => {
      const { grams } = version.items[i];
      row.querySelector('[data-share]').textContent = total > 0 && grams >= 0 ? formatValue((grams / total) * 100, '%') : '–';
    });
    if ($('#total')) $('#total').textContent = formatGrams(total);
    setHtml($('#balance'), balanceTable(calculateBalance(resolveItems(version.items, store.ingredients()))));
    updateSaveBar();
  }

  function updateSaveBar() { $('.save-bar').hidden = !isDirty(); }

  // ---- Operazioni ----

  function quantitiesAreValid() {
    const invalid = version.items.findIndex((i) => !Number.isFinite(i.grams));
    if (invalid < 0) return true;
    root.querySelectorAll('[data-grams]')[invalid].focus();
    toast('Controlla le quantità: serve un numero, per esempio 12,5.');
    return false;
  }

  /** Passaggi vuoti esclusi e numerazione in ordine. */
  const tidySteps = () => toSteps(version.steps.map((s) => s.description.trim()).filter(Boolean));

  /** Chiede conferma prima di sostituire gli stessi dati, cambiati in un'altra scheda. */
  async function resolvingConflicts(operation) {
    try {
      return await operation(false);
    } catch (error) {
      if (!(error instanceof ConflictError)
        || !confirm('Gli stessi dati sono stati cambiati anche in un’altra scheda. Vuoi sostituirli con le modifiche che vedi qui?')) throw error;
      return operation(true);
    }
  }

  function addItem(ingredientId) {
    let index = version.items.findIndex((i) => i.ingredientId === ingredientId);
    if (index < 0) index = version.items.push({ ingredientId, grams: 0 }) - 1;
    else toast('Ingrediente già presente: modifica la sua quantità.');
    drawItems();
    const input = root.querySelectorAll('[data-grams]')[index];
    input.focus();
    input.select();
  }

  function moveStep(index, offset) {
    const [step] = version.steps.splice(index, 1);
    version.steps.splice(index + offset, 0, step);
    drawSteps(index + offset);
  }

  const actions = {
    'edit-recipe': () => recipeDialog({
      recipe, versionName: version.name,
      onSave(data, versionName) {
        Object.assign(recipe, data);
        version.name = versionName;
        drawHeader();
        updateSaveBar();
      },
    }),
    'new-version': () => quantitiesAreValid() && versionDialog({
      currentName: version.name,
      takenNames: siblings.map((v) => (v.id === version.id ? version.name : v.name)),
      async onSave(name) {
        const created = await resolvingConflicts((overwrite) => store.addVersion(
          { recipeId: recipe.id, name, items: version.items, steps: tidySteps() },
          { recipe, source: { ...savedVersion, name: version.name }, base, overwrite },
        ));
        clean = snapshot();
        navigate(`#/ricetta/${created.id}`);
        toast(`Versione «${name}» creata.`);
      },
    }),
    'edit-ingredient': (index) => {
      const ingredient = ingredientOf(version.items[index].ingredientId);
      ingredientDialog({
        ingredient,
        async onSave(data) {
          await resolvingConflicts((overwrite) => store.saveIngredient(data, { base: ingredient, overwrite }));
          drawItems();
          toast('Ingrediente salvato.');
        },
      });
    },
    'new-ingredient': () => ingredientDialog({
      async onSave(data) {
        const created = await store.saveIngredient(data);
        // Dopo la chiusura della finestra, così il cursore resta sulla quantità.
        setTimeout(() => addItem(created.id));
      },
    }),
    'remove-item': (index) => { version.items.splice(index, 1); drawItems(); },
    'add-step': () => drawSteps(version.steps.push({ order: version.steps.length + 1, description: '' }) - 1),
    'remove-step': (index) => { version.steps.splice(index, 1); drawSteps(); },
    'step-up': (index) => moveStep(index, -1),
    'step-down': (index) => moveStep(index, 1),
    async save() {
      if (!quantitiesAreValid()) return;
      const edited = { ...version, steps: tidySteps() };
      const content = (v) => JSON.stringify([v.items, v.steps]);
      if (content(edited) !== content(savedVersion)) edited.demo = false;
      if (await attempt(() => resolvingConflicts((overwrite) => store.saveRecipe(recipe, edited, { base, overwrite })))) {
        clean = snapshot();
        navigate(`#/ricetta/${version.id}`);
        toast('Ricetta salvata.');
      }
    },
    cancel() { clean = snapshot(); navigate(`#/ricetta/${version.id}`); },
    async 'delete-version'() {
      if (!confirm(`Eliminare la versione «${savedVersion.name}»? L’operazione non si può annullare.`)) return;
      if (await attempt(() => store.deleteVersion(version.id))) {
        clean = snapshot();
        navigate(`#/ricetta/${siblings.find((v) => v.id !== version.id).id}`);
      }
    },
    async 'delete-recipe'() {
      if (!confirm(`Eliminare la ricetta «${recipe.name}» con tutte le sue versioni? L’operazione non si può annullare.`)) return;
      if (await attempt(() => store.deleteRecipe(recipe.id))) {
        clean = snapshot();
        navigate('#/ricettario');
      }
    },
  };

  // ---- Avvio ----

  setHtml(root, html`<div class="detail">
    <div id="recipe-header"></div>
    <div class="columns">
      <section class="card panel"><h2>Ingredienti</h2><div id="items"></div></section>
      <section class="card panel"><h2>Bilanciamento</h2><div id="balance"></div></section>
      <section class="card panel"><h2>Procedimento</h2><div id="steps"></div></section>
    </div>
    <div class="danger-zone">
      ${siblings.length > 1 && html`<button type="button" class="link danger" data-action="delete-version">Elimina questa versione</button>`}
      <button type="button" class="link danger" data-action="delete-recipe">Elimina ricetta</button>
    </div>
    <div class="save-bar" hidden><span>Modifiche non salvate</span>
      <button type="button" class="button" data-action="cancel">Annulla</button>
      <button type="button" class="button primary" data-action="save">Salva</button></div>
  </div>`);

  const view = root.firstElementChild;
  view.addEventListener('click', (e) => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    actions[button.dataset.action](Number(button.closest('[data-index]')?.dataset.index));
    if (view.isConnected) updateSaveBar();
  });
  view.addEventListener('input', (e) => {
    const index = Number(e.target.closest('[data-index]')?.dataset.index);
    if (e.target.matches('[data-grams]')) {
      const grams = parseNumber(e.target.value, { thousands: true });
      version.items[index].grams = grams;
      e.target.setAttribute('aria-invalid', String(Number.isNaN(grams)));
      updateNumbers();
    } else if (e.target.matches('.steps textarea')) {
      version.steps[index].description = e.target.value;
      updateSaveBar();
    }
  });
  view.addEventListener('change', (e) => {
    if (e.target.id === 'new-ingredient' && e.target.value) addItem(e.target.value);
  });

  drawHeader();
  drawItems();
  drawSteps();
  return { isDirty };
}
