// Calcoli sulle immagini per la lettura del testo. Funzioni pure: non usano il browser.
// Un'immagine è { width, height, data }, con quattro valori (RGBA) per punto come ImageData.

/**
 * Legge un'area dell'immagine in un tensore per il modello (canali blu, verde, rosso; valori da -1 a 1).
 * `origin` è l'angolo in alto a sinistra, `right` e `down` i vettori dei due lati, in punti dell'immagine.
 */
export function sample(image, { origin, right, down }, width, height, tensorWidth = width) {
  const { data, width: w, height: h } = image;
  const size = tensorWidth * height;
  const tensor = new Float32Array(size * 3);
  for (let row = 0; row < height; row += 1) {
    const v = (row + 0.5) / height;
    for (let column = 0; column < width; column += 1) {
      const u = (column + 0.5) / width;
      const x = Math.min(w - 1, Math.max(0, origin[0] + right[0] * u + down[0] * v - 0.5));
      const y = Math.min(h - 1, Math.max(0, origin[1] + right[1] * u + down[1] * v - 0.5));
      const [x0, y0] = [Math.floor(x), Math.floor(y)];
      const [fx, fy] = [x - x0, y - y0];
      const a = (y0 * w + x0) * 4;
      const b = x0 + 1 < w ? a + 4 : a;
      const below = y0 + 1 < h ? w * 4 : 0;
      const at = row * tensorWidth + column;
      for (let c = 0; c < 3; c += 1) {
        const top = data[a + c] * (1 - fx) + data[b + c] * fx;
        const bottom = data[a + below + c] * (1 - fx) + data[b + below + c] * fx;
        tensor[(2 - c) * size + at] = (top * (1 - fy) + bottom * fy) / 127.5 - 1;
      }
    }
  }
  return tensor;
}

/** Ruota l'immagine di un quarto di giro in senso orario. */
export function rotate({ width, height, data }) {
  const source = new Uint32Array(data.buffer, data.byteOffset, width * height);
  const target = new Uint32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) target[x * height + height - 1 - y] = source[y * width + x];
  }
  return { width: height, height: width, data: new Uint8ClampedArray(target.buffer) };
}

function convexHull(points) {
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Il rettangolo più piccolo, anche inclinato, che contiene i punti; allargato di `grow(larghezza, altezza)`. */
function smallestRectangle(points, grow) {
  const hull = convexHull(points);
  let best = null;
  hull.forEach((p, i) => {
    const q = hull[(i + 1) % hull.length];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (!length) return;
    const [ux, uy] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    let [minU, maxU, minV, maxV] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y] of hull) {
      const [u, v] = [x * ux + y * uy, y * ux - x * uy];
      minU = Math.min(minU, u); maxU = Math.max(maxU, u);
      minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (!best || area < best.area) best = { area, ux, uy, minU, maxU, minV, maxV };
  });
  if (!best) return null;
  const { ux, uy, minU, maxU, minV, maxV } = best;
  const d = grow(maxU - minU, maxV - minV);
  const corner = (u, v) => [u * ux - v * uy, u * uy + v * ux];
  const corners = [
    corner(minU - d, minV - d), corner(maxU + d, minV - d), corner(maxU + d, maxV + d), corner(minU - d, maxV + d),
  ].sort((a, b) => a[0] - b[0]);
  const [topLeft, bottomLeft] = corners.slice(0, 2).sort((a, b) => a[1] - b[1]);
  const [topRight, bottomRight] = corners.slice(2).sort((a, b) => a[1] - b[1]);
  return [topLeft, topRight, bottomRight, bottomLeft];
}

/**
 * Trova i riquadri di testo nella mappa del modello, che dà a ogni punto la probabilità di essere testo.
 * Restituisce gli angoli in senso orario, da quello in alto a sinistra, moltiplicati per `scale`.
 */
export function findBoxes(map, width, height, scale = [1, 1]) {
  const seen = new Uint8Array(map.length);
  const boxes = [];
  for (let start = 0; start < map.length; start += 1) {
    if (seen[start] || map[start] <= 0.3) continue;
    const stack = [start];
    const edge = [];
    let sum = 0;
    let count = 0;
    seen[start] = 1;
    while (stack.length) {
      const at = stack.pop();
      const x = at % width;
      const y = (at - x) / width;
      sum += map[at];
      count += 1;
      let inside = true;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height) { inside = false; continue; }
          const near = at + dy * width + dx;
          if (map[near] <= 0.3) inside = false;
          else if (!seen[near]) { seen[near] = 1; stack.push(near); }
        }
      }
      if (!inside) edge.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]);
    }
    if (count < 12 || sum / count < 0.5) continue;
    // Il modello segna solo il centro delle lettere: il riquadro va allargato in proporzione.
    const box = smallestRectangle(edge, (w, h) => (w * h * 1.6) / (2 * (w + h)));
    if (box) boxes.push(box.map(([x, y]) => [x * scale[0], y * scale[1]]));
  }
  return boxes;
}

/** Trasforma il risultato del modello, passo per passo, in testo. La posizione 0 vuol dire «nessun carattere». */
export function decode(scores, characters) {
  const size = characters.length;
  let text = '';
  let sum = 0;
  let count = 0;
  let last = 0;
  for (let step = 0; step < scores.length; step += size) {
    let best = 0;
    for (let i = 1; i < size; i += 1) if (scores[step + i] > scores[step + best]) best = i;
    if (best && best !== last) {
      text += characters[best];
      sum += scores[step + best];
      count += 1;
    }
    last = best;
  }
  return { text: text.trim(), score: count ? sum / count : 0 };
}
