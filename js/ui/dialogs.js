import { RECIPE_CATEGORIES } from '../config/catalog.js';
import { ConflictError } from '../data/store.js';
import { html, setHtml } from './html.js';

const SAVE_ERROR = 'Non è stato possibile salvare: lo spazio del browser è pieno o bloccato.';
export const saveError = (error) => (error instanceof ConflictError ? error.message : SAVE_ERROR);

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
    toast(saveError(error));
    return false;
  }
}

/** Chiede conferma prima di sostituire gli stessi dati, cambiati in un'altra scheda. */
export async function resolvingConflicts(operation) {
  try {
    return await operation(false);
  } catch (error) {
    if (!(error instanceof ConflictError)
      || !confirm('Gli stessi dati sono stati cambiati anche in un’altra scheda. Vuoi sostituirli con le modifiche che vedi qui?')) throw error;
    return operation(true);
  }
}

/**
 * Apre una finestra con un modulo. `onSubmit(FormData, form)` restituisce
 * un messaggio d'errore da mostrare, oppure niente per chiudere.
 */
export function openForm({ title, body, submitLabel, onSubmit, onOpen, onClose }) {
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
  dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); });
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

export const field = (label, control, className = '') =>
  html`<label class="field ${className}"><span>${label}</span>${control}</label>`;

export const text = (data, name) => data.get(name).trim();
export const options = (list, selected) => list.map(({ id, label }) =>
  html`<option value="${id}" ${id === selected && html`selected`}>${label}</option>`);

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
      } catch (error) { return saveError(error); }
    },
  });
}

export function versionDialog({ currentName, takenNames, onSave }) {
  openForm({
    title: 'Nuova versione',
    submitLabel: 'Crea versione',
    body: html`
      <p class="muted">Parte da una copia di «${currentName}», con le modifiche che vedi ora. In «${currentName}» ingredienti e procedimento restano come all’ultimo salvataggio.</p>
      ${field('Nome della versione', html`<input name="name" maxlength="60" placeholder="Es. Meno dolce" autocomplete="off">`)}`,
    async onSubmit(data) {
      const name = text(data, 'name');
      if (!name) return 'Scrivi il nome della versione.';
      if (takenNames.some((n) => n.toLowerCase() === name.toLowerCase())) return 'Esiste già una versione con questo nome.';
      try { await onSave(name); } catch (error) { return saveError(error); }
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
