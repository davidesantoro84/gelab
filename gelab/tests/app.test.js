import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBalance, resolveItems, scaleItems, totalGrams } from '../js/domain/calculations.js';
import { isValidDatabase } from '../js/domain/model.js';
import { reportUrl } from '../js/config/report.js';
import { createSeed } from '../js/data/seed.js';
import { STORAGE_KEY } from '../js/data/storage.js';
import { createStore } from '../js/data/store.js';
import { formatGrams, parseNumber } from '../js/ui/format.js';
import { html } from '../js/ui/html.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const valueOf = (balance, id) => balance.find((p) => p.id === id).value;

const memoryAdapter = (data = null) => ({
  data, aside: null, fail: false,
  async load() { return structuredClone(this.data); },
  async save(db) { if (this.fail) throw new Error('pieno'); this.data = structuredClone(db); },
  async setAside() { this.aside = this.data; },
});

test('la chiave di salvataggio non cambia: i dati degli utenti dipendono da questa', () => {
  assert.equal(STORAGE_KEY, 'gelato-assistant');
});

test('i dati dimostrativi sono coerenti', () => {
  const db = createSeed();
  assert.ok(isValidDatabase(db));
  for (const i of db.ingredients) near(i.sugars + i.fats + i.proteins + i.otherSolids + i.water, 100);
  for (const v of db.versions) assert.equal(totalGrams(v.items), 5000, v.id);
});

test('bilanciamento: caso calcolato a mano', () => {
  const { ingredients } = createSeed();
  const items = [{ ingredientId: 'acqua', grams: 700 }, { ingredientId: 'saccarosio', grams: 200 }, { ingredientId: 'destrosio', grams: 100 }];
  const b = calculateBalance(resolveItems(items, ingredients));
  near(valueOf(b, 'sugars'), 29.2);
  near(valueOf(b, 'pod'), 26.4);
  near(valueOf(b, 'pac'), 37.5);
  near(valueOf(b, 'solids'), 29.2);
  near(valueOf(b, 'water'), 70.8);
  near(b.find((p) => p.id === 'sugars').grams, 292);
});

test('coefficienti e formule sono sostituibili', () => {
  const items = [{ ingredient: { sugars: 50 }, grams: 100 }];
  const b = calculateBalance(items, [
    { id: 'a', unit: '', terms: { sugars: 2 } },
    { id: 'b', unit: '', compute: ({ total }) => total / 10 },
  ]);
  near(valueOf(b, 'a'), 100);
  near(valueOf(b, 'b'), 10);
});

test('ricetta vuota: nessuna divisione per zero', () => {
  assert.ok(calculateBalance([]).every((p) => p.value === null && p.grams === null));
  assert.equal(scaleItems([], 1000), null);
  assert.equal(scaleItems([{ grams: 10 }], NaN), null);
});

test('da 5 kg a 3 e 10 kg mantiene le proporzioni', () => {
  const { ingredients, versions } = createSeed();
  const before = calculateBalance(resolveItems(versions[0].items, ingredients));
  for (const target of [3000, 10000]) {
    const scaled = scaleItems(versions[0].items, target);
    near(totalGrams(scaled), target);
    near(scaled[0].grams, (3100 * target) / 5000);
    calculateBalance(resolveItems(scaled, ingredients)).forEach((p, i) => near(p.value, before[i].value));
  }
});

test('numeri in formato italiano', () => {
  assert.equal(parseNumber('12,5'), 12.5);
  assert.equal(parseNumber('1.250,5'), 1250.5);
  assert.equal(parseNumber('1.250', { thousands: true }), 1250);
  assert.equal(parseNumber('1.250'), 1.25);
  assert.equal(parseNumber('0.125', { thousands: true }), 0.125);
  for (const bad of ['', 'abc', '-5', '1,2,3', ',', '1e3', 'Infinity']) assert.ok(Number.isNaN(parseNumber(bad)), bad);
  assert.equal(formatGrams(1250), '1.250 g');
});

test('le versioni sono indipendenti e i dati restano salvati', async () => {
  const adapter = memoryAdapter();
  const store = await createStore(adapter);
  const original = store.version('bianca-standard');
  const copy = await store.addVersion({ ...original, name: 'Prova' });
  copy.items[0].grams = 1;
  await store.saveRecipe(store.recipe('base-bianca'), copy);
  assert.equal(store.version('bianca-standard').items[0].grams, 3100);
  const reopened = await createStore(adapter);
  assert.equal(reopened.version(copy.id).items[0].grams, 1);
  assert.equal(reopened.versionsOf('base-bianca').length, 3);
});

test('un salvataggio fallito non altera i dati', async () => {
  const adapter = memoryAdapter();
  const store = await createStore(adapter);
  adapter.fail = true;
  await assert.rejects(store.deleteRecipe('mango'));
  assert.ok(store.recipe('mango'));
});

test('importazione: rifiuta file non validi, accetta la propria copia', async () => {
  const store = await createStore(memoryAdapter());
  const backup = store.exportData();
  await store.deleteRecipe('mango');
  const broken = JSON.parse(backup);
  broken.versions[0].items[0].ingredientId = 'inesistente';
  await assert.rejects(store.importData('non json'));
  await assert.rejects(store.importData(JSON.stringify(broken)));
  assert.equal(store.recipe('mango'), undefined);
  await store.importData(backup);
  assert.ok(store.recipe('mango'));
});

test('dati illeggibili vengono messi da parte', async () => {
  const adapter = memoryAdapter({ unreadable: true });
  const store = await createStore(adapter);
  assert.ok(store.recovered && adapter.aside);
});

test('il testo inserito non diventa HTML', () => {
  assert.equal(String(html`<b>${'<img src=x onerror="1">'}</b>`), '<b>&lt;img src=x onerror=&quot;1&quot;&gt;</b>');
});

test('segnalazione: il link apre Claude Code su questo repository con testo e istruzioni', () => {
  const report = 'Totale errato: 50% + 1 & "più" #2?\nSeconda riga è 🍦';
  const link = reportUrl(`  ${report}  `);
  const url = new URL(link);
  assert.equal(url.origin + url.pathname, 'https://claude.ai/code/new');
  assert.deepEqual([...url.searchParams.keys()], ['repo', 'q']);
  assert.equal(url.searchParams.get('repo'), 'davidesantoro84/app');
  assert.ok(!link.includes('+'));
  const message = url.searchParams.get('q');
  assert.ok(message.includes(`\n\n${report}\n\n`));
  const steps = ['gelab/', 'npm test', 'su main', 'https://davidesantoro84.github.io/app/gelab/', 'notifica push'];
  const positions = steps.map((s) => message.indexOf(s, message.indexOf('---')));
  assert.ok(positions.every((p, i) => p > (positions[i - 1] ?? 0)), String(positions));
});
