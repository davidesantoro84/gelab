import {
  COMPOSITION_FIELDS, INGREDIENT_CATEGORIES, POWER_FIELDS, RECIPE_CATEGORIES,
} from '../config/catalog.js';
import { REPORT_MAX_LENGTH, reportUrl } from '../config/report.js';
import { formatValue, parseNumber, toInput } from './format.js';
import { html, setHtml } from './html.js';

let toastTimer;
export function toast(message) {
  const element = document.getElementById('toast');
  element.textContent = message;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('visible'), 4000);
}

/** Esegue un'operazione sui dati e segnala l'eventuale errore. Restituisce true se riuscita. */
export async function attempt(operation) {
  try {
    await operation();
    return true;
  } catch (error) {
    console.error(error);
    toast('Non è stato possibile salvare: lo spazio del browser è pieno o bloccato.');
    return false;
  }
}

/**
 * Apre una finestra con un modulo. `onSubmit(FormData, form)` restituisce
 * un messaggio d'errore da mostrare, oppure niente per chiudere.
 */
export function openForm({ title, body, submitLabel, onSubmit, onOpen }) {
  const dialog = document.createElement('dialog');
  setHtml(dialog, html`
    <form novalidate aria-labelledby="dialog-title">
      <h2 id="dialog-title">${title}</h2>
      ${body}
      <p class="error" role="alert" hidden></p>
      <div class="dialog-actions">
        <button type="button" class="button" data-close>${submitLabel ? 'Annulla' : 'Chiudi'}</button>
        ${submitLabel && html`<button class="button primary">${submitLabel}</button>`}
      </div>
    </form>`);
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const error = dialog.querySelector('.error');
  let busy = false;

  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const message = await onSubmit?.(new FormData(form), form);
    busy = false;
    if (message) {
      error.textContent = message;
      error.hidden = false;
    } else {
      dialog.close();
    }
  });
  dialog.showModal();
  onOpen?.(form, () => dialog.close());
}

const field = (label, control, className = '') =>
  html`<label class="field ${className}"><span>${label}</span>${control}</label>`;

const text = (data, name) => data.get(name).trim();
const options = (list, selected) => list.map(({ id, label }) =>
  html`<option value="${id}" ${id === selected && html`selected`}>${label}</option>`);

const SAVE_ERROR = 'Non è stato possibile salvare: lo spazio del browser è pieno o bloccato.';

export function recipeDialog({ recipe, versionName, onSave }) {
  openForm({
    title: recipe ? 'Modifica dati ricetta' : 'Nuova ricetta',
    submitLabel: recipe ? 'Applica' : 'Crea ricetta',
    body: html`
      ${field('Nome', html`<input name="name" value="${recipe?.name}" maxlength="80" autocomplete="off">`)}
      ${field('Categoria', html`<select name="category">${options(RECIPE_CATEGORIES, recipe?.category)}</select>`)}
      ${field('Descrizione', html`<textarea name="description" rows="3" maxlength="500">${recipe?.description}</textarea>`)}
      ${versionName !== undefined && field('Nome di questa versione',
        html`<input name="version" value="${versionName}" maxlength="60" autocomplete="off">`)}`,
    async onSubmit(data) {
      if (!text(data, 'name')) return 'Scrivi il nome della ricetta.';
      if (data.has('version') && !text(data, 'version')) return 'Scrivi il nome della versione.';
      try {
        await onSave({
          name: text(data, 'name'), category: data.get('category'), description: text(data, 'description'),
        }, data.has('version') ? text(data, 'version') : undefined);
      } catch { return SAVE_ERROR; }
    },
  });
}

export function versionDialog({ currentName, takenNames, onSave }) {
  openForm({
    title: 'Nuova versione',
    submitLabel: 'Crea versione',
    body: html`
      <p class="muted">Parte da una copia di «${currentName}», con le modifiche che vedi ora. La versione «${currentName}» resta com’era all’ultimo salvataggio.</p>
      ${field('Nome della versione', html`<input name="name" maxlength="60" placeholder="Es. Meno dolce" autocomplete="off">`)}`,
    async onSubmit(data) {
      const name = text(data, 'name');
      if (!name) return 'Scrivi il nome della versione.';
      if (takenNames.some((n) => n.toLowerCase() === name.toLowerCase())) return 'Esiste già una versione con questo nome.';
      try { await onSave(name); } catch { return SAVE_ERROR; }
    },
  });
}

