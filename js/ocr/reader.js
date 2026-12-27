// Lettura del testo di una foto, sul dispositivo: la foto non viene inviata a nessuno.
const MAX_SIDE = 2600;

let worker = null;
let requests = 0;

/** La lettura non è partita: di solito manca la connessione al primo uso. */
export class ReaderError extends Error {}

async function loadImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.naturalWidth, picture.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const { width, height, data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return { width, height, data };
  } catch {
    throw new ReaderError('Non riesco ad aprire questa immagine: prova con un’altra foto.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Libera la memoria: serve sui telefoni. */
export function closeReader() {
  worker?.terminate();
  worker = null;
}

/**
 * Restituisce i riquadri di testo { text, score, box } della foto.
 * `onProgress` riceve null mentre scarica il lettore, poi un numero da 0 a 1.
 */
export async function readPhoto(file, onProgress) {
  const image = await loadImage(file);
  worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const current = worker;
  requests += 1;
  const id = requests;
  onProgress(null);
  try {
    return await new Promise((resolve, reject) => {
      const fail = (reason) => {
        console.error(reason);
        reject(new ReaderError('La lettura della foto non è partita. Controlla la connessione e riprova.'));
      };
      current.addEventListener('error', (event) => fail(event.message));
      current.addEventListener('message', ({ data }) => {
        if (data.id !== id) return;
        if (data.error) fail(data.error);
        else if (data.boxes) resolve(data.boxes);
        else onProgress(data.progress);
      });
      current.postMessage({ id, image }, [image.data.buffer]);
    });
  } catch (error) {
    closeReader(); // Al prossimo tentativo riparte da capo.
    throw error;
  }
}
