"""
Turns the two small TensorFlow Lite models behind the portrait into plain files
that app/portrait/net.ts can read. Only needed when a model changes:

    pip install ai-edge-litert numpy
    python scripts/models/convert.py selfie_segmenter.tflite public/models/person.bin
    python scripts/models/convert.py blaze_face_short_range.tflite public/models/face.bin

Both models are by Google, under the Apache 2.0 licence:
https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter
https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector

A file is: the length of the description, the description as JSON, and all
weights as 16-bit floats.
"""
import json
import struct
import sys

import numpy as np
from ai_edge_litert import schema_py_generated as schema

NAMES = {v: k for k, v in vars(schema.BuiltinOperator).items() if not k.startswith("_")}
TYPES = {schema.TensorType.FLOAT32: np.float32, schema.TensorType.FLOAT16: np.float16, schema.TensorType.INT32: np.int32}
ACTIVATIONS = {0: None, 1: "relu", 3: "relu6"}


def main(source, target):
    model = schema.ModelT.InitFromObj(schema.Model.GetRootAsModel(open(source, "rb").read(), 0))
    graph = model.subgraphs[0]
    known, weights, consts, ops = {}, [], {}, []
    size = 0

    for i, t in enumerate(graph.tensors):
        data = model.buffers[t.buffer].data
        if data is not None and len(data):
            shape = [int(n) for n in t.shape] if t.shape is not None else []
            known[i] = np.frombuffer(bytes(data), TYPES[t.type]).reshape(shape)

    def const(i):
        nonlocal size
        if i in consts:
            return
        half = known[i].astype(np.float16).ravel()
        consts[i] = {"shape": list(known[i].shape), "at": size}
        weights.append(half)
        size += half.size

    for op in graph.operators:
        code = model.operatorCodes[op.opcodeIndex]
        name = NAMES[max(code.builtinCode, code.deprecatedBuiltinCode)]
        ins, out, o = [int(i) for i in op.inputs if i >= 0], int(op.outputs[0]), op.builtinOptions
        if name == "DEQUANTIZE":
            known[out] = known[ins[0]].astype(np.float32)
            continue
        if name == "CUSTOM":
            name = code.customCode.decode()
        it = {"op": name, "in": ins, "out": out}
        if name in ("CONV_2D", "DEPTHWISE_CONV_2D"):
            assert o.dilationWFactor == o.dilationHFactor == 1
            it.update(stride=[o.strideH, o.strideW], same=o.padding == 0, act=ACTIVATIONS[o.fusedActivationFunction])
        elif name in ("AVERAGE_POOL_2D", "MAX_POOL_2D"):
            it.update(stride=[o.strideH, o.strideW], size=[o.filterHeight, o.filterWidth], same=o.padding == 0)
            assert not o.fusedActivationFunction
        elif name in ("ADD", "MUL"):
            it.update(act=ACTIVATIONS[o.fusedActivationFunction])
        elif name == "RESIZE_BILINEAR":
            it.update(size=known[ins[1]].tolist(), corners=bool(o.alignCorners), half=bool(o.halfPixelCenters))
            it["in"] = ins[:1]
        elif name == "PAD":
            it.update(pad=known[ins[1]].tolist())
            it["in"] = ins[:1]
        elif name == "RESHAPE":
            it["in"] = ins[:1]
        elif name == "CONCATENATION":
            it.update(axis=int(o.axis))
        elif name == "Convolution2DTransposeBias":
            it.update(options=list(bytes(op.customOptions)))
        it["shape"] = [int(n) for n in graph.tensors[out].shape]
        for i in it["in"]:
            if i in known:
                const(i)
        ops.append(it)

    head = json.dumps(
        {
            "input": int(graph.inputs[0]),
            "size": [int(n) for n in graph.tensors[graph.inputs[0]].shape],
            "outputs": [int(i) for i in graph.outputs],
            "consts": consts,
            "ops": ops,
        },
        separators=(",", ":"),
    ).encode()
    head += b" " * (-len(head) % 4)
    with open(target, "wb") as f:
        f.write(struct.pack("<I", len(head)) + head + np.concatenate(weights).tobytes())
    print(target, len(ops), "steps,", size, "weights")


main(*sys.argv[1:])
