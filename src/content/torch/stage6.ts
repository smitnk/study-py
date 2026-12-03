import type { Stage } from '../../types';
import { t, sym, vis, code, quiz, tryIt, cs } from './h';

const stage: Stage = {
  id: 'torch-6',
  title: 'PyTorch 2.x: fast and ready to ship',
  goal: 'Know how real projects run fast, save models, and reach phones.',
  lessons: [
    {
      id: 'torch-6-1',
      title: 'Speed: compile and mixed precision',
      minutes: 12,
      steps: [
        t('This stage is about **ideas**. Real speed needs a PC with a GPU. Here you read the real code and run small NumPy tests of the idea.\n\nTwo big tricks in PyTorch 2.x:\n\n1. **torch.compile**: PyTorch studies your model and makes it faster.\n2. **torch.amp** (mixed precision): use short numbers (16 bits) where it is safe. Faster and smaller.', 'Two speed tricks'),
        sym('torch.compile', 'torch.compile', 'One line that makes your model run faster. Same results.', 'Like converting a breadboard into a PCB.', 'model = torch.compile(model)', 'Expecting it to be fast on the first run. The first call is slow. It builds the fast version.'),
        sym('autocast', 'torch.autocast', 'Inside this block, math uses 16-bit numbers where safe.', 'Lower ADC resolution to save power, where it does not hurt.', 'with torch.autocast("cuda", dtype=torch.float16):', 'Using it for testing precision-critical sums. Some ops stay 32-bit on purpose.'),
        sym('float16', 'float16 / float32', 'Number types: 16 bits or 32 bits. 16 bits is smaller, less exact.', 'A 16-bit ADC vs a 32-bit ADC.', 'np.float16(0.1)', 'Thinking 16-bit is exact. It rounds more.'),
        vis('machine', { name: 'torch.compile', inputs: ['Python model'], output: 'fast version' }, 'compile reads your model once and builds a faster version.'),
        code(`import torch
model = torch.compile(model)
scaler = torch.amp.GradScaler("cuda")
for xb, yb in loader:
    with torch.autocast(device_type="cuda", dtype=torch.float16):
        loss = loss_fn(model(xb), yb)
    opt.zero_grad()
    scaler.scale(loss).backward()
    scaler.step(opt)
    scaler.update()`, [
          'Real PyTorch (read only). model, loader, loss_fn, opt come from your project.',
          'Wrap the model. Everything else stays the same.',
          'GradScaler makes small slopes bigger so 16-bit does not lose them.',
          'Same loop over batches.',
          'Forward and loss run in 16-bit where safe.',
          'Loss from the compiled model.',
          'Wipe slopes.',
          'Backward on the scaled loss.',
          'Step. It unscales the slopes first.',
          'Update the scale for the next round.',
        ]),
        t('**bfloat16** is another 16-bit type. It keeps the big range of 32-bit but is less exact. On newer chips you can use it with no GradScaler.', 'bfloat16'),
        code(`import numpy as np
print(float(np.float16(2049)))
print(np.float16(1).nbytes, np.float32(1).nbytes)`, [
          'Try the idea with NumPy. Run it.',
          'float16 cannot hold 2049. It rounds to 2048.0.',
          'Bytes per number: 2 for float16, 4 for float32. Half the memory.',
        ]),
        vis('d2-pipeline', {"item": "model", "stages": [{"label": "Python model", "sub": "normal code", "out": "graph"}, {"label": "torch.compile", "sub": "reads it once", "out": "fused graph"}, {"label": "fast kernel", "sub": "runs many times", "out": "speed"}]}, "compile does the slow work once. Then every run is faster."),
        vis('d2-timeline', {"events": [{"t": "1", "label": "start step", "lane": "fp32"}, {"t": "2", "label": "autocast on", "lane": "autocast"}, {"t": "3", "label": "matmul in fp16", "lane": "autocast"}, {"t": "4", "label": "autocast off", "lane": "autocast"}, {"t": "5", "label": "loss in fp32", "lane": "fp32"}]}, "Inside the autocast region, math runs in 16 bits. Outside it stays 32 bits."),
        vis('d2-code-trace', {"code": "import numpy as np\na = np.float16(2049)\nprint(float(a))\nprint(np.float16(1).nbytes)\nprint(np.float32(1).nbytes)", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"a": "2048.0"}}, {"line": 3, "vars": {"a": "2048.0"}, "out": "2048.0"}, {"line": 4, "vars": {"a": "2048.0"}, "out": "2"}, {"line": 5, "vars": {"a": "2048.0"}, "out": "4"}]}, "16 bit floats cannot hold 2049. They round to 2048."),
        quiz('What does torch.compile change?', ['The answers', 'The speed (same answers)', 'The data'], 1, 'It builds a faster version. Results stay the same.'),
        quiz('Why use 16-bit numbers?', ['Less memory and faster math', 'More exact', 'It is needed for CPU'], 0, 'Half the bytes. GPUs do 16-bit math very fast.'),
        tryIt('Print float(np.float16(2049)). Then print the number of bytes of np.float16(1) and np.float32(1) on one line.', 'import numpy as np\n# print the rounded value, then the two byte counts\n', { expectOutput: '2048.0\n2 4' }, 'print(float(np.float16(2049)))   print(np.float16(1).nbytes, np.float32(1).nbytes)', 'import numpy as np\nprint(float(np.float16(2049)))\nprint(np.float16(1).nbytes, np.float32(1).nbytes)'),
      ],
    },
    {
      id: 'torch-6-2',
      title: 'Save and load a model safely',
      minutes: 12,
      steps: [
        t('After training, the model is just a table of numbers. Save it, so you do not train again.\n\nIn PyTorch the table is the **state_dict**: a dictionary. Name of each weight, then its tensor.\n\nAlways save the **state_dict**, not the whole model object. It is safer and works across versions.', 'Save the knobs'),
        sym('state_dict', 'state_dict', 'A dictionary: weight name to its numbers.', 'A list of all knob settings, saved as a recipe card.', 'model.state_dict()', 'Saving the whole model. Save only the state_dict.'),
        sym('weights_only=True', 'weights_only=True', 'On load: allow only plain numbers. Block hidden code.', 'A safe input port: it takes data, not programs.', 'torch.load(path, weights_only=True)', 'Loading files you do not trust without it. A file can hide harmful code.'),
        sym('**', 'double star unpack', 'Spread a dictionary into named inputs.', 'Plug a whole cable of named wires in one go.', 'np.savez("f.npz", **state)', 'Mixing it with power. Here ** is not math.', 'In math, 2 ** 3 is power. In a call like f(**d) it spreads a dictionary. In a def, **kwargs collects named inputs. In Rust ** does not exist.'),
        vis('boxes', { items: ['fc1.weight', 'fc1.bias', 'fc2.weight', 'fc2.bias'], label: 'state_dict keys' }, 'A state_dict is a list of names. Each name holds a tensor.'),
        code(`import torch
torch.save(model.state_dict(), "model.pt")
model2 = Tiny()
state = torch.load("model.pt", weights_only=True)
model2.load_state_dict(state)
model2.eval()`, [
          'Real PyTorch (read only).',
          'Save only the knob values to a file.',
          'Make a new empty model with the same layers. Tiny is your nn.Module class.',
          'Read the file. weights_only=True is the safe way.',
          'Pour the saved numbers into the new model.',
          'Switch to testing mode. Now it predicts like the old one.',
        ]),
        code(`import numpy as np
state = {"w": np.array([1.0, 2.0]), "b": np.array([0.5])}
np.savez("/tmp/m.npz", **state)
back = np.load("/tmp/m.npz")
print(sorted(back.files))
print(back["w"].tolist(), back["b"].tolist())`, [
          'The same idea with NumPy. Run it.',
          'A tiny state: names and arrays.',
          'Save the dictionary to a file. ** spreads it.',
          'Load it back. np.load blocks hidden code by default, like weights_only.',
          'The names: ["b", "w"].',
          'Prints [1.0, 2.0] [0.5]. Same numbers as before.',
        ]),
        t('**Checkpoints.** During long training, save a dictionary with more things: the model state, the optimizer state, and the epoch number. Then you can restart from the middle.', 'Checkpoint'),
        vis('d2-memory', {"frames": [{"name": "model", "vars": [{"name": "state_dict", "value": "", "ref": "h1"}]}], "heap": [{"id": "h1", "kind": "dict", "items": ["fc1.weight: array 4x2", "fc1.bias: array 4", "fc2.weight: array 1x4", "fc2.bias: array 1"]}]}, "A state_dict is a dict. Names point to arrays of knobs. save writes the dict. load reads it back."),
        vis('d2-code-trace', {"code": "import numpy as np\nstate = {'w': np.arange(3), 'b': np.array([5])}\nnames = sorted(state)\nprint(names)\nprint(state['w'].tolist())", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"state": "{'w': array([0, 1, 2]), 'b': array([5])}"}}, {"line": 3, "vars": {"state": "{'w': array([0, 1, 2]), 'b': array([5])}", "names": "['b', 'w']"}}, {"line": 4, "vars": {"state": "{'w': array([0, 1, 2]), 'b': array([5])}", "names": "['b', 'w']"}, "out": "['b', 'w']"}, {"line": 5, "vars": {"state": "{'w': array([0, 1, 2]), 'b': array([5])}", "names": "['b', 'w']"}, "out": "[0, 1, 2]"}]}, "A saved model is just names and arrays."),
        quiz('What should you save?', ['model.state_dict()', 'The whole model object', 'A screenshot'], 0, 'The state_dict is just numbers. Safe and portable.'),
        quiz('Why weights_only=True?', ['It is faster', 'It blocks hidden code inside a file', 'It makes the file smaller'], 1, 'Old pickle files can run code on load. This option refuses that.'),
        tryIt('Make state = {"w": arange(3), "b": array([5])} with NumPy. Save with np.savez to /tmp/p.npz, load it, print the sorted file names, then print the total of w plus b as an int.', 'import numpy as np\nstate = {"w": np.arange(3), "b": np.array([5])}\n# save, load, print sorted(back.files), then the total\n', { expectOutput: "['b', 'w']\n8" }, 'np.savez("/tmp/p.npz", **state)   back = np.load("/tmp/p.npz")   print(int(back["w"].sum() + back["b"].sum()))', 'import numpy as np\nstate = {"w": np.arange(3), "b": np.array([5])}\nnp.savez("/tmp/p.npz", **state)\nback = np.load("/tmp/p.npz")\nprint(sorted(back.files))\nprint(int(back["w"].sum() + back["b"].sum()))'),
      ],
    },
    {
      id: 'torch-6-3',
      title: 'Ship to a phone: export, ONNX, ExecuTorch',
      minutes: 13,
      steps: [
        t('Your model must leave Python to run on a phone or a chip. The usual path:\n\n1. Train in PyTorch.\n2. **Export**: write the model as a fixed graph (no Python needed).\n3. Run it with a small engine on the device.\n\nTwo common ways: **ONNX** (one file, many engines) and **ExecuTorch** (PyTorch own engine for phones and small chips).', 'From PC to phone'),
        sym('ONNX', 'ONNX', 'A shared file format for models. Many runtimes read it.', 'Like a Gerber file: any factory can read it.', 'torch.onnx.export(model, (x,), "m.onnx")', 'Exporting with the wrong example shape. The graph is built from your example.'),
        sym('ExecuTorch', 'ExecuTorch (.pte)', 'PyTorch engine for phones and small devices. File ends with .pte.', 'Firmware for your model.', 'edge.to_executorch()', 'Expecting every layer to be supported. Check the docs for your version.'),
        sym('int8', 'int8 quantization', 'Store weights as small whole numbers (-128 to 127) plus one scale.', 'An 8-bit ADC instead of a float meter.', 'q = round(x / scale)', 'Using a scale that is too small. Numbers overflow.'),
        vis('flow', { nodes: [{ id: 'a', label: 'train', kind: 'start' }, { id: 'b', label: 'export', kind: 'step' }, { id: 'c', label: 'quantize', kind: 'step' }, { id: 'd', label: '.pte or .onnx file', kind: 'step' }, { id: 'e', label: 'run on phone', kind: 'end' }], edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd' }, { from: 'd', to: 'e' }], path: ['a', 'b', 'c', 'd', 'e'] }, 'From training to a file the phone can run.'),
        code(`import torch
example = torch.rand(1, 2)
ep = torch.export.export(model, (example,))
torch.onnx.export(model, (example,), "model.onnx")
from executorch.exir import to_edge
et = to_edge(ep).to_executorch()
with open("model.pte", "wb") as f:
    f.write(et.buffer)`, [
          'Real PyTorch (read only). Names can change between versions. Check the docs.',
          'One example input. The export traces the model with it.',
          'torch.export gives a clean fixed graph of the model.',
          'ONNX file for any ONNX runtime.',
          'ExecuTorch tool.',
          'Convert the graph to an ExecuTorch program.',
          'Write the .pte file.',
          'The bytes of the program.',
        ]),
        code(`import torch
if torch.accelerator.is_available():
    device = torch.accelerator.current_accelerator()
else:
    device = torch.device("cpu")
model = model.to(device)
x = x.to(device)`, [
          'Real PyTorch (read only). Device-agnostic code.',
          'Is any accelerator there? GPU or similar.',
          'Use it.',
          'If not...',
          '...use the CPU.',
          'Move the model there.',
          'Move the data there too. They must be on the same device.',
        ]),
        code(`import numpy as np
x = np.array([0.5, -1.0, 0.26])
scale = 0.1
q = np.round(x / scale).astype(int)
back = q * scale
print(q.tolist())
print(np.round(back, 2).tolist())`, [
          'int8 idea with NumPy. Run it.',
          'Some weights.',
          'One scale for all of them.',
          'Round to whole numbers: the stored weights.',
          'Rebuild the numbers: whole number times scale.',
          'Prints [5, -10, 3].',
          'Prints [0.5, -1.0, 0.3]. Small error: 0.26 became 0.3.',
        ]),
        vis('d2-pipeline', {"item": "model", "stages": [{"label": "train", "sub": "PyTorch", "out": "weights"}, {"label": "export", "sub": "to ONNX", "out": ".onnx file"}, {"label": "quantize", "sub": "int8", "out": "small file"}, {"label": "phone", "sub": "ONNX Runtime", "out": "answers"}]}, "Train on a PC. Export. Shrink. Run on the phone."),
        vis('d2-bits', {"width": 8, "value": 200, "ops": [{"op": "+=", "arg": 100}]}, "int8 or uint8 has only 256 values. Too big a number overflows. So we pick a scale first."),
        vis('d2-code-trace', {"code": "import numpy as np\nx = np.array([0.7, -0.2, 0.4])\nscale = 0.1\nq = np.round(x / scale)\nback = q * scale\nprint(q.tolist())\nprint(back.round(2).tolist())", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"x": "array([0.7, -0.2, 0.4])"}}, {"line": 3, "vars": {"x": "array([0.7, -0.2, 0.4])", "scale": "0.1"}}, {"line": 4, "vars": {"x": "array([0.7, -0.2, 0.4])", "scale": "0.1", "q": "array([7.0, -2.0, 4.0])"}}, {"line": 5, "vars": {"x": "array([0.7, -0.2, 0.4])", "scale": "0.1", "q": "array([7.0, -2.0, 4.0])", "back": "array([0.7, -0.2, 0.4])"}}, {"line": 6, "vars": {"x": "array([0.7, -0.2, 0.4])", "scale": "0.1", "q": "array([7.0, -2.0, 4.0])", "back": "array([0.7, -0.2, 0.4])"}, "out": "[7.0, -2.0, 4.0]"}, {"line": 7, "vars": {"x": "array([0.7, -0.2, 0.4])", "scale": "0.1", "q": "array([7.0, -2.0, 4.0])", "back": "array([0.7, -0.2, 0.4])"}, "out": "[0.7, -0.2, 0.4]"}]}, "Quantize: divide by scale, round. Rebuild: multiply back."),
        quiz('What is the main idea of ONNX?', ['A GPU brand', 'A shared model file format', 'A loss function'], 1, 'One file format that many runtimes can read.'),
        quiz('int8 weights vs float32 weights: memory?', ['4 times smaller', 'Same', '4 times bigger'], 0, '8 bits vs 32 bits. One quarter of the bytes.'),
        tryIt('x = [0.7, -0.2, 0.4]. scale = 0.1. Quantize to whole numbers (round x / scale). Print the list. Then rebuild with q * scale and print it rounded to 2 places as a list.', 'import numpy as np\nx = np.array([0.7, -0.2, 0.4])\nscale = 0.1\n# q = ..., print q.tolist(), then print rebuilt values\n', { expectOutput: '[7, -2, 4]\n[0.7, -0.2, 0.4]' }, 'q = np.round(x / scale).astype(int)   print(q.tolist())   print(np.round(q * scale, 2).tolist())', 'import numpy as np\nx = np.array([0.7, -0.2, 0.4])\nscale = 0.1\nq = np.round(x / scale).astype(int)\nprint(q.tolist())\nprint(np.round(q * scale, 2).tolist())'),
      ],
    },
  ],
  cheatsheet: [
    cs('SPEED', [
      ['compile', 'model = torch.compile(model)', 'faster model'],
      ['16-bit math', 'with torch.autocast("cuda", dtype=torch.float16):', 'mixed precision'],
      ['scale slopes', 'scaler = torch.amp.GradScaler("cuda")', 'keep small slopes'],
      ['new chips', 'dtype=torch.bfloat16', 'no scaler needed'],
    ]),
    cs('DEVICE', [
      ['any device', 'torch.accelerator.current_accelerator()', 'GPU or none'],
      ['available?', 'torch.accelerator.is_available()', 'True or False'],
      ['move model', 'model = model.to(device)', 'same as data'],
      ['move data', 'x = x.to(device)', 'same as model'],
    ]),
    cs('SAVE', [
      ['save', 'torch.save(model.state_dict(), "m.pt")', 'weights only'],
      ['load', 'torch.load("m.pt", weights_only=True)', 'safe load'],
      ['restore', 'model.load_state_dict(state)', 'pour numbers in'],
      ['test mode', 'model.eval()', 'before predict'],
    ]),
    cs('EXPORT', [
      ['export', 'ep = torch.export.export(model, (x,))', 'fixed graph'],
      ['onnx', 'torch.onnx.export(model, (x,), "m.onnx")', 'shared format'],
      ['phone', 'to_edge(ep).to_executorch()', 'ExecuTorch'],
      ['no grad run', 'with torch.inference_mode():', 'fast predict'],
    ]),
  ],
};

export default stage;
