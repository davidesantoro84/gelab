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
const readme = readFileSync(join(root, 'README.md'), 'utf8');

test('esiste almeno un’app', () => assert.ok(apps.length > 0));

for (const app of apps) {
  test(`${app}: il suo link diretto è nel README`, () => {
    assert.ok(readme.includes(`https://davidesantoro84.github.io/app/${app}/`));
  });
  test(`${app}: ha un README e almeno un file di test`, () => {
    const folder = join(root, app, 'tests');
    assert.ok(existsSync(join(root, app, 'README.md')));
    assert.ok(existsSync(folder) && readdirSync(folder).some((f) => f.endsWith('.test.js')));
  });
}

test('la pagina iniziale rinvia i vecchi link a gelab e conserva la parte #/…', () => {
  assert.ok(apps.includes('gelab'));
  const script = home.match(/<script>([\s\S]*?)<\/script>/)[1];
  let target;
  new Function('location', script)({ hash: '#/ricetta/1', replace: (url) => { target = url; } });
  assert.equal(target, 'gelab/#/ricetta/1');
});
