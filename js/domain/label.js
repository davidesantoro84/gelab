// Lettura dell'etichetta nutrizionale: dal testo riconosciuto nella foto ai valori per 100 g.

/** Voci dell'etichetta, con i nomi che possono avere in italiano e nelle etichette in più lingue. */
const ROWS = [
  { id: 'saturates', pattern: /satur/ },
  { id: 'sugars', pattern: /zuc\w{0,2}he|sugars|sucres/ },
  { id: 'fats', pattern: /grass?[io]\b|grassi|\bfat\b|matieres grasses/ },
  { id: 'carbs', pattern: /carb\w{0,4}drat|glucidi|glucides/ },
  { id: 'fiber', pattern: /\bfibr[ea]/ },
  { id: 'proteins', pattern: /prot\w{0,2}in/ },
  { id: 'salt', pattern: /\bsale\b|\bsalt\b/ },
];

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Corregge le lettere scambiate per cifre: «O,5», «l,2», «3 ,5». */
const fixDigits = (line) => line
  .replace(/(^|[\s<(])[oq](?=\s*[.,]\s*\d)/g, '$10')
  .replace(/(^|[\s<(])[li|](?=\s*[.,]\s*\d)/g, '$11')
  .replace(/(\d\s*[.,]\s*)[oq]/g, '$10')
  .replace(/(\d)\s*[.,]\s*(?=\d)/g, '$1,')
  .replace(/(^|\s)o\s*g\b/g, '$10 g');

/** Divide una riga nelle voci che contiene; `id` manca se non ce n'è nessuna. */
function splitRows(line) {
  const starts = [];
  for (const { id, pattern } of ROWS) {
    const at = line.search(pattern);
    if (at >= 0) starts.push({ id, at });
  }
  starts.sort((a, b) => a.at - b.at);
  // «acidi grassi saturi» è una sola voce: contano i saturi.
  const kept = starts.filter((s, i) => !(s.id === 'fats' && starts[i + 1]?.id === 'saturates'
    && !/\d/.test(line.slice(s.at, starts[i + 1].at))));
  if (!kept.length) return [{ id: null, text: line }];
  return kept.map((s, i) => ({ id: s.id, text: line.slice(s.at, kept[i + 1]?.at) }));
}

/** Quantità in grammi presenti nella riga; le percentuali e le energie non contano. */
function amounts(line, id) {
  const found = [];
  if (/^\D*\btracce\b/.test(line)) return [0];
  for (const [, digits, unit] of line.replace(/\b(per|x)\s*100\s*(g|ml)\b/g, ' ').matchAll(/(\d+(?:,\d+)?)\s*(%|kj|kcal|mg|g\b|q\b)?/g)) {
    if (unit === '%' || unit === 'kj' || unit === 'kcal') continue;
    let text = digits;
    if (!unit) {
      // La «g» viene spesso letta come un 9 o un 8 attaccato al numero: «3,5g» diventa «3,59».
      const decimals = text.split(',')[1]?.length ?? 0;
      const extraDecimal = !text.startsWith('0,0') && decimals > (id === 'salt' ? 2 : 1);
      if (/^0\d$/.test(text) || (/[89]$/.test(text) && (extraDecimal || Number(text.replace(',', '.')) > 100))) {
        text = text.slice(0, -1);
      }
    }
    const value = Number(text.replace(',', '.')) / (unit === 'mg' ? 1000 : 1);
    if (value <= 100) found.push(value);
  }
  return found;
}

/**
 * Ricostruisce le righe dell'etichetta dai riquadri di testo trovati nella foto.
 * Ogni riquadro è { text, box: [x, y] × 4 }, con gli angoli in senso orario da quello in alto a sinistra.
 * Segue l'inclinazione di ogni riquadro, perché le foto sono spesso storte o su confezioni curve.
 */
export function toLines(boxes) {
  const cells = boxes.map(({ text, box: [tl, tr, br, bl] }) => ({
    text,
    left: { x: (tl[0] + bl[0]) / 2, y: (tl[1] + bl[1]) / 2 },
    right: { x: (tr[0] + br[0]) / 2, y: (tr[1] + br[1]) / 2 },
    height: Math.hypot(bl[0] - tl[0], bl[1] - tl[1]),
  }));
  // L'inclinazione dei riquadri lunghi è più affidabile di quella dei numeri, che sono corti.
  const slope = (c) => (c.right.y - c.left.y) / Math.max(1, c.right.x - c.left.x);
  const long = cells.filter((c) => c.right.x - c.left.x > c.height * 4).map(slope).sort((a, b) => a - b);
  const typical = long[Math.floor(long.length / 2)] ?? 0;

  // Per ogni riquadro, il vicino a destra più allineato. Un riquadro può avere un solo vicino per lato.
  const links = [];
  for (const a of cells) {
    for (const b of cells) {
      const gap = b.left.x - a.right.x;
      if (a === b || gap < -a.height) continue;
      const angle = a.right.x - a.left.x > a.height * 4 ? slope(a) : typical;
      const offset = Math.abs(a.right.y + angle * gap - b.left.y) / Math.min(a.height, b.height);
      if (offset < 0.7) links.push({ a, b, cost: offset + gap / (a.height * 12) });
    }
  }
  links.sort((x, y) => x.cost - y.cost);
  const next = new Map();
  const previous = new Map();
  for (const { a, b } of links) {
    if (next.has(a) || previous.has(b)) continue;
    let end = b;
    while (next.has(end)) end = next.get(end);
    if (end === a) continue; // La riga si chiuderebbe su se stessa.
    next.set(a, b);
    previous.set(b, a);
  }
  return cells.filter((c) => !previous.has(c))
    .sort((a, b) => (a.left.y - typical * a.left.x) - (b.left.y - typical * b.left.x))
    .map((first) => {
      const texts = [];
      for (let c = first; c; c = next.get(c)) texts.push(c.text);
      return texts.join(' ');
    });
}

/**
 * Se i numeri sono sfalsati rispetto ai nomi, li abbina nell'ordine in cui compaiono.
 * È possibile solo se ce ne sono tanti quanti i nomi.
 */
function matchInOrder(segments, column) {
  const ids = [...new Set(segments.map((s) => s.id).filter(Boolean))];
  const start = segments.findIndex((s) => s.id);
  const numbers = segments.slice(start).map((s) => amounts(s.text, s.id)).filter((n) => n.length).map((n) => n[column] ?? n[0]);
  if (numbers.length !== ids.length) return null;
  return Object.fromEntries(ids.map((id, i) => [id, numbers[i]]));
}

/**
 * Restituisce { values, energy, per100ml, warnings } dalle righe di testo dell'etichetta.
 * `values` contiene solo le voci trovate: quelle che mancano non vengono inventate.
 */
export function parseLabel(text) {
  const everything = text.map((l) => fixDigits(plain(l).trim())).filter(Boolean);
  // Prima della tabella ci può essere l'elenco degli ingredienti, che nomina zuccheri e sale.
  const start = everything.findIndex((l) => /nutri[zt]ional|valori medi|^energia|valore energetico/.test(l));
  const lines = everything.slice(Math.max(0, start));
  // Alcune etichette riportano la porzione prima dei 100 g.
  const column = lines.some((l) => /porzion.*\b100\s*(g|ml)/.test(l) && !/100\s*(g|ml).*porzion/.test(l)) ? 1 : 0;
  // Una riga può contenere più voci: «Grassi 2 g di cui saturi 0,2 g».
  const segments = lines.flatMap(splitRows);
  const values = {};

  segments.forEach(({ id, text: segment }, index) => {
    if (!id || id in values) return;
    let numbers = amounts(segment, id);
    // Con i nomi in più lingue, su più righe, il numero può stare accanto a una delle righe successive.
    for (let i = index + 1; !numbers.length && i <= index + 3 && segments[i] && !segments[i].id; i += 1) {
      numbers = amounts(segments[i].text, id);
    }
    if (numbers.length) values[id] = numbers[column] ?? numbers[0];
  });

  const energy = lines.map((l) => (l.match(/^(?:energia\s*)?kcal\s*(?:\/\s*kj)?\s*(\d{1,3}(?:,\d+)?)\b/)
    ?? l.match(/kcal\s*\/\s*kj\s*(\d{1,3})\b/)
    ?? l.match(/(?:^|[^\d.,])(\d{1,3}(?:,\d+)?)\s*k\s?[ce]a[l1i]/))?.[1]).find(Boolean);
  const result = {
    values,
    energy: energy ? Number(energy.replace(',', '.')) : null,
    per100ml: lines.some((l) => /100\s*m[l1i]/.test(l)) && !lines.some((l) => /100\s*[g9]\b/.test(l)),
  };
  if (!isConsistent(result)) {
    const inOrder = matchInOrder(segments, column);
    if (inOrder && isConsistent({ ...result, values: inOrder })) result.values = inOrder;
  }
  return { ...result, warnings: checkLabel(result) };
}

/** Differenza tra le calorie dichiarate e quelle calcolate dai valori; null se mancano i dati per saperlo. */
function energyGap({ values, energy }) {
  const { fats, carbs, proteins, fiber = 0 } = values;
  if (!energy || ![fats, carbs, proteins].every(Number.isFinite)) return null;
  return Math.abs(fats * 9 + carbs * 4 + proteins * 4 + fiber * 2 - energy);
}
const allowedGap = (energy) => Math.max(15, energy * 0.08);

const isConsistent = (label) => {
  const gap = energyGap(label);
  return gap !== null && gap <= allowedGap(label.energy) && !(label.values.sugars > label.values.carbs);
};

/** Segnala le cifre lette male, che da sole sembrerebbero plausibili. */
export function checkLabel(label) {
  const { fats, carbs, sugars, saturates } = label.values;
  const warnings = [];
  if (sugars > carbs) warnings.push('Gli zuccheri risultano più dei carboidrati: ricontrolla i due numeri.');
  if (saturates > fats) warnings.push('I grassi risultano meno dei grassi saturi: ricontrolla il numero.');
  if (energyGap(label) > allowedGap(label.energy)) {
    warnings.push(`I valori non tornano con le ${Math.round(label.energy)} kcal dell’etichetta: probabilmente un numero è stato letto male.`);
  }
  if (label.per100ml) warnings.push('L’etichetta dà i valori per 100 ml, l’app usa 100 g: per i prodotti densi, come gli sciroppi, la differenza conta.');
  return warnings;
}
