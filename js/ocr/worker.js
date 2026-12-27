// Legge il testo di una foto con i modelli in vendor/ocr. Lavora in un processo separato per non bloccare la pagina.
import * as ort from '../../vendor/ocr/ort.wasm.min.mjs';
import { decode, findBoxes, rotate, sample } from './image.js';

const files = new URL('../../vendor/ocr/', import.meta.url);
const DETECTION_SIDE = 1280;
const LINE_HEIGHT = 48;
const MIN_WIDTH = 160; // Le righe più corte si completano con uno sfondo neutro.

ort.env.wasm.numThreads = 1; // Più processi richiederebbero intestazioni che GitHub Pages non invia.
ort.env.wasm.wasmPaths = files.href;

async function download(name) {
  const response = await fetch(new URL(name, files));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response;
}

async function prepare() {
  const open = async (name) => ort.InferenceSession.create(new Uint8Array(await (await download(name)).arrayBuffer()));
  const [detection, recognition, characters] = await Promise.all([
    open('trova-testo.onnx'), open('leggi-testo.onnx'), download('caratteri.json').then((r) => r.json()),
  ]);
  return { detection, recognition, characters };
}
const ready = prepare();
ready.catch(() => {}); // L'errore arriva a chi chiede la lettura.

async function run(session, tensor, width, height) {
  const input = new ort.Tensor('float32', tensor, [1, 3, height, width]);
  const results = await session.run({ [session.inputNames[0]]: input });
  return results[session.outputNames[0]].data;
}

async function detect(image) {
  const { detection } = await ready;
  const ratio = Math.min(1, DETECTION_SIDE / Math.max(image.width, image.height));
  const round = (side) => Math.max(32, Math.round((side * ratio) / 32) * 32);
  const [width, height] = [round(image.width), round(image.height)];
  const whole = { origin: [0, 0], right: [image.width, 0], down: [0, image.height] };
  const map = await run(detection, sample(image, whole, width, height), width, height);
  return findBoxes(map, width, height, [image.width / width, image.height / height]);
}

const sides = ([a, b, , d]) => [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - a[0], d[1] - a[1])];

async function recognize(image, box) {
  const { recognition, characters } = await ready;
  const [a, b, , d] = box;
  const [w, h] = sides(box);
  const width = Math.max(8, Math.ceil((LINE_HEIGHT * w) / h));
  const area = { origin: a, right: [b[0] - a[0], b[1] - a[1]], down: [d[0] - a[0], d[1] - a[1]] };
  const padded = Math.max(MIN_WIDTH, width);
  return decode(await run(recognition, sample(image, area, width, LINE_HEIGHT, padded), padded, LINE_HEIGHT), characters);
}

async function readAll(image, boxes, onProgress = () => {}) {
  const found = [];
  for (const [i, box] of boxes.entries()) {
    const { text, score } = await recognize(image, box);
    if (text && score > 0.5) found.push({ text, score, box });
    onProgress((i + 1) / boxes.length);
  }
  return found;
}

async function read(image, onProgress) {
  let boxes = await detect(image);
  // Se i riquadri sono quasi tutti in verticale la foto è girata: la raddrizza nel verso che si legge meglio.
  const long = boxes.map(sides).filter(([w, h]) => Math.max(w, h) > 2 * Math.min(w, h));
  if (long.filter(([w, h]) => h > w).length <= long.length / 2) return readAll(image, boxes, onProgress);

  const clockwise = rotate(image);
  const options = [];
  for (const turned of [clockwise, rotate(rotate(clockwise))]) {
    boxes = await detect(turned);
    const largest = [...boxes].sort((a, b) => sides(b)[0] - sides(a)[0]).slice(0, 6);
    const trial = await readAll(turned, largest);
    options.push({ turned, boxes, score: trial.reduce((sum, t) => sum + t.score * t.text.length, 0) });
  }
  const best = options[0].score >= options[1].score ? options[0] : options[1];
  return readAll(best.turned, best.boxes, onProgress);
}

self.addEventListener('message', async ({ data: { id, image } }) => {
  try {
    await ready;
    self.postMessage({ id, progress: 0 });
    self.postMessage({ id, boxes: await read(image, (progress) => self.postMessage({ id, progress })) });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message ?? error) });
  }
});