export function ingredientDialog({ ingredient, onSave }) {
  const numeric = (f) => field(f.label,
    html`<input name="${f.id}" inputmode="decimal" autocomplete="off" value="${ingredient ? toInput(ingredient[f.id]) : '0'}">`);
  const categories = INGREDIENT_CATEGORIES.map((c) => ({ id: c, label: c }));

  openForm({
    title: ingredient ? 'Dati ingrediente' : 'Nuovo ingrediente',
    submitLabel: 'Salva ingrediente',
    body: html`
      ${ingredient && html`<p class="muted">Le modifiche valgono per tutte le ricette che usano questo ingrediente.${ingredient.demo && ' I valori attuali sono dimostrativi: sostituiscili con quelli della scheda tecnica.'}</p>`}
      ${field('Nome', html`<input name="name" value="${ingredient?.name}" maxlength="80" autocomplete="off">`)}
      ${field('Categoria', html`<select name="category">${options(categories, ingredient?.category)}</select>`)}
      <fieldset><legend>Composizione, in grammi per 100 g</legend>
        <div class="field-grid">${COMPOSITION_FIELDS.map(numeric)}</div>
        <p class="sum" aria-live="polite"></p>
      </fieldset>
      <fieldset><legend>Potere dolcificante e anticongelante, per 100 g</legend>
        <div class="field-grid">${POWER_FIELDS.map(numeric)}</div>
        <p class="muted small">Scala usata nei dati dimostrativi: saccarosio = 100.</p>
      </fieldset>`,
    onOpen(form) {
      const showSum = () => {
        const sum = COMPOSITION_FIELDS.reduce((s, f) => s + (parseNumber(form.elements[f.id].value) || 0), 0);
        const complete = Math.abs(sum - 100) < 0.05;
        const line = form.querySelector('.sum');
        line.textContent = `Somma: ${formatValue(sum, 'g')}${complete ? '' : ' – dovrebbe essere 100 g'}`;
        line.classList.toggle('warning', !complete);
      };
      form.addEventListener('input', showSum);
      showSum();
    },
    async onSubmit(data, form) {
      if (!text(data, 'name')) return 'Scrivi il nome dell’ingrediente.';
      const entry = { id: ingredient?.id, name: text(data, 'name'), category: data.get('category') };
      for (const f of [...COMPOSITION_FIELDS, ...POWER_FIELDS]) {
        entry[f.id] = parseNumber(data.get(f.id));
        if (Number.isNaN(entry[f.id])) {
          form.elements[f.id].focus();
          return `Controlla il valore di «${f.label}»: serve un numero, per esempio 12,5.`;
        }
      }
      if (COMPOSITION_FIELDS.reduce((s, f) => s + entry[f.id], 0) > 100.5) {
        return 'La composizione supera 100 g: controlla i valori.';
      }
      try { await onSave(entry); } catch { return SAVE_ERROR; }
    },
  });
}

export function reportDialog() {
  openForm({
    title: 'Segnala un problema',
    submitLabel: 'Apri Claude Code',
    body: html`
      ${field('Che cosa non va?', html`<textarea name="report" rows="5" maxlength="${REPORT_MAX_LENGTH}" placeholder="Es. Nel calcolatore il totale non si aggiorna"></textarea>`)}
      <p class="muted small">Si apre una nuova sessione di Claude Code con il messaggio già pronto: controllalo e invialo.</p>`,
    onSubmit(data, form) {
      if (!text(data, 'report')) {
        form.elements.report.focus();
        return 'Scrivi che cosa non va.';
      }
      const page = window.open(reportUrl(data.get('report')), '_blank');
      if (!page) return 'Il browser ha bloccato l’apertura di Claude Code. Consenti le finestre a comparsa e riprova.';
      page.opener = null;
    },
  });
}

export function dataDialog({ store, beforeImport, onImported }) {
  openForm({
    title: 'Copia dei dati',
    body: html`
      <p>Le ricette sono salvate solo in questo browser, su questo dispositivo. Scarica ogni tanto una copia, per sicurezza o per portarle su un altro dispositivo.</p>
      <div class="stack">
        <button type="button" class="button primary" data-export>Scarica una copia</button>
        <label class="button file-button">Carica una copia
          <input type="file" accept=".json,application/json"></label>
      </div>
      <p class="muted small">Caricare una copia sostituisce tutte le ricette e gli ingredienti presenti qui.</p>`,
    onOpen(form, close) {
      form.querySelector('[data-export]').addEventListener('click', () => {
        const url = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `gelato-assistant-${new Date().toLocaleDateString('sv')}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      });
      form.querySelector('input[type=file]').addEventListener('change', async (event) => {
        const input = event.target;
        const [file] = input.files;
        if (!file || !beforeImport()) { input.value = ''; return; }
        try {
          await store.importData(await file.text());
          close();
          onImported();
        } catch (error) {
          const line = form.querySelector('.error');
          line.textContent = error.message;
          line.hidden = false;
          input.value = '';
        }
      });
    },
  });
}
