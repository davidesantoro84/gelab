# Lettore delle foto

Codice e modelli di terzi, usati da `js/ocr/worker.js`. Il browser li scarica solo quando si fotografa un'etichetta.

| File | Origine | Licenza |
| --- | --- | --- |
| `ort.wasm.min.mjs`, `ort-wasm-simd-threaded.*` | [onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web) 1.31.1 (tolto solo il riferimento alla mappa del sorgente) | MIT, `LICENSE-onnxruntime.txt` |
| `trova-testo.onnx`, `leggi-testo.onnx`, `caratteri.json` | Modelli PP-OCRv6 small di [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) (Baidu), dal pacchetto [rapidocr](https://pypi.org/project/rapidocr/) 3.10.1, **modificati** con `prepara-modelli.py` | Apache 2.0, `LICENSE-modelli.txt` |

Le modifiche riducono i modelli da 31 a 11 MB: tolti i caratteri non latini, pesi salvati in 16 bit.
