import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { STORAGE_KEY } from '../js/data/storage.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');

test('l’app è nella cartella principale e non ci sono altre app', () => {
  assert.ok(read('index.html').includes('js/main.js'));
  const others = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'index.html')));
  assert.deepEqual(others.map((d) => d.name), []);
});

test('la pagina usa percorsi relativi a file esistenti', () => {
  const links = [...read('index.html').matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]);
  assert.ok(links.length > 0);
  for (const link of links) {
    assert.ok(!/^(\/|https?:)/.test(link), link);
    assert.ok(existsSync(join(root, link)), link);
  }
});

test('la chiave dei dati salvati non cambia', () => assert.equal(STORAGE_KEY, 'gelato-assistant'));

test('i vecchi link /gelab/gelab/ aprono l’app e conservano la parte #/…', () => {
  const run = new Function('location', read('404.html').match(/<script>([\s\S]*?)<\/script>/)[1]);
  const open = (pathname) => {
    let target;
    run({ pathname, hash: '#/ricetta/1', replace: (url) => { target = url; } });
    return target;
  };
  assert.equal(open('/gelab/gelab/'), '/gelab/#/ricetta/1');
  assert.equal(open('/gelab/gelab'), '/gelab/#/ricetta/1');
  // Mai per le altre pagine: si rischierebbe un rinvio senza fine.
  assert.equal(open('/gelab/'), undefined);
  assert.equal(open('/gelab/altro'), undefined);
});
