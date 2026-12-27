import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createSeed } from '../js/data/seed.js';
import { ConflictError, createStore } from '../js/data/store.js';
import { estimate } from '../js/domain/estimate.js';
import { parseLabel, toLines } from '../js/domain/label.js';
import { isValidDatabase } from '../js/domain/model.js';
import { decode, findBoxes, rotate, sample } from '../js/ocr/image.js';

const box = (text, x, y, width, height = 20, tilt = 0) => ({
  text, box: [[x, y + x * tilt], [x + width, y + (x + width) * tilt], [x + width, y + (x + width) * tilt + height], [x, y + x * tilt + height]],
});

test('etichetta: legge le voci e ignora porzione e percentuali', () => {
  const { values, energy, warnings } = parseLabel([
    'Ingredienti: zucchero 30%, sale', 'Valori nutrizionali medi per 100 g', 'Per porzione 20 g',
    'Energia 2252 kJ 450 kJ', '543 kcal 109 kcal 5%', 'Grassi / Fat 39 g 7,7 g 11%', 'di cui acidi grassi saturi 24 g 4,9 g',
    'Carboidrati 33 g 6,6 g', 'di cui zuccheri 29 g 5,7 g', 'Fibre 13 g 2,6 g', 'Proteine 8,4 g 1,7 g', 'Sale 0,02 g 0,00 g',
  ]);
  assert.deepEqual(values, { fats: 39, saturates: 24, carbs: 33, sugars: 29, fiber: 13, proteins: 8.4, salt: 0.02 });
  assert.equal(energy, 543);
  assert.deepEqual(warnings, []);
});

test('etichetta: più voci sulla stessa riga, nomi in più lingue, porzione prima dei 100 g', () => {
  assert.deepEqual(parseLabel(['Grassi 2,0 g - Di cui saturi 0,2 g - Carboidrati 2,6 g - di cui zuccheri 1,0 g', 'Proteine 1,1 g - Sale 1,50 g']).values,
    { fats: 2, saturates: 0.2, carbs: 2.6, sugars: 1, proteins: 1.1, salt: 1.5 });
  assert.equal(parseLabel(['carboidrati / carbohydrate /', 'hidratos de carbono 71,9 g', 'glucides']).values.carbs, 71.9);
  assert.equal(parseLabel(['Valori medi per porzione 30 g per 100 g', 'Grassi 3 g 10 g']).values.fats, 10);
});

test('etichetta: la «g» letta come 9 non cambia il valore, i 100 g restano 100', () => {
  assert.deepEqual(parseLabel(['Grassi 3,59', 'Carboidrati 100 g', 'di cui zuccheri 1009', 'Proteine 09', 'Sale 0,09']).values,
    { fats: 3.5, carbs: 100, sugars: 100, proteins: 0, salt: 0.09 });
});

test('etichetta: ciò che manca non viene inventato, ciò che non torna viene segnalato', () => {
  const partial = parseLabel(['Grassi', 'Carboidrati 44 g']);
  assert.deepEqual(partial.values, { carbs: 44 });
  assert.equal(parseLabel(['570 kcal', 'Grassi 3,9 g', 'Carboidrati 44 g', 'di cui zuccheri 42 g', 'Proteine 6,6 g']).warnings.length, 1);
  assert.equal(parseLabel(['Per 100 ml', 'Grassi 1 g', 'Carboidrati 3 g', 'zuccheri 5 g']).warnings.length, 2);
  assert.deepEqual(parseLabel([]).values, {});
});

test('etichetta: numeri sfalsati rispetto ai nomi', () => {
  const { values } = parseLabel(['Energia 2318 kJ', 'Grassi 557 kcal', 'di cui saturi 36 g', 'saturates 21 g',
    'Carboidrati 50 g', 'di cui zuccheri 44 g', 'Proteine 5,1 g']);
  assert.deepEqual(values, { fats: 36, saturates: 21, carbs: 50, sugars: 44, proteins: 5.1 });
});

