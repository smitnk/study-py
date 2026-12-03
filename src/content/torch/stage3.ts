import type { Stage } from '../../types';
import { t, sym, vis, code, quiz, tryIt, cs } from './h';

const stage: Stage = {
  id: 'torch-3',
  title: 'Neural networks',
  goal: 'Build neurons, layers and a full network. Read real nn.Module code.',
  lessons: [
    {
      id: 'torch-3-1',
      title: 'One neuron',
      minutes: 12,
      steps: [
        t('A **neuron** is a tiny circuit.\n\n1. Many inputs come in.\n2. Each input has a weight (a gain knob).\n3. Add them all up. Add a bias (a DC offset).\n4. Pass through a diode. Negative becomes 0.\n\nThat is the whole idea. A network is many of these.', 'A neuron is a small circuit'),
        sym('w', 'weight', 'A gain knob for one input. The network learns it.', 'Like a volume knob on one mixer channel.', 'w = [0.5, -1.0, 0.25]', 'Thinking weights are fixed. They are learned.'),
        sym('b', 'bias', 'A number added at the end. It shifts the result.', 'Like a DC offset.', 'out = w @ x + b', 'Forgetting the bias. The neuron then must pass through zero.'),
        sym('ReLU', 'ReLU (ideal diode)', 'If the number is negative, give 0. Else keep it.', 'An ideal diode: passes positive, blocks negative.', 'relu(-3) = 0\nrelu(2) = 2', 'Thinking ReLU makes everything positive. It cuts negatives to 0.'),
        vis('neuron', { layers: [3, 1] }, '3 inputs, 1 neuron. Each line has a weight.'),
        code(`import torch
x = torch.tensor([1.0, 2.0, 3.0])
w = torch.tensor([0.5, -1.0, 0.25])
b = torch.tensor(1.0)
out = torch.relu(w @ x + b)
print(out)`, [
          'Real PyTorch (read only).',
          'Three input signals.',
          'Three weights, one per input.',
          'The bias.',
          'Weighted sum with @, add bias, then diode: relu.',
          'Prints tensor(0.2500).',
        ]),
        code(`import numpy as np
x = np.array([1.0, 2.0, 3.0])
w = np.array([0.5, -1.0, 0.25])
b = 1.0
s = w @ x + b
out = max(s, 0.0)
print(s, out)`, [
          'Same with NumPy. Run it.',
          'Inputs.',
          'Weights.',
          'Bias.',
          'Weighted sum: 0.5 - 2.0 + 0.75 + 1.0 = 0.25.',
          'ReLU: max(s, 0) keeps positive, cuts negative.',
          'Prints 0.25 0.25.',
        ]),
        code(`import random
from micrograd import Neuron
random.seed(0)
n = Neuron(3)
print(len(n.parameters()))
print(n.nonlin)`, [
          'Bring in random, for repeatable weights.',
          'micrograd has a Neuron too. It starts with random weights.',
          'Seed makes the random weights repeat.',
          'A neuron with 3 inputs.',
          '3 weights + 1 bias = 4 parameters. Prints 4.',
          'This neuron uses ReLU. Prints True.',
        ]),
        vis('d2-wave', {"kind": "samples", "values": [0, 0, 0, 0, 0, 0, 0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]}, "ReLU on a sweep from -3 to 3. Below 0 it clips to 0. Above 0 it passes through. Like a half-wave rectifier."),
        vis('d2-code-trace', {"code": "import numpy as np\nx = np.array([2.0, -3.0])\nw = np.array([1.0, 2.0])\nb = 1.0\nz = x @ w + b\nr = max(0.0, z)\nprint(z, r)", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"x": "array([2.0, -3.0])"}}, {"line": 3, "vars": {"x": "array([2.0, -3.0])", "w": "array([1.0, 2.0])"}}, {"line": 4, "vars": {"x": "array([2.0, -3.0])", "w": "array([1.0, 2.0])", "b": "1.0"}}, {"line": 5, "vars": {"x": "array([2.0, -3.0])", "w": "array([1.0, 2.0])", "b": "1.0", "z": "-3.0"}}, {"line": 6, "vars": {"x": "array([2.0, -3.0])", "w": "array([1.0, 2.0])", "b": "1.0", "z": "-3.0", "r": "0.0"}}, {"line": 7, "vars": {"x": "array([2.0, -3.0])", "w": "array([1.0, 2.0])", "b": "1.0", "z": "-3.0", "r": "0.0"}, "out": "-3.0 0.0"}]}, "One neuron: weighted sum plus bias, then ReLU."),
        quiz('Weighted sum is -2.5. What does ReLU give?', ['-2.5', '0', '2.5'], 1, 'Negative values are cut to 0.'),
        quiz('A neuron has 5 inputs. How many numbers does it learn (weights + bias)?', ['5', '6', '10'], 1, '5 weights + 1 bias = 6.'),
        tryIt('Inputs x = [2.0, -3.0]. Weights w = [1.0, 2.0]. Bias b = 1.0. Print the weighted sum plus bias (as float). Then print the ReLU of it.', 'import numpy as np\nx = np.array([2.0, -3.0])\nw = np.array([1.0, 2.0])\nb = 1.0\n# print s then relu(s)\n', { expectOutput: '-3.0\n0.0' }, 's = float(w @ x + b)  then  print(s)  and  print(max(s, 0.0))', 'import numpy as np\nx = np.array([2.0, -3.0])\nw = np.array([1.0, 2.0])\nb = 1.0\ns = float(w @ x + b)\nprint(s)\nprint(max(s, 0.0))'),
      ],
    },
    {
      id: 'torch-3-2',
      title: 'Layers and the MLP',
      minutes: 14,
      steps: [
        t('A **layer** = many neurons side by side. They all see the same inputs.\n\nWeights of a layer fit in one table (a matrix). Then the whole layer is one `@` and one add.\n\nStack layers: the output of one is the input of the next. This is an **MLP** (multi-layer perceptron).', 'Layer = many neurons'),
        sym('W', 'weight matrix', 'A table of weights. One row per neuron.', 'Like a mixer board: rows = outputs, columns = inputs.', 'W.shape  # (3, 2)', 'Mixing up the order. Shape is (outputs, inputs).'),
        sym('Layer', 'Layer / nn.Linear', 'One layer: out = W @ x + b.', 'A bank of neurons, all fed by the same wires.', 'nn.Linear(2, 3)', 'Giving the wrong inputs count. It must match the signal size.'),
        sym('MLP', 'MLP', 'Layers in a row. Each one feeds the next.', 'Amplifier stages in cascade.', 'MLP(2, [3, 1])', 'Forgetting the last layer has no ReLU in micrograd MLP.'),
        vis('neuron', { layers: [2, 3, 1] }, 'An MLP with 2 inputs, 3 hidden neurons and 1 output.'),
        code(`import numpy as np
x = np.array([1.0, 2.0])
W = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
b = np.array([0.0, 0.0, -1.0])
s = W @ x + b
print(s.tolist())
print(np.maximum(s, 0).tolist())`, [
          'A layer with NumPy. Run it.',
          '2 inputs.',
          'W has 3 rows (3 neurons), 2 columns (2 inputs).',
          'One bias per neuron.',
          'One @ does all three weighted sums.',
          '[1.0, 2.0, 2.0].',
          'ReLU on each. Same here, all positive.',
        ]),
        code(`import torch
from torch import nn
layer = nn.Linear(2, 3)
print(layer.weight.shape)
print(layer.bias.shape)
net = nn.Sequential(nn.Linear(2, 3), nn.ReLU(), nn.Linear(3, 1))
print(net(torch.rand(4, 2)).shape)`, [
          'Real PyTorch (read only).',
          'Bring in nn, the layer toolbox.',
          'A layer: 2 inputs, 3 neurons.',
          'Weight shape: torch.Size([3, 2]).',
          'Bias shape: torch.Size([3]).',
          'Sequential = stages in a row.',
          '4 samples at once, 2 numbers each. Output shape: torch.Size([4, 1]).',
        ]),
        code(`import random
from micrograd import MLP
random.seed(0)
m = MLP(2, [3, 1])
print(len(m.parameters()))
out = m([1.0, 2.0])
print(type(out.data).__name__)`, [
          'Bring in random.',
          'micrograd MLP. Run it.',
          'Seed for repeatable weights.',
          '2 inputs, hidden layer of 3, output layer of 1.',
          '(2x3 + 3) + (3x1 + 1) = 13 parameters.',
          'Call the model like a function.',
          'The answer is a Value. Its .data is a float.',
        ]),
        vis('d2-pipeline', {"item": "x", "stages": [{"label": "Linear", "sub": "3 to 4", "out": "4 numbers"}, {"label": "ReLU", "sub": "clip < 0", "out": "4 numbers"}, {"label": "Linear", "sub": "4 to 1", "out": "1 number"}]}, "An MLP is stages in a row. Signal in, answer out."),
        vis('d2-code-trace', {"code": "import random\nfrom micrograd import MLP\nrandom.seed(1)\nmodel = MLP(3, [4, 4, 1])\nn = len(model.parameters())\nprint(n)", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {}}, {"line": 3, "vars": {}}, {"line": 4, "vars": {"model": "MLP(41 params)"}}, {"line": 5, "vars": {"model": "MLP(41 params)", "n": "41"}}, {"line": 6, "vars": {"model": "MLP(41 params)", "n": "41"}, "out": "41"}]}, "Count the knobs: (3x4+4) + (4x4+4) + (4x1+1) = 41."),
        quiz('nn.Linear(4, 2) has a weight of which shape?', ['(4, 2)', '(2, 4)', '(8,)'], 1, 'Shape is (outputs, inputs) = (2, 4).'),
        quiz('Why put a ReLU between two layers?', ['To make it look nice', 'Without it, two layers act like one', 'To save memory'], 1, 'Two linear stages in a row are just one linear stage. The diode bends the signal so layers can do more.'),
        tryIt('Make an MLP with 3 inputs and layers [4, 4, 1] using micrograd. Print how many parameters it has.', 'import random\nfrom micrograd import MLP\nrandom.seed(0)\n# make m and print the count\n', { expectOutput: '41' }, '(3x4+4) + (4x4+4) + (4x1+1) = 41. Use len(m.parameters())', 'import random\nfrom micrograd import MLP\nrandom.seed(0)\nm = MLP(3, [4, 4, 1])\nprint(len(m.parameters()))'),
      ],
    },
    {
      id: 'torch-3-3',
      title: 'nn.Module: your own network',
      minutes: 14,
      steps: [
        t('In real PyTorch, a network is a **class** that inherits from `nn.Module`.\n\nIt has two jobs:\n\n1. `__init__` builds the parts (like placing parts on a PCB).\n2. `forward` says how the signal flows through them.\n\nThen you call the model like a function: `model(x)`.', 'A network is a class'),
        sym('class', 'class', 'A blueprint to make many objects of the same kind.', 'A circuit design. Each object is one built board.', 'class Gain:\n    pass', 'Forgetting the colon at the end of the class line.'),
        sym('self', 'self', 'The object itself. It lets a method reach its own parts.', 'Like "this board" when you point at your own parts.', 'self.k = k', 'Forgetting self as the first name in def.'),
        sym('__init__', '__init__', 'Runs once when the object is made. It sets up the parts.', 'Power-on setup of the board.', 'def __init__(self, k):\n    self.k = k', 'Writing init with one underscore.'),
        sym('super().__init__()', 'super().__init__()', 'Call the parent setup first. nn.Module needs it.', 'Power the base board before adding parts.', 'super().__init__()', 'Forgetting it. Then PyTorch cannot track the layers.'),
        sym('forward', 'forward', 'The method that says how the signal flows. You write it.', 'The signal path on the schematic.', 'def forward(self, x):\n    return self.k * x', 'Calling model.forward(x). Call model(x) instead.'),
        vis('machine', { name: 'model.forward', inputs: ['x'], output: 'y' }, 'model(x) runs forward. Signal in, answer out.'),
        code(`import torch
from torch import nn
class Tiny(nn.Module):
    def __init__(self):
        super().__init__()
        self.fc1 = nn.Linear(2, 3)
        self.act = nn.ReLU()
        self.fc2 = nn.Linear(3, 1)
    def forward(self, x):
        x = self.act(self.fc1(x))
        return self.fc2(x)
model = Tiny()
y = model(torch.rand(4, 2))
print(y.shape)`, [
          'Real PyTorch (read only).',
          'Bring in nn.',
          'Our network is a class. It inherits from nn.Module.',
          'Setup: runs when we make Tiny().',
          'Call the parent setup. Never forget.',
          'Layer 1: 2 inputs to 3 neurons.',
          'The diode.',
          'Layer 2: 3 to 1.',
          'forward: the signal path.',
          'Layer 1, then diode.',
          'Then layer 2. Return the answer.',
          'Make the model.',
          'Call it like a function. This runs forward.',
          'Prints torch.Size([4, 1]).',
        ]),
        code(`class Line:
    def __init__(self, w, b):
        self.w = w
        self.b = b
    def forward(self, x):
        return self.w * x + self.b
    def __call__(self, x):
        return self.forward(x)
f = Line(2, 1)
print(f(3))`, [
          'Plain Python class. Same shape as nn.Module. Run it.',
          'Setup with two parts.',
          'Save w.',
          'Save b.',
          'forward: y = w x + b.',
          'Return it.',
          '__call__ lets us write f(3). nn.Module does this for you.',
          'It just calls forward.',
          'Make a Line with w=2, b=1.',
          'Prints 7.',
        ]),
        vis('d2-tree', {"root": {"label": "MyNet (nn.Module)", "children": [{"label": "fc1 Linear", "children": [{"label": "weight"}, {"label": "bias"}]}, {"label": "relu"}, {"label": "fc2 Linear", "children": [{"label": "weight"}, {"label": "bias"}]}]}}, "A Module holds sub-layers. Each layer holds its own knobs. parameters() walks the whole tree."),
        quiz('Which line runs the network?', ['model.forward(x)', 'model(x)', 'model.init(x)'], 1, 'Call model(x). PyTorch calls forward and does extra work for you.'),
        quiz('What happens if you forget super().__init__()?', ['Nothing', 'PyTorch cannot track the layers and gives an error', 'The model runs faster'], 1, 'nn.Module needs its own setup to list your layers and weights.'),
        tryIt('Write a class Gain. __init__(self, k) saves k. forward(self, x) returns k * x. __call__ calls forward. Make Gain(5) and print its answer for 4.', 'class Gain:\n    # write __init__, forward, __call__\n    pass\n# make g = Gain(5) and print g(4)\n', { expectOutput: '20' }, 'Copy the Line example. Use self.k * x in forward.', 'class Gain:\n    def __init__(self, k):\n        self.k = k\n    def forward(self, x):\n        return self.k * x\n    def __call__(self, x):\n        return self.forward(x)\ng = Gain(5)\nprint(g(4))'),
      ],
    },
    {
      id: 'torch-3-4',
      title: 'Data in batches: Dataset and DataLoader',
      minutes: 12,
      steps: [
        t('A model sees data in small groups called **batches**. Like reading a long signal in short windows.\n\n- **Dataset**: knows how many items, and how to get item number i.\n- **DataLoader**: hands you batches, one by one. It can also shuffle.', 'Batches'),
        sym('len()', 'len', 'How many items are in a list.', 'Count of samples in the recording.', 'len([5, 6, 7])  # 3', 'Using it on a number. Only lists, tuples, strings, tensors work.'),
        sym('xs[i:i+2]', 'slice with step', 'Take 2 items from position i.', 'A window of 2 samples.', 'xs[0:2]', 'Remember: the stop number is not included.'),
        sym('batch_size', 'batch_size', 'How many samples in one group.', 'Window length.', 'DataLoader(ds, batch_size=2)', 'The last batch can be smaller. It is normal.'),
        vis('boxes', { items: ['s0', 's1', 's2', 's3', 's4', 's5'], highlight: [0, 2], label: 'batch 1 of 3' }, 'Six samples with batch_size 2. The first window is highlighted.'),
        vis('loop', { items: ['batch 1', 'batch 2', 'batch 3'], varName: 'batch' }, 'The loop visits every batch. One lap is one epoch.'),
        code(`import torch
from torch.utils.data import Dataset, DataLoader
xs = torch.arange(6.0).reshape(6, 1)
ys = xs * 2
class Pairs(Dataset):
    def __init__(self, xs, ys):
        self.xs, self.ys = xs, ys
    def __len__(self):
        return len(self.xs)
    def __getitem__(self, i):
        return self.xs[i], self.ys[i]
loader = DataLoader(Pairs(xs, ys), batch_size=2, shuffle=True)
for xb, yb in loader:
    print(xb.shape, yb.shape)`, [
          'Real PyTorch (read only).',
          'Dataset and DataLoader live here.',
          'Six samples, one number each.',
          'The answers: double each.',
          'A Dataset class. You fill 3 methods.',
          'Save the data.',
          'Keep both parts.',
          '__len__: how many samples.',
          'Return 6.',
          '__getitem__: give sample number i.',
          'Return the input and its answer.',
          'DataLoader makes batches of 2 and shuffles the order.',
          'Loop over batches.',
          'Each batch: torch.Size([2, 1]) twice.',
        ]),
        code(`xs = [1, 2, 3, 4, 5, 6, 7]
for i in range(0, len(xs), 3):
    print(xs[i:i + 3])`, [
          '7 samples. Plain Python batching. Run it.',
          'Start at 0, 3, 6. Step 3 = batch size.',
          'Prints [1, 2, 3] then [4, 5, 6] then [7]. The last one is smaller.',
        ]),
        vis('d2-pipeline', {"item": "6 samples", "stages": [{"label": "Dataset", "sub": "item i", "out": "1 sample"}, {"label": "DataLoader", "sub": "batch_size 2", "out": "2 samples"}, {"label": "Model", "sub": "one batch", "out": "2 answers"}]}, "Dataset gives one sample. DataLoader stacks them into batches."),
        vis('d2-code-trace', {"code": "data = [1, 2, 3, 4, 5, 6, 7, 8]\nbs = 3\nfor i in range(0, len(data), bs):\n    batch = data[i:i + bs]\n    print(batch)", "steps": [{"line": 1, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]"}}, {"line": 2, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3"}}, {"line": 3, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "0"}}, {"line": 4, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "0", "batch": "[1, 2, 3]"}}, {"line": 5, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "0", "batch": "[1, 2, 3]"}, "out": "[1, 2, 3]"}, {"line": 3, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "3", "batch": "[1, 2, 3]"}}, {"line": 4, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "3", "batch": "[4, 5, 6]"}}, {"line": 5, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "3", "batch": "[4, 5, 6]"}, "out": "[4, 5, 6]"}, {"line": 3, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "6", "batch": "[4, 5, 6]"}}, {"line": 4, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "6", "batch": "[7, 8]"}}, {"line": 5, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "6", "batch": "[7, 8]"}, "out": "[7, 8]"}, {"line": 3, "vars": {"data": "[1, 2, 3, 4, 5, 6, 7, 8]", "bs": "3", "i": "6", "batch": "[7, 8]"}}]}, "The last batch is smaller. 8 does not divide by 3."),
        quiz('6 samples, batch_size 4. How many batches per epoch?', ['1', '2', '4'], 1, 'One batch of 4, one batch of 2. Total 2.'),
        quiz('What does shuffle=True do?', ['Sorts the data', 'Mixes the order every epoch', 'Deletes data'], 1, 'Random order each lap helps the model learn without a pattern of order.'),
        tryIt('data = [1, 2, 3, 4, 5, 6, 7, 8]. Batch size 3. Print each batch as a list, one per line.', 'data = [1, 2, 3, 4, 5, 6, 7, 8]\nbs = 3\n# loop over batches and print each\n', { expectOutput: '[1, 2, 3]\n[4, 5, 6]\n[7, 8]' }, 'for i in range(0, len(data), bs):  print(data[i:i + bs])', 'data = [1, 2, 3, 4, 5, 6, 7, 8]\nbs = 3\nfor i in range(0, len(data), bs):\n    print(data[i:i + bs])'),
      ],
    },
  ],
  cheatsheet: [
    cs('LAYERS', [
      ['linear', 'nn.Linear(2, 3)', 'in 2, out 3'],
      ['diode', 'nn.ReLU()', 'cut negatives'],
      ['stages', 'nn.Sequential(a, b, c)', 'in a row'],
      ['dropout', 'nn.Dropout(0.1)', 'random off'],
      ['flatten', 'nn.Flatten()', 'make it flat'],
    ]),
    cs('MODULE', [
      ['class', 'class Net(nn.Module):', 'blueprint'],
      ['setup', 'super().__init__()', 'call parent'],
      ['signal path', 'def forward(self, x):', 'you write it'],
      ['run', 'y = model(x)', 'calls forward'],
      ['weights', 'model.parameters()', 'all knobs'],
    ]),
    cs('DATA', [
      ['dataset', 'class D(Dataset):', '3 methods'],
      ['size', 'def __len__(self):', 'sample count'],
      ['one item', 'def __getitem__(self, i):', 'sample i'],
      ['loader', 'DataLoader(ds, batch_size=32, shuffle=True)', 'make batches'],
      ['loop', 'for xb, yb in loader:', 'each batch'],
    ]),
    cs('INSPECT', [
      ['weight shape', 'layer.weight.shape', '(out, in)'],
      ['count knobs', 'sum(p.numel() for p in model.parameters())', 'total params'],
      ['print model', 'print(model)', 'layer list'],
      ['names', 'model.state_dict().keys()', 'weight names'],
    ]),
  ],
};

export default stage;
