import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const apps = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'index.html')))
  .map((d) => d.name);
const home = readFileSync(join(root, 'index.html'), 'utf8');

test('esiste almeno un’app', () => assert.ok(apps.length > 0));

for (const app of apps) {
  test(`${app}: compare nella pagina principale`, () => {
    assert.ok(home.includes(`href="${app}/"`));
  });
  test(`${app}: ha almeno un file di test`, () => {
    const folder = join(root, app, 'tests');
    assert.ok(existsSync(folder) && readdirSync(folder).some((f) => f.endsWith('.test.js')));
  });
}

test('la pagina principale non contiene link ad app inesistenti', () => {
  for (const [, app] of home.matchAll(/<a href="([^"]+)\/"/g)) assert.ok(apps.includes(app), app);
});
