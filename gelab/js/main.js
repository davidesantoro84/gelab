import { localStorageAdapter } from './data/storage.js';
import { createStore } from './data/store.js';
import { dataDialog, reportDialog, toast } from './ui/dialogs.js';
import { html, setHtml } from './ui/html.js';
import { calculatorView } from './ui/views/calculator.js';
import { detailView } from './ui/views/detail.js';
import { recipesView } from './ui/views/recipes.js';

const SECTIONS = [
  { id: 'ricettario', label: 'Ricettario', view: recipesView, icon: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6' },
  { id: 'ricetta', label: 'Dettaglio ricetta', view: detailView, icon: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1' },
  { id: 'calcolatore', label: 'Calcolatore', view: calculatorView, icon: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01' },
];
const LEAVE_MESSAGE = 'Ci sono modifiche non salvate. Vuoi continuare e perderle?';

const root = document.getElementById('view');
let store;
let currentView = null;
let currentHash = '';
let lastVersionId = null;

const canLeave = () => !currentView?.isDirty() || confirm(LEAVE_MESSAGE);

function readRoute() {
  const [, section, id = ''] = location.hash.split('/');
  let versionId;
  try { versionId = decodeURIComponent(id); } catch { versionId = ''; }
  return { section: SECTIONS.find((s) => s.id === section) ?? SECTIONS[0], versionId };
}

function draw() {
  const { section, versionId } = readRoute();
  // Senza indicazioni si riapre l'ultima ricetta vista, altrimenti la prima.
  const id = [versionId, lastVersionId].find((v) => v && store.version(v))
    ?? store.versionsOf(store.recipes()[0]?.id)[0]?.id;
  if (section.id !== 'ricettario') lastVersionId = id;

  setHtml(document.getElementById('nav'), SECTIONS.map((s) => html`
    <a class="nav-item" href="#/${s.id}" ${s === section && html`aria-current="page"`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${s.icon}"/></svg><span>${s.label}</span></a>`));
  document.title = `${section.label} – Gelato Assistant`;
  currentView = section.view(root, { store, navigate, versionId: id }) ?? null;
}

function navigate(hash) {
  if (location.hash === hash) draw();
  else location.hash = hash;
}

function onHashChange() {
  if (location.hash === currentHash) return;
  if (!canLeave()) {
    history.replaceState(null, '', currentHash || '#/ricettario');
    return;
  }
  currentHash = location.hash;
  draw();
  window.scrollTo(0, 0);
  root.focus({ preventScroll: true });
}

async function start() {
  // Prima di tutto il resto: si può segnalare anche se i dati non si caricano.
  document.getElementById('report-button').addEventListener('click', reportDialog);
  try {
    store = await createStore(localStorageAdapter);
  } catch (error) {
    console.error(error);
    setHtml(root, html`<h1>Dati non disponibili</h1><p>Il browser impedisce di salvare i dati. Prova a uscire dalla navigazione privata o ad attivare i dati dei siti, poi ricarica la pagina.</p>`);
    return;
  }
  // Chiede al browser di non cancellare i dati per liberare spazio.
  navigator.storage?.persist?.().catch(() => {});

  currentHash = location.hash;
  draw();
  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('beforeunload', (e) => { if (currentView?.isDirty()) e.preventDefault(); });
  localStorageAdapter.onExternalChange(async () => {
    if (currentView?.isDirty()) {
      toast('I dati sono cambiati in un’altra scheda. Salva o annulla, poi ricarica la pagina.');
      return;
    }
    await store.reload();
    draw();
  });
  document.getElementById('data-button').addEventListener('click', () => dataDialog({
    store,
    beforeImport: () => confirm('Sostituire tutte le ricette e gli ingredienti presenti su questo dispositivo?'),
    onImported() { currentView = null; navigate('#/ricettario'); toast('Copia caricata.'); },
  }));
  if (store.recovered) toast('I dati salvati non erano leggibili: sono stati messi da parte e sono tornate le ricette demo.');
}

start();
