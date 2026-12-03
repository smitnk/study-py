import type { Stage } from '../../types';
import { t, sym, vis, code, quiz, tryIt, cs } from './h';

const stage: Stage = {
  id: 'torch-1',
  title: 'Tensors: number boxes',
  goal: 'Make, shape, slice and add up tensors. Know what @ and * do.',
  lessons: [
    {
      id: 'torch-1-1',
      title: 'A tensor is a box of numbers',
      minutes: 12,
      steps: [
        t('A **tensor** is a box of numbers.\n\nThink of a signal. One number is one voltage reading. A list of numbers is one channel over time. A table is many channels. More axes means more channels of channels.\n\nPyTorch uses tensors for everything.', 'What is a tensor?'),
        t('**Important.** Real PyTorch is not inside this phone. NumPy is.\n\nNumPy has the same idea. So we learn the idea with NumPy and read real PyTorch code next to it.\n\nIn real PyTorch you write `torch.tensor(...)`. Here we use `np.array(...)`. Same idea.\n\nReal code is marked **read only**. You run the NumPy code.', 'How we learn here'),
        sym('import', 'import', 'Bring a toolbox into your program.', 'Like plugging a tool kit into your bench.', 'import numpy as np\nimport torch', 'Forgetting to import. Then the name is not known (NameError).'),
        sym('np', 'np (short name)', 'A short nickname for numpy. We write np.array instead of numpy.array.', 'Like writing R1 for resistor number 1.', 'import numpy as np\na = np.array([1, 2])', 'Writing np before import numpy as np.'),
        sym('.shape', 'shape', 'The size of the box. How many in each axis.', 'Like the size label on a PCB: 2 rows by 3 columns.', 'a.shape  # (2, 3)', 'Writing a.shape() with brackets. shape is a value, not a call.'),
        sym('dtype', 'dtype', 'The kind of number inside: whole number or decimal.', 'Like the resolution of an ADC: int or float.', 'a.dtype  # int64 or float32', 'Mixing int and float without knowing. Decimals need float.'),
        vis('tensor', { shape: [2, 3], values: [1, 2, 3, 4, 5, 6] }, 'Shape (2, 3): 2 rows, 3 columns. Six cubes.'),
        code(`import torch
a = torch.tensor([[1, 2, 3], [4, 5, 6]])
print(a.shape)
print(a.dtype)
print(a.device)`, [
          'Real PyTorch (read only). Bring in torch.',
          'Make a tensor with 2 rows and 3 columns.',
          'Shape: torch.Size([2, 3]).',
          'dtype: torch.int64 (whole numbers).',
          'device: cpu. The place where the numbers live. A GPU is another place.',
        ]),
        code(`import numpy as np
a = np.array([[1, 2, 3], [4, 5, 6]])
print(a.shape)
print(a.ndim)
print(a.size)`, [
          'Same idea with NumPy. You can run this.',
          'np.array makes the box. Same as torch.tensor.',
          'Prints (2, 3).',
          'ndim = number of axes. Prints 2.',
          'size = how many numbers in total. Prints 6.',
        ]),
        t('**device** is only an idea here. On a PC, tensors can live on the CPU or a GPU. Math between two devices fails. This phone course only uses the CPU.', 'Device'),
        vis('d2-wave', {"kind": "samples", "values": [0.0, 0.7, 1.0, 0.7, 0.0, -0.7, -1.0, -0.7]}, "A tensor of 8 numbers is a signal sampled 8 times. Shape (8,)."),
        vis('d2-code-trace', {"code": "import numpy as np\na = np.array([[1, 2, 3], [4, 5, 6]])\nprint(a.shape)\nprint(a.ndim)\nprint(a.size)", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"a": "array([[1, 2, 3], [4, 5, 6]])"}}, {"line": 3, "vars": {"a": "array([[1, 2, 3], [4, 5, 6]])"}, "out": "(2, 3)"}, {"line": 4, "vars": {"a": "array([[1, 2, 3], [4, 5, 6]])"}, "out": "2"}, {"line": 5, "vars": {"a": "array([[1, 2, 3], [4, 5, 6]])"}, "out": "6"}]}, "Step through the code. Watch a, and what each print shows."),
        quiz('A tensor has shape (3, 4). How many numbers are inside?', ['7', '12', '3', '4'], 1, '3 rows times 4 columns = 12 numbers.'),
        quiz('In real PyTorch you write torch.tensor(...). What is the NumPy twin?', ['np.array(...)', 'np.shape(...)', 'import(...)'], 0, 'np.array makes the same kind of box.'),
        tryIt('Make a NumPy array with 2 rows and 4 columns: first row 1 2 3 4, second row 5 6 7 8. Print its shape.', 'import numpy as np\n# make the array a\n# print its shape\n', { expectOutput: '(2, 4)' }, 'a = np.array([[1, 2, 3, 4], [5, 6, 7, 8]]) then print(a.shape)', 'import numpy as np\na = np.array([[1, 2, 3, 4], [5, 6, 7, 8]])\nprint(a.shape)'),
      ],
    },
    {
      id: 'torch-1-2',
      title: 'Making tensors',
      minutes: 12,
      steps: [
        t('Now we make boxes without typing every number.\n\nZeros, ones, a counting list, evenly spaced points, and random numbers.', 'Make boxes fast'),
        sym('zeros', 'zeros', 'A box full of 0. You give the shape.', 'Like a cleared register: all bits 0.', 'np.zeros((2, 3))', 'Writing np.zeros(2, 3). The shape needs its own brackets: (2, 3).'),
        sym('ones', 'ones', 'A box full of 1.', 'Like all switches ON.', 'np.ones((2, 3))', 'Same bracket mistake as zeros.'),
        sym('arange', 'arange', 'Count up like a ramp. arange(5) gives 0 1 2 3 4.', 'Like a counter that stops before 5.', 'np.arange(5)', 'Thinking it includes the last number. It stops before it.'),
        sym('linspace', 'linspace', 'Evenly spaced points from start to end, both included.', 'Like sampling a ramp signal at equal time steps.', 'np.linspace(0, 1, 5)', 'Forgetting the third number is how MANY points, not step size.'),
        sym('seed', 'random seed', 'Fix the random numbers so they repeat every run.', 'Like a recorded noise tape. Same tape, same noise.', 'np.random.seed(0)\nnp.random.rand(2)', 'No seed means different numbers each run. Hard to test.'),
        code(`import torch
z = torch.zeros((2, 3))
o = torch.ones((2, 3))
r = torch.arange(5)
l = torch.linspace(0, 1, 5)
torch.manual_seed(0)
n = torch.rand((2, 3))
x = torch.zeros((2, 3), dtype=torch.float32, device="cpu")`, [
          'Real PyTorch (read only).',
          'zeros: 2 rows, 3 columns of 0.',
          'ones: all 1.',
          'arange: 0 1 2 3 4.',
          'linspace: 5 points from 0 to 1.',
          'manual_seed(0) is the torch twin of np.random.seed(0).',
          'rand: random numbers between 0 and 1.',
          'You can also choose dtype and device when you make a tensor.',
        ]),
        code(`import numpy as np
print(np.zeros((2, 3)).tolist())
print(np.ones((1, 2)).tolist())
print(np.arange(5).tolist())
print(np.linspace(0, 1, 5).tolist())`, [
          'Same ideas with NumPy. Run it.',
          'tolist() turns the box into a plain list so it prints clean.',
          'One row, two ones.',
          '[0, 1, 2, 3, 4].',
          '[0.0, 0.25, 0.5, 0.75, 1.0].',
        ]),
        vis('tensor', { shape: [2, 3], values: [0, 0, 0, 0, 0, 0] }, 'zeros((2, 3)) : a 2 by 3 box of zeros.'),
        t('**Random with seed.**\n\nRun `np.random.seed(0)` then `x = np.random.rand(3)`. Then `round(float(x[0]), 3)` is always **0.549**.\n\nChange the seed and the number changes.', 'Same noise tape'),
        vis('d2-code-trace', {"code": "import numpy as np\nnp.random.seed(0)\nx = np.random.rand(3)\nprint(round(float(x[0]), 3))\nz = np.zeros((2, 3))\nprint(z.shape)", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {}}, {"line": 3, "vars": {"x": "array([0.5488, 0.7152, 0.6028])"}}, {"line": 4, "vars": {"x": "array([0.5488, 0.7152, 0.6028])"}, "out": "0.549"}, {"line": 5, "vars": {"x": "array([0.5488, 0.7152, 0.6028])", "z": "array([[0.0, 0.0, 0.0], [0.0, 0.0, 0.0]])"}}, {"line": 6, "vars": {"x": "array([0.5488, 0.7152, 0.6028])", "z": "array([[0.0, 0.0, 0.0], [0.0, 0.0, 0.0]])"}, "out": "(2, 3)"}]}, "Same seed, same numbers. x[0] is always 0.549."),
        quiz('np.arange(4) gives which numbers?', ['1 2 3 4', '0 1 2 3', '0 1 2 3 4'], 1, 'arange starts at 0 and stops before 4.'),
        quiz('Why use a random seed?', ['To make it faster', 'So the random numbers repeat', 'To make numbers bigger'], 1, 'Same seed = same numbers. Good for testing.'),
        tryIt('Use np.linspace to make 5 points from 0 to 1. Print them as a list with tolist().', 'import numpy as np\n# make the points and print\n', { expectOutput: '[0.0, 0.25, 0.5, 0.75, 1.0]' }, 'print(np.linspace(0, 1, 5).tolist())', 'import numpy as np\nprint(np.linspace(0, 1, 5).tolist())'),
      ],
    },
    {
      id: 'torch-1-3',
      title: 'Reshape, index and slice',
      minutes: 14,
      steps: [
        t('The same numbers can sit in different shapes. Like 12 resistors in one row, or in 3 rows of 4.\n\n**Reshape** changes the shape. The numbers stay.', 'Same numbers, new shape'),
        sym('reshape', 'reshape', 'Pour the same numbers into a new grid.', 'Like rewiring a row of 12 LEDs into a 3 by 4 panel.', 'a.reshape(3, 4)', 'The new shape must hold the same count. 12 fits 3x4, not 3x5.'),
        sym('[ ]', 'index brackets', 'Pick one item. Counting starts at 0.', 'Like register address 0, 1, 2.', 'a[0]  # first row', 'Using 1 for the first item. It is 0.'),
        sym(':', 'colon (slice)', 'Take a range. Alone it means "take all".', 'Like selecting all channels on a scope.', 'a[:, 1]  # all rows, column 1', 'Forgetting the stop is NOT included: a[0:2] is items 0 and 1.', 'In Python lists, a[1:3] is a slice. In Rust, a colon means a type: x: i32. In a Python dict, a colon joins key: value.'),
        sym('...', 'ellipsis', 'Means "all the middle axes". Saves typing in big tensors.', 'Like "and so on" for axes you do not care about.', 'x[..., 0]  # last axis, item 0', 'Using it twice in one index. Only one ... is allowed.', 'In Python ... is called Ellipsis. In PyTorch it fills the middle axes. In Rust, .. is a range, not the same thing.'),
        code(`import torch
a = torch.arange(12).reshape(3, 4)
print(a[0])
print(a[:, 1])
print(a[1:, :2])
x = torch.zeros(2, 3, 4)
print(x[..., 0].shape)`, [
          'Real PyTorch (read only).',
          'Make 0..11 and shape it 3 rows by 4 columns.',
          'Row 0.',
          'Column 1. The colon before the comma means all rows.',
          'Rows from 1 on, columns before 2.',
          'A 3-axis tensor, shape (2, 3, 4).',
          '... means all middle axes. Last axis item 0. Shape is (2, 3).',
        ]),
        code(`import numpy as np
a = np.arange(12).reshape(3, 4)
print(a[0].tolist())
print(a[:, 1].tolist())
print(a[1:, :2].tolist())
x = np.zeros((2, 3, 4))
print(x[..., 0].shape)`, [
          'Same with NumPy. Run it.',
          'a is 3 rows by 4 columns: 0..11.',
          '[0, 1, 2, 3].',
          '[1, 5, 9]. Column 1 from every row.',
          '[[4, 5], [8, 9]].',
          'Shape (2, 3, 4).',
          'Prints (2, 3).',
        ]),
        vis('boxes', { items: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], highlight: [4, 8], label: 'a.reshape(-1)[4:8] = row 1' }, 'Flat list of 12. The slice 4:8 is row 1 when shape is 3x4.'),
        vis('tensor', { shape: [3, 4], values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }, 'The same 12 numbers as a 3 by 4 box.'),
        vis('d2-memory', {"frames": [{"name": "globals", "vars": [{"name": "a", "value": "", "ref": "h1"}, {"name": "b", "value": "", "ref": "h1"}, {"name": "c", "value": "", "ref": "h2"}]}], "heap": [{"id": "h1", "kind": "list", "items": ["0", "1", "2", "3"]}, {"id": "h2", "kind": "list", "items": ["0", "1", "2", "3"]}]}, "a = arange(4); b = a.reshape(2, 2) is a VIEW: same numbers, new shape. c = b.copy() is a new box. Change b and a changes too."),
        vis('d2-code-trace', {"code": "import numpy as np\na = np.arange(12).reshape(3, 4)\nprint(a[0].tolist())\nprint(a[:, 1].tolist())\nprint(a[1:, :2].tolist())", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"a": "array([[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]])"}}, {"line": 3, "vars": {"a": "array([[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]])"}, "out": "[0, 1, 2, 3]"}, {"line": 4, "vars": {"a": "array([[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]])"}, "out": "[1, 5, 9]"}, {"line": 5, "vars": {"a": "array([[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]])"}, "out": "[[4, 5], [8, 9]]"}]}, "Slices are just picks from the 3 by 4 grid."),
        quiz('For a = arange(12).reshape(3, 4), what is a[:, 1]?', ['Row 1', 'Column 1', 'Item 1 of the flat list'], 1, 'The colon before the comma takes all rows. Then column 1.'),
        quiz('Which reshape is allowed for 12 numbers?', ['(5, 3)', '(2, 6)', '(4, 4)'], 1, '2 times 6 = 12. The count must match.'),
        tryIt('Make arange(12) shaped 3 rows by 4 columns. Print the last column (column 3) as a list.', 'import numpy as np\na = np.arange(12).reshape(3, 4)\n# print last column with tolist()\n', { expectOutput: '[3, 7, 11]' }, 'Use a[:, 3].tolist()', 'import numpy as np\na = np.arange(12).reshape(3, 4)\nprint(a[:, 3].tolist())'),
      ],
    },
    {
      id: 'torch-1-4',
      title: 'Math: * vs @, broadcasting, sum',
      minutes: 15,
      steps: [
        t('Two ways to multiply:\n\n- `*` multiplies each pair, place by place.\n- `@` is the **weighted sum**, row times column. Like a mixer.\n\nThis is the most important idea in neural networks.', 'Two kinds of multiply'),
        sym('*', 'star (element-wise)', 'Multiply matching places one by one.', 'Like gain per channel: ch1 x gain1, ch2 x gain2.', '[1,2] * [3,4] = [3, 8]', 'Thinking * is matrix multiply. It is not.', 'In Python lists, [1,2] * 3 repeats the list. In NumPy and PyTorch, * is place by place. In Rust, * also dereferences: *x.'),
        sym('@', 'at (matrix multiply)', 'Row times column, then add. A weighted sum.', 'Like a mixer: each output = sum of inputs x weights.', 'A @ B', 'Shapes must fit: (2,3) @ (3,4) works. (2,3) @ (2,3) fails.', 'In Python, @ also starts a decorator (@property). In Rust, @ binds a name in a pattern. In PyTorch, @ is matrix multiply.'),
        vis('matmul', { a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] }, 'A @ B. Each result = one row of A times one column of B, then add.'),
        code(`import torch
a = torch.tensor([[1., 2.], [3., 4.]])
b = torch.tensor([[5., 6.], [7., 8.]])
print(a * b)
print(a @ b)
print(a + torch.tensor([10., 20.]))
print(a.sum(), a.mean(), a.max(), a.argmax())`, [
          'Real PyTorch (read only).',
          'a, 2 by 2 floats.',
          'b, 2 by 2 floats.',
          'Place by place: [[5, 12], [21, 32]].',
          'Matrix multiply: [[19, 22], [43, 50]].',
          'Broadcasting. The row [10, 20] is added to every row of a.',
          'Sum, mean, biggest value, and WHERE the biggest is.',
        ]),
        code(`import numpy as np
a = np.array([[1, 2], [3, 4]])
b = np.array([[5, 6], [7, 8]])
print((a * b).tolist())
print((a @ b).tolist())
print((a + np.array([10, 20])).tolist())
print(a.sum(), a.mean(), a.max(), a.argmax())`, [
          'Same with NumPy. Run it.',
          'a.',
          'b.',
          '[[5, 12], [21, 32]].',
          '[[19, 22], [43, 50]]. First: 1x5 + 2x7 = 19.',
          '[[11, 22], [13, 24]]. The small row stretches to fit.',
          '10 2.5 4 3. argmax is the flat position of the biggest: 3.',
        ]),
        t('**Broadcasting** = a small box stretches to match a big box. Like one DC offset added to every sample.\n\nRule: from the last axis backward, sizes must be equal, or one of them is 1.', 'Broadcasting'),
        sym('sum / mean / max / argmax', 'reductions', 'Squash many numbers into one: total, average, biggest, place of the biggest.', 'Like a meter: total power, average level, peak, peak position.', 'a.sum()\na.argmax()', 'argmax gives the place, not the value. max gives the value.'),
        vis('d2-compare', {"left": {"title": "* place by place", "code": "a = np.array([1, 2])\nb = np.array([3, 4])\nprint(a * b)\nprint(a @ b)"}, "right": {"title": "@ weighted sum", "code": "# [1*3, 2*4]\n# [3, 8]\n# 1*3 + 2*4\n# 11"}, "notes": ["Two small boxes.", "Second box.", "* gives [3, 8]. One result per place.", "@ gives 11. Multiply, then ADD. One number."]}, "Star keeps the shape. At adds everything up."),
        vis('d2-compare', {"left": {"title": "Python decorator", "code": "class Box:\n    @property\n    def area(self):\n        return self.w * self.h"}, "right": {"title": "PyTorch matmul", "code": "# A and B are tensors\nC = A @ B\n# (2,3) @ (3,4)\n# gives (2,4)"}, "notes": ["Left: a class. Right: two tensors.", "!Same @ sign, two jobs. Left: decorator. Right: matrix multiply.", "Left: the decorated def. Right: the shapes.", "Left: the body. Right: result shape (2,4)."]}, 'Look at where the @ sits. Before a def line = decorator. Between two tensors = matmul.'),
        vis('d2-code-trace', {"code": "import numpy as np\nA = np.array([[1, 2], [3, 4]])\nv = np.array([1, 0])\nr = A @ v\nprint(r.tolist())\nprint(A.sum())", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"A": "array([[1, 2], [3, 4]])"}}, {"line": 3, "vars": {"A": "array([[1, 2], [3, 4]])", "v": "array([1, 0])"}}, {"line": 4, "vars": {"A": "array([[1, 2], [3, 4]])", "v": "array([1, 0])", "r": "array([1, 3])"}}, {"line": 5, "vars": {"A": "array([[1, 2], [3, 4]])", "v": "array([1, 0])", "r": "array([1, 3])"}, "out": "[1, 3]"}, {"line": 6, "vars": {"A": "array([[1, 2], [3, 4]])", "v": "array([1, 0])", "r": "array([1, 3])"}, "out": "10"}]}, "A @ v picks column 0 of A. Then sum adds all four numbers."),
        quiz('Which one is the weighted sum (mixer)?', ['a * b', 'a @ b', 'a + b'], 1, '@ does row times column and adds.'),
        quiz('(2, 3) @ (3, 4) gives which shape?', ['(2, 4)', '(3, 3)', '(2, 3)'], 0, 'The middle 3 matches and disappears. Left: (2, 4).'),
        tryIt('A = [[1, 2], [3, 4]], v = [1, 0]. Print the matrix times v with @ as a list. Then print the sum of A.', 'import numpy as np\nA = np.array([[1, 2], [3, 4]])\nv = np.array([1, 0])\n# print (A @ v).tolist() then A.sum()\n', { expectOutput: '[1, 3]\n10' }, 'print((A @ v).tolist()) and print(A.sum())', 'import numpy as np\nA = np.array([[1, 2], [3, 4]])\nv = np.array([1, 0])\nprint((A @ v).tolist())\nprint(A.sum())'),
      ],
    },
  ],
  cheatsheet: [
    cs('CREATE', [
      ['from list', 'torch.tensor([[1, 2], [3, 4]])', 'from numbers'],
      ['zeros', 'torch.zeros((2, 3))', 'all 0'],
      ['ones', 'torch.ones((2, 3))', 'all 1'],
      ['ramp', 'torch.arange(5)', '0 to 4'],
      ['points', 'torch.linspace(0, 1, 5)', 'even spacing'],
      ['random', 'torch.manual_seed(0); torch.rand((2, 3))', 'repeatable noise'],
    ]),
    cs('INSPECT', [
      ['shape', 'a.shape', 'size of axes'],
      ['dtype', 'a.dtype', 'number kind'],
      ['device', 'a.device', 'cpu or gpu'],
      ['axes', 'a.ndim', 'axis count'],
      ['count', 'a.numel()', 'total numbers'],
    ]),
    cs('SELECT', [
      ['one row', 'a[0]', 'first row'],
      ['column', 'a[:, 1]', 'all rows'],
      ['range', 'a[1:, :2]', 'stop excluded'],
      ['last axis', 'x[..., 0]', 'middle axes'],
    ]),
    cs('RESHAPE', [
      ['reshape', 'a.reshape(3, 4)', 'same numbers'],
      ['flatten', 'a.reshape(-1)', 'one long row'],
      ['add axis', 'a.unsqueeze(0)', 'new axis'],
      ['swap axes', 'a.T', 'transpose'],
    ]),
    cs('MATH', [
      ['place by place', 'a * b', 'gain per item'],
      ['weighted sum', 'a @ b', 'row x column'],
      ['broadcast', 'a + torch.tensor([10., 20.])', 'small stretches'],
      ['total', 'a.sum()', 'add all'],
      ['average', 'a.mean()', 'mean level'],
      ['peak place', 'a.argmax()', 'index of max'],
    ]),
  ],
};

export default stage;
