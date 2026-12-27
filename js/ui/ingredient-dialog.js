import {
  COMPOSITION_FIELDS, INGREDIENT_CATEGORIES, LABEL_FIELDS, POWER_FIELDS,
} from '../config/catalog.js';
import { SUGAR_TYPES, USUAL_SUGAR } from '../config/sugars.js';
import { estimate, waterFrom } from '../domain/estimate.js';
import { checkLabel, parseLabel, toLines } from '../domain/label.js';
import { closeReader, readPhoto, ReaderError } from '../ocr/reader.js';
import { field, openForm, options, saveError, text } from './dialogs.js';
import { formatValue, parseNumber, toInput } from './format.js';
import { html, setHtml } from './html.js';

const FIELDS = [...COMPOSITION_FIELDS, ...LABEL_FIELDS, ...POWER_FIELDS];
const byId = (id) => FIELDS.find((f) => f.id === id);
const FROM_LABEL = ['fats', 'carbs', 'sugars', 'fiber', 'proteins', 'salt'];
const ESTIMATED = ['otherSolids', 'water', 'pod', 'pac'];
const OPTIONAL = ['carbs', 'fiber', 'salt'];

/** Scheda dell'ingrediente: si compila a mano o con la foto dell'etichetta. */
export function ingredientDialog({ ingredient, onSave }) {
  const label = ingredient?.label ?? {};
  // I valori scritti a mano non si toccano; quelli stimati seguono gli altri campi.
  const automatic = new Set(!ingredient || ingredient.demo ? ESTIMATED : label.estimated ?? []);
  let sugarTypeChosen = Boolean(label.sugarType);
  const demoValues = new Set(ingredient?.demo ? ESTIMATED : []); // Dimostrativi, non ancora sostituiti.
  let photoLabel = null; // Dati letti dall'ultima foto: servono per i controlli.
  let preview = null;

  const numeric = (id) => field(html`${byId(id).label}<em class="state" data-state="${id}"></em>`,
    html`<input name="${id}" inputmode="decimal" autocomplete="off" value="${toInput(ingredient?.[id] ?? label[id])}">`);
  const categories = INGREDIENT_CATEGORIES.map((c) => ({ id: c, label: c }));

  openForm({
    title: ingredient ? 'Dati ingrediente' : 'Nuovo ingrediente',
    submitLabel: 'Salva ingrediente',
    body: html`
      ${ingredient && html`<p class="muted">Le modifiche valgono per tutte le ricette che usano questo ingrediente.${ingredient.demo && ' I valori attuali sono dimostrativi: sostituiscili con quelli dell’etichetta.'}</p>`}
      <div class="photo">
        <img alt="Foto dell’etichetta" hidden>
        <label class="button primary file-button"><span data-photo-label>Fotografa l’etichetta</span>
          <input type="file" accept="image/*" data-photo></label>
        <progress max="1" hidden></progress>
        <p class="small muted" role="status">Inquadra da vicino e dritta la tabella dei valori nutrizionali. La foto resta sul tuo dispositivo.</p>
      </div>
      ${field('Nome', html`<input name="name" value="${ingredient?.name}" maxlength="80" autocomplete="off">`)}
      ${field('Categoria', html`<select name="category">
        ${!ingredient && html`<option value="">Scegli…</option>`}${options(categories, ingredient?.category)}</select>`)}
      <fieldset><legend>Dall’etichetta, in grammi per 100 g</legend>
        <div class="field-grid">${FROM_LABEL.map(numeric)}</div>
        ${field('Tipo di zuccheri', html`<select name="sugarType">
          <option value="">Non indicato</option>${options(SUGAR_TYPES, label.sugarType)}</select>`)}
      </fieldset>
      <ul class="warnings" aria-live="polite" hidden></ul>
      <fieldset><legend>Calcolati dall’app, per 100 g</legend>
        <div class="field-grid">${ESTIMATED.map(numeric)}</div>
        <p class="sum" aria-live="polite"></p>
        <p class="muted small">Le etichette non riportano questi valori: l’app li stima. Se hai la scheda tecnica, scrivi quelli veri. Per tornare alla stima svuota il campo.</p>
      </fieldset>`,

    onOpen(form) {
      const input = (id) => form.elements[id];
      const values = () => Object.fromEntries(FIELDS.map(({ id }) => [id, parseNumber(input(id).value)]));
      const write = (id, value) => { input(id).value = toInput(value); };
      const setState = (id, message, warning = false) => {
        const element = form.querySelector(`[data-state="${id}"]`);
        element.textContent = message;
        element.classList.toggle('warning', warning);
      };

      /** Aggiorna le stime, lasciando com'è il campo in cui si sta scrivendo. */
      function recalculate(editing) {
        const current = { ...values(), sugarType: input('sugarType').value };
        const estimates = estimate(current);
        for (const id of ESTIMATED) {
          if (!automatic.has(id) || id === editing) continue;
          // L'acqua tiene conto degli altri solidi scritti a mano.
          const value = id === 'water' ? waterFrom({ ...current, otherSolids: parseNumber(input('otherSolids').value) }) : estimates[id];
          // Un valore dimostrativo resta finché non ci sono i dati per sostituirlo.
          if (value === null && demoValues.has(id)) continue;
          demoValues.delete(id);
          write(id, value);
        }
        refresh();
      }

      function refresh() {
        const current = values();
        for (const id of ESTIMATED) {
          const empty = !input(id).value.trim();
          if (empty) setState(id, 'Manca', Boolean(photoLabel));
          else setState(id, demoValues.has(id) ? 'Demo' : automatic.has(id) ? 'Stimato' : '');
        }
        const sum = COMPOSITION_FIELDS.reduce((s, f) => s + (current[f.id] || 0), 0);
        const complete = Math.abs(sum - 100) < 0.05;
        const line = form.querySelector('.sum');
        line.textContent = `Zuccheri, grassi, proteine, altri solidi e acqua: ${formatValue(sum, 'g')}${complete ? '' : ' – dovrebbero fare 100 g'}`;
        line.classList.toggle('warning', !complete && COMPOSITION_FIELDS.every((f) => Number.isFinite(current[f.id])));

        const warnings = checkLabel({ energy: photoLabel?.energy, per100ml: photoLabel?.per100ml, values: { ...photoLabel?.values, ...current } });
        const list = form.querySelector('.warnings');
        list.hidden = !warnings.length;
        setHtml(list, warnings.map((w) => html`<li>${w}</li>`));
      }

      function suggestSugar() {
        if (!sugarTypeChosen) input('sugarType').value = USUAL_SUGAR[input('category').value] ?? '';
      }

      function apply(found) {
        photoLabel = found;
        demoValues.clear();
        for (const id of ESTIMATED) { automatic.add(id); write(id, null); }
        for (const id of FROM_LABEL) {
          const read = id in found.values;
          write(id, found.values[id]);
          setState(id, read ? 'Letto' : id === 'fiber' ? 'Non trovate' : 'Non letto', !read && id !== 'fiber');
        }
        suggestSugar();
        recalculate();
      }

      async function onPhoto(file) {
        const status = form.querySelector('.photo [role=status]');
        const progress = form.querySelector('.photo progress');
        const image = form.querySelector('.photo img');
        const submit = form.querySelector('.button.primary:not(label)');
        if (preview) URL.revokeObjectURL(preview);
        preview = URL.createObjectURL(file);
        image.src = preview;
        image.hidden = false;
        progress.hidden = false;
        submit.disabled = true;
        form.querySelector('[data-photo]').disabled = true;
        try {
          const boxes = await readPhoto(file, (value) => {
            if (value === null) progress.removeAttribute('value');
            else progress.value = value;
            status.textContent = value === null
              ? 'Preparo la lettura. La prima volta ci vuole un po’ di più…' : 'Leggo l’etichetta…';
          });
          const found = parseLabel(toLines(boxes));
          if (Object.keys(found.values).length < 2) {
            status.textContent = 'Non ho trovato la tabella dei valori nutrizionali. Riprova più da vicino, con buona luce, oppure scrivi i valori a mano.';
          } else {
            apply(found);
            status.textContent = 'Ho compilato i campi qui sotto. Confronta ogni numero con l’etichetta prima di salvare.';
          }
        } catch (error) {
          if (!(error instanceof ReaderError)) console.error(error);
          status.textContent = error instanceof ReaderError ? error.message : 'La lettura non è riuscita: scrivi i valori a mano.';
        } finally {
          progress.hidden = true;
          submit.disabled = false;
          form.querySelector('[data-photo]').disabled = false;
          form.querySelector('[data-photo-label]').textContent = 'Rifai la foto';
        }
      }

      form.querySelector('[data-photo]').addEventListener('change', (event) => {
        const [file] = event.target.files;
        event.target.value = '';
        if (file) onPhoto(file);
      });
      form.addEventListener('input', ({ target }) => {
        if (target.name === 'sugarType') sugarTypeChosen = true;
        if (target.name === 'category') suggestSugar();
        if (ESTIMATED.includes(target.name)) {
          automatic[target.value.trim() ? 'delete' : 'add'](target.name);
          demoValues.delete(target.name);
        }
        if (FROM_LABEL.includes(target.name)) {
          setState(target.name, '');
          suggestSugar();
        }
        if (target.name !== 'name' && target.name) recalculate(target.name);
      });
      // Un campo stimato lasciato vuoto riprende la stima quando si passa oltre.
      form.addEventListener('change', ({ target }) => { if (ESTIMATED.includes(target.name)) recalculate(); });

      if (ingredient?.demo) for (const id of FROM_LABEL) if (input(id).value) setState(id, 'Demo');
      refresh();
    },

    async onSubmit(data, form) {
      if (!text(data, 'name')) return 'Scrivi il nome dell’ingrediente.';
      if (!data.get('category')) return 'Scegli la categoria.';
      const entry = { id: ingredient?.id, name: text(data, 'name'), category: data.get('category') };
      const extra = {};
      for (const f of FIELDS) {
        const written = data.get(f.id).trim();
        const optional = OPTIONAL.includes(f.id);
        const value = parseNumber(written);
        if (Number.isNaN(value) && (written || !optional)) {
          form.elements[f.id].focus();
          if (written) return `Controlla il valore di «${f.label}»: serve un numero, per esempio 12,5.`;
          if (f.id === 'pod' || f.id === 'pac') return 'Scegli il tipo di zuccheri per stimare POD e PAC, oppure scrivili a mano.';
          if (f.id === 'otherSolids') return 'Scrivi i carboidrati per stimare gli altri solidi, oppure scrivi gli altri solidi a mano.';
          return `Manca il valore di «${f.label}»: se non ce ne sono, scrivi 0.`;
        }
        if (optional) extra[f.id] = written ? value : null;
        else entry[f.id] = value;
      }
      if (COMPOSITION_FIELDS.reduce((s, f) => s + entry[f.id], 0) > 100.5) {
        return 'La composizione supera 100 g: controlla i valori.';
      }
      entry.label = { ...extra, sugarType: data.get('sugarType'), estimated: ESTIMATED.filter((id) => automatic.has(id)) };
      try { await onSave(entry); } catch (error) { return saveError(error); }
    },

    onClose() {
      closeReader();
      if (preview) URL.revokeObjectURL(preview);
    },
  });
}
