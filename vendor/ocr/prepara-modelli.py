"""Prepara i modelli per l'app a partire da quelli del pacchetto Python «rapidocr» 3.10.1 (PP-OCRv6 small).

Uso: python prepara-modelli.py <cartella dei modelli> <cartella di uscita>   (servono i pacchetti onnx e numpy)

- Dal riconoscimento toglie i caratteri che sulle etichette italiane non servono (cinese, giapponese…).
- Salva i pesi in 16 bit invece di 32: il motore li riporta a 32 bit quando apre il modello.
"""
import json
import sys
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

source, target = Path(sys.argv[1]), Path(sys.argv[2])


def halve(model):
    graph = model.graph
    casts = []
    for tensor in graph.initializer:
        data = numpy_helper.to_array(tensor)
        if data.dtype != np.float32 or data.size < 64:
            continue
        name = tensor.name
        tensor.CopyFrom(numpy_helper.from_array(data.astype(np.float16), f'{name}_16'))
        casts.append(helper.make_node('Cast', [f'{name}_16'], [name], to=TensorProto.FLOAT))
    nodes = casts + list(graph.node)
    del graph.node[:]
    graph.node.extend(nodes)
    onnx.checker.check_model(model)
    return model


detection = onnx.load(source / 'PP-OCRv6_det_small.onnx')
onnx.save(halve(detection), target / 'trova-testo.onnx')

recognition = onnx.load(source / 'PP-OCRv6_rec_small.onnx')
characters = next(p.value for p in recognition.metadata_props if p.key == 'character').split('\n')
# Nel modello la posizione 0 è «nessun carattere» e l'ultima è lo spazio.
table = [None, *characters, ' ']
weights = {t.name: t for t in recognition.graph.initializer}
last = [n for n in recognition.graph.node if n.op_type in ('MatMul', 'Add')][-2:]
sizes = [next(weights[i] for i in n.input if i in weights) for n in last]
assert all(t.dims[-1] == len(table) for t in sizes), (len(table), [list(t.dims) for t in sizes])
keep = [0] + [i for i, c in enumerate(table) if c and len(c) == 1 and (0x20 <= ord(c) <= 0x17F or c in '€’‘“”–•')]
for tensor in sizes:
    tensor.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(tensor)[..., keep], tensor.name))
recognition.graph.output[0].type.tensor_type.shape.dim[2].dim_value = len(keep)
del recognition.metadata_props[:]
del recognition.graph.value_info[:]
onnx.save(halve(recognition), target / 'leggi-testo.onnx')
(target / 'caratteri.json').write_text(json.dumps([table[i] or '' for i in keep], ensure_ascii=False))
print(len(keep), 'caratteri')
