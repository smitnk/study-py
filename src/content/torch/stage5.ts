import type { Stage } from '../../types';
import { t, sym, vis, code, quiz, tryIt, cs } from './h';

const stage: Stage = {
  id: 'torch-5',
  title: 'Vision and language',
  goal: 'Understand convolution, pooling, embeddings and attention by running them.',
  lessons: [
    {
      id: 'torch-5-1',
      title: 'Convolution = a 2D filter',
      minutes: 15,
      steps: [
        t('You know a **FIR filter**: a small set of coefficients slides along a signal. At each place: multiply, then add.\n\nA **convolution** on an image is the same in 2D. A small table (the **kernel**) slides over the picture. At each place: multiply with the pixels, add.\n\nA kernel can find edges. The network learns the kernel numbers.', 'FIR filter, but in 2D'),
        sym('kernel', 'kernel', 'The small table of weights that slides over the image.', 'FIR filter coefficients.', 'k = np.array([[-1, 0, 1]])', 'Thinking the kernel is fixed. In a CNN it is learned.'),
        sym('img[i:i+3, j:j+3]', 'patch', 'A small window cut out of the image.', 'One window of samples under the filter.', 'patch = img[0:3, 0:3]', 'Wrong stop number. The stop is not included.'),
        sym('(patch * k).sum()', 'multiply, then add', 'Place by place multiply, then add all.', 'One output sample of a FIR filter.', 'out[i, j] = (patch * k).sum()', 'Using @ here. We want * then sum.', 'In this line * is place by place. @ would be matrix multiply and gives a different result.'),
        vis('tensor', { shape: [5, 5], values: [0, 0, 9, 9, 9, 0, 0, 9, 9, 9, 0, 0, 9, 9, 9, 0, 0, 9, 9, 9, 0, 0, 9, 9, 9] }, 'A 5 by 5 image. Dark on the left, bright on the right. There is a vertical edge.'),
        vis('circuit', { label: 'FIR filter: out[n] = sum( k[i] * x[n-i] )' }, 'A conv2d is a FIR filter with two axes.'),
        code(`import numpy as np
img = np.zeros((5, 5))
img[:, 2:] = 9
k = np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]])
out = np.zeros((3, 3))
for i in range(3):
    for j in range(3):
        patch = img[i:i + 3, j:j + 3]
        out[i, j] = (patch * k).sum()
print(out.tolist())`, [
          'Edge finder with NumPy. Run it.',
          'A 5 by 5 black image.',
          'Columns 2 and on are bright (9). An edge sits between column 1 and 2.',
          'The Sobel kernel. It finds vertical edges.',
          'Room for the answer. 5 - 3 + 1 = 3 by 3.',
          'Slide down.',
          'Slide right.',
          'Cut a 3 by 3 window.',
          'Multiply with the kernel, add up.',
          'Rows are [36.0, 36.0, 0.0]. Big numbers where the edge is.',
        ]),
        code(`import torch
from torch import nn
conv = nn.Conv2d(in_channels=1, out_channels=1, kernel_size=3)
x = torch.rand(1, 1, 5, 5)
y = conv(x)
print(y.shape)
print(conv.weight.shape)`, [
          'Real PyTorch (read only).',
          'Bring in nn.',
          'Conv2d: a learned 3 by 3 filter. 1 channel in, 1 channel out.',
          'Image shape: (batch, channels, height, width).',
          'Run the filter.',
          'Prints torch.Size([1, 1, 3, 3]). Same as our 3 by 3 output.',
          'Weights: torch.Size([1, 1, 3, 3]). The network learns these 9 numbers.',
        ]),
        vis('d2-wave', {"kind": "conv", "values": [0, 0, 0, 9, 9, 9, 0, 0], "kernel": [1, 0, -1]}, "Kernel [1, 0, -1] slides along a row. It shouts where the edge is. This is a FIR filter."),
        vis('d2-pipeline', {"item": "image", "stages": [{"label": "Conv2d", "sub": "3x3 filters", "out": "feature maps"}, {"label": "ReLU", "sub": "clip < 0", "out": "feature maps"}, {"label": "MaxPool", "sub": "2x2", "out": "half size"}, {"label": "Linear", "sub": "flatten", "out": "class scores"}]}, "A small CNN: filter, clip, shrink, decide."),
        quiz('A 5 by 5 image and a 3 by 3 kernel (no padding). Output size?', ['5 by 5', '3 by 3', '2 by 2'], 1, '5 - 3 + 1 = 3 on each side.'),
        quiz('In a CNN, who picks the kernel numbers?', ['You, by hand', 'Training (backprop)', 'The image file'], 1, 'The kernel weights are knobs. Training turns them.'),
        tryIt('img = arange(16) shaped 4 by 4. Slide a 2 by 2 kernel of ones over it (no padding). Output is 3 by 3. Print out.tolist().', 'import numpy as np\nimg = np.arange(16).reshape(4, 4)\nk = np.ones((2, 2))\nout = np.zeros((3, 3))\nfor i in range(3):\n    for j in range(3):\n        # cut the 2 by 2 patch, multiply by k, add\n        pass\nprint(out.tolist())\n', { expectOutput: '[[10.0, 14.0, 18.0], [26.0, 30.0, 34.0], [42.0, 46.0, 50.0]]' }, 'patch = img[i:i + 2, j:j + 2]   out[i, j] = (patch * k).sum()', 'import numpy as np\nimg = np.arange(16).reshape(4, 4)\nk = np.ones((2, 2))\nout = np.zeros((3, 3))\nfor i in range(3):\n    for j in range(3):\n        patch = img[i:i + 2, j:j + 2]\n        out[i, j] = (patch * k).sum()\nprint(out.tolist())'),
      ],
    },
    {
      id: 'torch-5-2',
      title: 'Pooling and a small CNN',
      minutes: 12,
      steps: [
        t('After a filter, the picture is still big. **Pooling** makes it smaller.\n\n**Max pooling** looks at a small block and keeps only the biggest number. Like a peak detector over each window.\n\nSmaller picture = less math, and the network cares less about exact position.', 'Keep the peak'),
        sym('max', 'max pooling', 'Keep the biggest number in each block.', 'A peak detector.', 'img[0:2, 0:2].max()', 'Using mean when you want max. Mean is average pooling.'),
        sym('stride', 'stride', 'How far the window jumps each time.', 'The step between filter positions.', 'stride=2', 'Forgetting that stride 2 halves the size.'),
        sym('channels', 'channels', 'Many filters give many output pictures. Each is a channel.', 'Many FIR filters on the same signal, each with its own output wire.', 'nn.Conv2d(1, 8, 3)', 'Mixing up in_channels and out_channels.'),
        vis('boxes', { items: ['1', '3', '2', '0', '4', '2', '1', '5'], highlight: [0, 2], label: 'block (1, 3, 4, 2) keeps 4' }, 'Max pooling keeps the biggest number of each block.'),
        code(`import numpy as np
img = np.array([[1, 3, 2, 0], [4, 2, 1, 5], [0, 1, 7, 2], [3, 2, 4, 6]])
out = np.zeros((2, 2), dtype=int)
for i in range(2):
    for j in range(2):
        out[i, j] = img[2 * i:2 * i + 2, 2 * j:2 * j + 2].max()
print(out.tolist())`, [
          'Max pooling 2 by 2 with NumPy. Run it.',
          'A 4 by 4 picture.',
          'The answer is 2 by 2.',
          'Over each output row.',
          'And each output column.',
          'Cut a 2 by 2 block and keep its max.',
          'Prints [[4, 5], [3, 7]].',
        ]),
        code(`import torch
from torch import nn
net = nn.Sequential(
    nn.Conv2d(1, 8, kernel_size=3),
    nn.ReLU(),
    nn.MaxPool2d(2),
    nn.Flatten(),
    nn.Linear(8 * 13 * 13, 10),
)
x = torch.rand(4, 1, 28, 28)
print(net(x).shape)`, [
          'Real PyTorch (read only). A small image classifier.',
          'Bring in nn.',
          'A chain of stages.',
          '8 filters. 28 becomes 26 (28 - 3 + 1).',
          'Diode.',
          'Max pool 2: 26 becomes 13.',
          'Flatten the 8 pictures into one long list.',
          '8 x 13 x 13 numbers in, 10 class scores out.',
          'End of the chain.',
          '4 pictures, 1 channel, 28 by 28 pixels.',
          'Prints torch.Size([4, 10]).',
        ]),
        t('**Size rule.** For a conv: out = (in - kernel + 2 x padding) / stride + 1.\n\nExample: in 28, kernel 3, padding 0, stride 1 gives 26.', 'Size rule'),
        vis('d2-code-trace', {"code": "import numpy as np\nx = np.array([1, 3, 2, 0, 4, 2, 1, 5])\nb = x.reshape(4, 2)\np = b.max(axis=1)\nprint(p.tolist())", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"x": "array([1, 3, 2, 0, 4, 2, 1, 5])"}}, {"line": 3, "vars": {"x": "array([1, 3, 2, 0, 4, 2, 1, 5])", "b": "array([[1, 3], [2, 0], [4, 2], [1, 5]])"}}, {"line": 4, "vars": {"x": "array([1, 3, 2, 0, 4, 2, 1, 5])", "b": "array([[1, 3], [2, 0], [4, 2], [1, 5]])", "p": "array([3, 2, 4, 5])"}}, {"line": 5, "vars": {"x": "array([1, 3, 2, 0, 4, 2, 1, 5])", "b": "array([[1, 3], [2, 0], [4, 2], [1, 5]])", "p": "array([3, 2, 4, 5])"}, "out": "[3, 2, 4, 5]"}]}, "Cut into blocks of 2. Keep the biggest of each block."),
        quiz('Max pool 2 on a 26 by 26 picture. Result size?', ['26 by 26', '13 by 13', '52 by 52'], 1, 'The window is 2 and stride is 2. Half of 26 is 13.'),
        quiz('What does flatten do?', ['Makes the image bright', 'Turns many pictures into one long list', 'Deletes data'], 1, 'The last Linear layer wants a flat list of numbers.'),
        tryIt('Do max pooling 2 by 2 on this 4 by 4 picture. Fill in the one line that cuts the block and takes the max. Print out.tolist().', 'import numpy as np\nimg = np.array([[1, 3, 2, 0], [4, 2, 1, 5], [0, 1, 7, 2], [3, 2, 4, 6]])\nout = np.zeros((2, 2), dtype=int)\nfor i in range(2):\n    for j in range(2):\n        # one line here\n        pass\nprint(out.tolist())\n', { expectOutput: '[[4, 5], [3, 7]]' }, 'out[i, j] = img[2 * i:2 * i + 2, 2 * j:2 * j + 2].max()', 'import numpy as np\nimg = np.array([[1, 3, 2, 0], [4, 2, 1, 5], [0, 1, 7, 2], [3, 2, 4, 6]])\nout = np.zeros((2, 2), dtype=int)\nfor i in range(2):\n    for j in range(2):\n        out[i, j] = img[2 * i:2 * i + 2, 2 * j:2 * j + 2].max()\nprint(out.tolist())'),
      ],
    },
    {
      id: 'torch-5-3',
      title: 'Embeddings = a lookup table',
      minutes: 12,
      steps: [
        t('A computer cannot do math on words. So we first change each word to a number, called a **token id**.\n\nThen an **embedding** is a lookup table: id number = row number. Each row is a small list of numbers (a vector) that stands for the word.\n\nThe rows are knobs. Training turns them so similar words get similar rows.', 'Words to numbers'),
        sym('vocab', 'vocab (dictionary)', 'A table: word to token id.', 'A pin map: name to pin number.', "vocab = {'the': 0, 'cat': 1}", 'A word that is not in the vocab. It has no id.'),
        sym('emb[ids]', 'lookup', 'Use a list of numbers as row numbers. Get those rows.', 'Read register rows by address.', 'emb[[1, 0]]', 'Using a float as an index. Ids must be whole numbers.'),
        sym('token', 'token', 'A small piece of text: a word or part of a word.', 'One symbol in a data stream.', "['un', 'happy']", 'Thinking a token is always a whole word. Often it is a piece.'),
        vis('boxes', { items: ['the', 'cat', 'sat'], highlight: [1, 2], label: 'token ids: 0, 1, 2' }, 'Each token gets an id. The id picks a row of the table.'),
        vis('tensor', { shape: [3, 2], values: [0.1, 0.2, 0.9, 0.8, 0.4, 0.5] }, 'The embedding table: 3 words, 2 numbers each.'),
        code(`import numpy as np
vocab = {"the": 0, "cat": 1, "sat": 2}
emb = np.array([[0.1, 0.2], [0.9, 0.8], [0.4, 0.5]])
words = ["cat", "sat"]
ids = [vocab[w] for w in words]
print(ids)
print(emb[ids].tolist())`, [
          'Lookup table with NumPy. Run it.',
          'Word to id.',
          'The table: row 0 is "the", row 1 is "cat", row 2 is "sat".',
          'Our sentence.',
          'Find the id of each word.',
          'Prints [1, 2].',
          'Take rows 1 and 2. Prints [[0.9, 0.8], [0.4, 0.5]].',
        ]),
        code(`import torch
from torch import nn
emb = nn.Embedding(num_embeddings=3, embedding_dim=2)
ids = torch.tensor([1, 2])
vec = emb(ids)
print(vec.shape)
print(emb.weight.shape)`, [
          'Real PyTorch (read only).',
          'Bring in nn.',
          'A table of 3 words, 2 numbers each. Random at the start. Learned later.',
          'Token ids.',
          'Look up the rows.',
          'Prints torch.Size([2, 2]).',
          'The table: torch.Size([3, 2]).',
        ]),
        t('**Tokenizer.** Real models cut text into pieces with a method like **BPE** (byte pair encoding). Common words stay whole. Rare words are cut into parts. A tokenizer comes from a library. You do not build it by hand.', 'Where do ids come from?'),
        vis('d2-pipeline', {"item": "the cat sat", "stages": [{"label": "tokens", "sub": "split words", "out": "the | cat | sat"}, {"label": "ids", "sub": "word to number", "out": "0, 1, 2"}, {"label": "Embedding", "sub": "table lookup", "out": "3 rows"}, {"label": "vectors", "sub": "ready for model", "out": "3 x 2"}]}, "Words become ids. Ids pick rows from the table."),
        vis('d2-code-trace', {"code": "import numpy as np\nemb = np.array([[1, 0], [0, 1], [1, 1], [2, 0]])\nids = [3, 0, 2]\nrows = emb[ids]\nd = rows[0] @ rows[2]\nprint(rows.tolist())\nprint(int(d))", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"emb": "array([[1, 0], [0, 1], [1, 1], [2, 0]])"}}, {"line": 3, "vars": {"emb": "array([[1, 0], [0, 1], [1, 1], [2, 0]])", "ids": "[3, 0, 2]"}}, {"line": 4, "vars": {"emb": "array([[1, 0], [0, 1], [1, 1], [2, 0]])", "ids": "[3, 0, 2]", "rows": "array([[2, 0], [1, 0], [1, 1]])"}}, {"line": 5, "vars": {"emb": "array([[1, 0], [0, 1], [1, 1], [2, 0]])", "ids": "[3, 0, 2]", "rows": "array([[2, 0], [1, 0], [1, 1]])", "d": "2"}}, {"line": 6, "vars": {"emb": "array([[1, 0], [0, 1], [1, 1], [2, 0]])", "ids": "[3, 0, 2]", "rows": "array([[2, 0], [1, 0], [1, 1]])", "d": "2"}, "out": "[[2, 0], [1, 0], [1, 1]]"}, {"line": 7, "vars": {"emb": "array([[1, 0], [0, 1], [1, 1], [2, 0]])", "ids": "[3, 0, 2]", "rows": "array([[2, 0], [1, 0], [1, 1]])", "d": "2"}, "out": "2"}]}, "emb[ids] is just a row picker. A lookup table, like a ROM."),
        quiz('The table has 5 words and 4 numbers each. Its shape?', ['(4, 5)', '(5, 4)', '(20,)'], 1, 'One row per word: (5, 4).'),
        quiz('What is an embedding?', ['A lookup table from id to vector', 'A type of loss', 'A GPU'], 0, 'id in, row of numbers out.'),
        tryIt('emb = [[1,0],[0,1],[1,1],[2,0]]. Look up the ids [3, 0, 2] and print the rows as a list. Then print the dot product of rows 3 and 2 as an int. A dot product is a score of how much two rows agree.', 'import numpy as np\nemb = np.array([[1, 0], [0, 1], [1, 1], [2, 0]])\nids = [3, 0, 2]\n# print the rows, then the dot product of emb[3] and emb[2]\n', { expectOutput: '[[2, 0], [1, 0], [1, 1]]\n2' }, 'print(emb[ids].tolist())   print(int(emb[3] @ emb[2]))', 'import numpy as np\nemb = np.array([[1, 0], [0, 1], [1, 1], [2, 0]])\nids = [3, 0, 2]\nprint(emb[ids].tolist())\nprint(int(emb[3] @ emb[2]))'),
      ],
    },
    {
      id: 'torch-5-4',
      title: 'Attention = a weighted mixer',
      minutes: 15,
      steps: [
        t('Each word asks a question: "Which other words matter to me?"\n\n- **Q** (query): what I look for.\n- **K** (key): what each word offers.\n- **V** (value): what each word gives away.\n\nScore = Q @ K transposed. Match is high when the numbers agree. **softmax** turns scores into shares that add to 1. Then we mix the V rows with those shares.\n\nIt is a mixer where the faders move by themselves.', 'Who should I listen to?'),
        sym('.T', 'transpose', 'Flip rows and columns.', 'Swap the input side and output side of a table.', 'K.T', 'Forgetting that K.T has shape (d, n), not (n, d).'),
        sym('softmax', 'softmax', 'Turn scores into shares that sum to 1. Big score = big share.', 'Splitting power among channels.', 'w = e / e.sum(axis=1, keepdims=True)', 'Wrong axis. Each ROW must add to 1.'),
        sym('sqrt(d)', 'divide by square root of d', 'Keeps the scores from getting too big when d is big.', 'Like automatic gain control.', 'scores = Q @ K.T / np.sqrt(d)', 'Forgetting it. Softmax then becomes too sharp.'),
        vis('matmul', { a: [[1, 0], [0, 1]], b: [[1, 0], [0, 1]] }, 'Q @ K.T. High number = this query matches this key.'),
        vis('machine', { name: 'attention', inputs: ['Q', 'K', 'V'], output: 'mix of V' }, 'softmax(Q K.T / sqrt(d)) V gives a mix of the V rows.'),
        code(`import numpy as np
Q = np.array([[1.0, 0.0], [0.0, 1.0]])
K = np.array([[1.0, 0.0], [0.0, 1.0]])
V = np.array([[10.0, 0.0], [0.0, 20.0]])
d = 2
scores = Q @ K.T / np.sqrt(d)
e = np.exp(scores - scores.max(axis=1, keepdims=True))
w = e / e.sum(axis=1, keepdims=True)
out = w @ V
print(np.round(w, 3).tolist())
print(np.round(out, 2).tolist())`, [
          'Attention with NumPy. Run it.',
          'Two words ask. Each has 2 numbers.',
          'Two words offer.',
          'What they give. Word 0 gives 10, word 1 gives 20.',
          'd is the size of each vector.',
          'Scores: how well each Q matches each K.',
          'Subtract the row max, then exponent.',
          'Shares per row. Each row sums to 1.',
          'The mix: shares times V.',
          'Prints [[0.67, 0.33], [0.33, 0.67]]. Each word listens most to itself.',
          'Prints [[6.7, 6.6], [3.3, 13.4]].',
        ]),
        code(`import torch
import torch.nn.functional as F
q = torch.rand(1, 2, 4, 8)
k = torch.rand(1, 2, 4, 8)
v = torch.rand(1, 2, 4, 8)
out = F.scaled_dot_product_attention(q, k, v, is_causal=True)
print(out.shape)`, [
          'Real PyTorch (read only).',
          'The functional toolbox.',
          'Shape: (batch 1, heads 2, tokens 4, size 8).',
          'Keys, same shape.',
          'Values, same shape.',
          'One call does softmax(Q K.T / sqrt(d)) V. is_causal=True stops a word from looking at later words.',
          'Prints torch.Size([1, 2, 4, 8]). Same shape as the input.',
        ]),
        vis('d2-pipeline', {"item": "Q, K, V", "stages": [{"label": "Q @ K.T", "sub": "match scores", "out": "scores"}, {"label": "/ sqrt(d)", "sub": "keep small", "out": "scaled"}, {"label": "softmax", "sub": "shares sum to 1", "out": "weights"}, {"label": "@ V", "sub": "mix the rows", "out": "output"}]}, "Attention: score, scale, share, mix."),
        vis('d2-code-trace', {"code": "import numpy as np\nQ = np.array([[2.0, 0.0]])\nK = np.array([[1, 0], [0, 1]])\ns = Q @ K.T / np.sqrt(2)\ne = np.exp(s)\nw = e / e.sum(axis=1, keepdims=True)\nprint(w.round(3).tolist())", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"Q": "array([[2.0, 0.0]])"}}, {"line": 3, "vars": {"Q": "array([[2.0, 0.0]])", "K": "array([[1, 0], [0, 1]])"}}, {"line": 4, "vars": {"Q": "array([[2.0, 0.0]])", "K": "array([[1, 0], [0, 1]])", "s": "array([[1.4142, 0.0]])"}}, {"line": 5, "vars": {"Q": "array([[2.0, 0.0]])", "K": "array([[1, 0], [0, 1]])", "s": "array([[1.4142, 0.0]])", "e": "array([[4.1133, 1.0]])"}}, {"line": 6, "vars": {"Q": "array([[2.0, 0.0]])", "K": "array([[1, 0], [0, 1]])", "s": "array([[1.4142, 0.0]])", "e": "array([[4.1133, 1.0]])", "w": "array([[0.8044, 0.1956]])"}}, {"line": 7, "vars": {"Q": "array([[2.0, 0.0]])", "K": "array([[1, 0], [0, 1]])", "s": "array([[1.4142, 0.0]])", "e": "array([[4.1133, 1.0]])", "w": "array([[0.8044, 0.1956]])"}, "out": "[[0.804, 0.196]]"}]}, "Query matches key 0 strongly, so it gets the bigger share."),
        quiz('Each row of the softmax shares adds to?', ['0', '1', 'The number of words'], 1, 'Shares of a whole. They always sum to 1.'),
        quiz('Which part says what a word gives away?', ['Q', 'K', 'V'], 2, 'V = value. The mix output is made from V rows.'),
        tryIt('One word asks: Q = [[2.0, 0.0]]. Two words offer: K = [[1, 0], [0, 1]] and V = [[1, 0], [0, 1]]. d = 2. Compute scores, softmax per row, then out = w @ V. Print np.round(out, 3).tolist().', 'import numpy as np\nQ = np.array([[2.0, 0.0]])\nK = np.array([[1.0, 0.0], [0.0, 1.0]])\nV = np.array([[1.0, 0.0], [0.0, 1.0]])\nd = 2\n# scores, softmax, out, then print\n', { expectOutput: '[[0.804, 0.196]]' }, 'scores = Q @ K.T / np.sqrt(d)   e = np.exp(scores - scores.max(axis=1, keepdims=True))   w = e / e.sum(axis=1, keepdims=True)   out = w @ V', 'import numpy as np\nQ = np.array([[2.0, 0.0]])\nK = np.array([[1.0, 0.0], [0.0, 1.0]])\nV = np.array([[1.0, 0.0], [0.0, 1.0]])\nd = 2\nscores = Q @ K.T / np.sqrt(d)\ne = np.exp(scores - scores.max(axis=1, keepdims=True))\nw = e / e.sum(axis=1, keepdims=True)\nout = w @ V\nprint(np.round(out, 3).tolist())'),
      ],
    },
  ],
  cheatsheet: [
    cs('VISION', [
      ['filter', 'nn.Conv2d(1, 8, kernel_size=3)', '1 in, 8 out'],
      ['pool', 'nn.MaxPool2d(2)', 'halve size'],
      ['avg pool', 'nn.AdaptiveAvgPool2d(1)', 'one number'],
      ['flatten', 'nn.Flatten()', 'to one list'],
      ['norm', 'nn.BatchNorm2d(8)', 'steady levels'],
    ]),
    cs('IMAGE SHAPE', [
      ['order', 'x.shape  # (N, C, H, W)', 'batch, channel'],
      ['add batch', 'x.unsqueeze(0)', 'new first axis'],
      ['size rule', '(in - k + 2*p) // s + 1', 'conv output'],
      ['one filter', 'conv.weight.shape', '(out, in, k, k)'],
    ]),
    cs('TEXT', [
      ['table', 'nn.Embedding(vocab_size, 64)', 'id to vector'],
      ['look up', 'emb(torch.tensor([1, 2]))', 'rows by id'],
      ['tokens', 'ids = tokenizer(text)', 'text to ids'],
      ['table shape', 'emb.weight.shape', '(vocab, dim)'],
    ]),
    cs('ATTENTION', [
      ['scores', 'q @ k.transpose(-2, -1) / d ** 0.5', 'match score'],
      ['shares', 'torch.softmax(scores, dim=-1)', 'sum to 1'],
      ['mix', 'w @ v', 'weighted mix'],
      ['one call', 'F.scaled_dot_product_attention(q, k, v)', 'does all'],
      ['no peeking', 'F.scaled_dot_product_attention(q, k, v, is_causal=True)', 'causal mask'],
    ]),
    cs('TRANSFER', [
      ['load model', 'torchvision.models.resnet18(weights="DEFAULT")', 'pretrained'],
      ['freeze', 'p.requires_grad = False', 'stop learning'],
      ['new head', 'model.fc = nn.Linear(512, 3)', 'your classes'],
    ]),
  ],
};

export default stage;