test('foto storta: nomi e numeri restano sulla riga giusta', () => {
  const tilt = 0.08; // A destra i numeri sono più in basso di quasi una riga.
  assert.deepEqual(toLines([
    box('35 g', 300, 0, 40, 20, tilt), box('Grassi e altri', 0, 0, 120, 20, tilt), box('7 g', 400, 0, 40, 20, tilt),
    box('Carboidrati totali', 0, 26, 140, 20, tilt), box('44 g', 300, 26, 40, 20, tilt), box('9 g', 400, 26, 40, 20, tilt),
  ]), ['Grassi e altri 35 g 7 g', 'Carboidrati totali 44 g 9 g']);
  assert.deepEqual(toLines([]), []);
});

test('stime: la composizione arriva a 100 g e POD e PAC seguono il tipo di zuccheri', () => {
  const chocolate = { fats: 39, carbs: 33, sugars: 29, fiber: 13, proteins: 8.4, salt: 0.02, sugarType: 'saccarosio' };
  assert.deepEqual(estimate(chocolate), { otherSolids: 17.02, water: 6.58, pod: 29, pac: 29 });
  assert.deepEqual(estimate({ ...chocolate, sugarType: 'destrosio', fiber: NaN }), { otherSolids: 4.02, water: 19.58, pod: 20.3, pac: 55.1 });
  assert.equal(estimate({ ...chocolate, sugarType: 'glucosio' }).pac, 15.51);
  assert.deepEqual(estimate({ ...chocolate, sugarType: '' }).pod, null);
  assert.deepEqual(estimate({ fats: 1, carbs: NaN, sugars: NaN }), { otherSolids: null, water: null, pod: null, pac: null });
  assert.equal(estimate({ sugars: 0, sugarType: '' }).pod, 0);
});

test('gli ingredienti già salvati, senza dati dell’etichetta, restano validi', () => {
  const db = createSeed();
  assert.ok(db.ingredients.every((i) => i.label === undefined) && isValidDatabase(db));
  db.ingredients[0].label = { carbs: 4.8, fiber: null, salt: 0.1, sugarType: 'lattosio', estimated: ['pod'] };
  assert.ok(isValidDatabase(db));
  db.ingredients[0].label = { estimated: 'pod' };
  assert.ok(!isValidDatabase(db));
});

test('si eliminano solo gli ingredienti non usati nelle ricette', async () => {
  let data = null;
  const store = await createStore({ load: async () => data, save: async (db) => { data = structuredClone(db); }, setAside: async () => {} });
  const { id } = await store.saveIngredient({ ...store.ingredients()[0], id: undefined, name: 'Prova' });
  assert.deepEqual(store.usesOf('mango'), ['Mango']);
  await assert.rejects(store.deleteIngredient('mango'), ConflictError);
  await store.deleteIngredient(id);
  assert.ok(!store.ingredients().some((i) => i.id === id));
});

test('immagini: riquadri, ritaglio, rotazione e testo', () => {
  const map = new Float32Array(100 * 40);
  for (let y = 10; y < 16; y += 1) for (let x = 20; x < 60; x += 1) map[y * 100 + x] = 0.9;
  const [[topLeft, topRight, bottomRight], ...others] = findBoxes(map, 100, 40, [2, 2]);
  assert.equal(others.length, 0);
  assert.ok(topLeft[0] < 40 && topLeft[1] < 20 && topRight[0] > 120 && bottomRight[1] > 32);
  assert.deepEqual(findBoxes(new Float32Array(400), 20, 20), []);

  const image = { width: 2, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]) };
  const turned = rotate(image);
  assert.deepEqual([turned.width, turned.height, ...turned.data.slice(0, 4)], [1, 2, 255, 0, 0, 255]);
  // Canali blu, verde, rosso, da -1 a 1.
  assert.deepEqual([...sample(image, { origin: [0, 0], right: [2, 0], down: [0, 1] }, 2, 1)], [-1, 1, -1, -1, 1, -1]);

  const step = (i) => [0, 1, 2].map((n) => (n === i ? 1 : 0));
  assert.equal(decode([1, 1, 0, 1, 2].flatMap(step), ['', '3', '5']).text, '335');
});

test('i file del lettore ci sono tutti', () => {
  for (const name of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'trova-testo.onnx', 'leggi-testo.onnx', 'caratteri.json']) {
    assert.ok(existsSync(new URL(`../vendor/ocr/${name}`, import.meta.url)), name);
  }
});
