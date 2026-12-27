// DATI DIMOSTRATIVI: valori indicativi inseriti solo per provare l'applicazione.
// Non sono ricette professionali validate né dati di scheda tecnica.
import { SCHEMA_VERSION, toSteps } from '../domain/model.js';

const ingredient = (id, name, category, [sugars, fats, proteins, otherSolids, water], pod, pac) =>
  ({ id, name, category, sugars, fats, proteins, otherSolids, water, pod, pac, demo: true });

const ingredients = [
  //                                                       zucc. grassi prot. altri acqua   POD  PAC
  ingredient('latte', 'Latte intero', 'Latticini',         [4.8, 3.5, 3.3, 0.7, 87.7],      0.8, 4.8),
  ingredient('panna', 'Panna 35%', 'Latticini',            [3.2, 35, 2.2, 0.5, 59.1],       0.5, 3.2),
  ingredient('lmp', 'Latte magro in polvere', 'Latticini', [52, 1, 35, 8, 4],               8.3, 52),
  ingredient('saccarosio', 'Saccarosio', 'Zuccheri',       [100, 0, 0, 0, 0],               100, 100),
  ingredient('destrosio', 'Destrosio', 'Zuccheri',         [92, 0, 0, 0, 8],                64, 175),
  ingredient('glucosio', 'Glucosio disidratato', 'Zuccheri', [96, 0, 0, 0, 4],              23, 45),
  ingredient('fragole', 'Fragole', 'Frutta',               [6, 0.4, 0.8, 2.3, 90.5],        7, 11),
  ingredient('mango', 'Polpa di mango', 'Frutta',          [14, 0.4, 0.8, 2.3, 82.5],       16, 22),
  ingredient('limone', 'Succo di limone', 'Frutta',        [2.5, 0, 0.4, 6.5, 90.6],        3, 4.5),
  ingredient('acqua', 'Acqua', 'Liquidi',                  [0, 0, 0, 0, 100],               0, 0),
  ingredient('caffe', 'Caffè espresso', 'Liquidi',         [0, 0, 0, 2, 98],                0, 0),
  ingredient('neutro', 'Neutro', 'Addensanti',             [0, 0, 0, 90, 10],               0, 0),
];

const recipes = [
  { id: 'base-bianca', name: 'Base bianca', category: 'base-bianca', description: 'Base al latte e panna, da usare per i gusti alla crema.' },
  { id: 'fragola', name: 'Fragola', category: 'base-frutta', description: 'Base frutta all’acqua con fragole.' },
  { id: 'mango', name: 'Mango', category: 'base-frutta', description: 'Base frutta all’acqua con polpa di mango.' },
  { id: 'granita-limone', name: 'Granita al limone', category: 'granita', description: 'Granita con succo di limone.' },
  { id: 'granita-caffe', name: 'Granita al caffè', category: 'granita', description: 'Granita con caffè espresso.' },
];

const version = (id, recipeId, name, quantities, steps) => ({
  id, recipeId, name, demo: true,
  items: Object.entries(quantities).map(([ingredientId, grams]) => ({ ingredientId, grams })),
  steps: toSteps(steps),
});

const milkSteps = [
  'Pesare tutti gli ingredienti.',
  'Miscelare a secco zuccheri, latte in polvere e neutro.',
  'Scaldare latte e panna, poi unire le polveri mescolando.',
  'Pastorizzare secondo la procedura del proprio laboratorio.',
  'Raffreddare rapidamente e lasciare maturare in frigorifero.',
  'Mantecare e conservare alla temperatura adatta.',
];
const fruitSteps = [
  'Pesare tutti gli ingredienti e preparare la frutta.',
  'Miscelare a secco zuccheri e neutro.',
  'Sciogliere le polveri nell’acqua, scaldando e mescolando.',
  'Raffreddare lo sciroppo.',
  'Unire la frutta e frullare fino a ottenere una miscela omogenea.',
  'Mantecare.',
];
const granitaSteps = (flavour) => [
  'Pesare tutti gli ingredienti.',
  'Sciogliere gli zuccheri nell’acqua.',
  `Unire ${flavour} allo sciroppo freddo e mescolare.`,
  'Versare nel granitore o congelare mescolando a intervalli regolari.',
];

const versions = [
  version('bianca-standard', 'base-bianca', 'Standard',
    { latte: 3100, panna: 700, lmp: 220, saccarosio: 720, destrosio: 140, glucosio: 100, neutro: 20 }, milkSteps),
  version('bianca-meno-dolce', 'base-bianca', 'Meno dolce',
    { latte: 3120, panna: 700, lmp: 220, saccarosio: 540, destrosio: 140, glucosio: 260, neutro: 20 }, milkSteps),
  version('fragola-standard', 'fragola', 'Standard',
    { fragole: 2500, acqua: 1100, saccarosio: 900, destrosio: 250, glucosio: 230, neutro: 20 }, fruitSteps),
  version('mango-standard', 'mango', 'Standard',
    { mango: 2250, acqua: 1500, saccarosio: 700, destrosio: 250, glucosio: 280, neutro: 20 }, fruitSteps),
  version('limone-standard', 'granita-limone', 'Standard',
    { limone: 900, acqua: 3200, saccarosio: 900 }, granitaSteps('il succo di limone')),
  version('limone-meno-dolce', 'granita-limone', 'Meno dolce',
    { limone: 900, acqua: 3350, saccarosio: 650, destrosio: 100 }, granitaSteps('il succo di limone')),
  version('caffe-standard', 'granita-caffe', 'Standard',
    { caffe: 1500, acqua: 2750, saccarosio: 750 }, granitaSteps('il caffè')),
];

export const createSeed = () =>
  structuredClone({ schema: SCHEMA_VERSION, ingredients, recipes, versions });
