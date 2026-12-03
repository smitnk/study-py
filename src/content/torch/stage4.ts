import type { Stage } from '../../types';
import { t, sym, vis, code, quiz, tryIt, cs } from './h';

const stage: Stage = {
  id: 'torch-4',
  title: 'The training loop',
  goal: 'Run the 4-step loop for real: forward, loss, backward, update.',
  lessons: [
    {
      id: 'torch-4-1',
      title: 'Loss = error signal',
      minutes: 11,
      steps: [
        t('A controller needs an **error signal**: how far is the output from the target?\n\nIn a neural network, this is the **loss**. Small loss = good. Training means making the loss small.', 'Loss is the error'),
        sym('MSE', 'mean squared error', 'Take each error. Square it. Take the average.', 'Like the power of the error signal.', 'mean((pred - target) ** 2)', 'Forgetting to square. Then plus and minus errors cancel.'),
        sym('mean', 'mean', 'Add all and divide by how many.', 'Average level of a signal.', 'np.mean(a)', 'Using sum when you want the average.'),
        sym('pred', 'pred and target', 'pred is what the model says. target is the right answer.', 'Output and setpoint.', 'error = pred - target', 'Swapping them. For MSE the sign does not matter, but be clear.'),
        vis('circuit', { label: 'error = target - output  (feedback loop)' }, 'The error signal feeds back to adjust the knobs.'),
        code(`import torch
from torch import nn
pred = torch.tensor([2.0, 3.0])
target = torch.tensor([1.0, 5.0])
loss_fn = nn.MSELoss()
print(loss_fn(pred, target))`, [
          'Real PyTorch (read only).',
          'Bring in nn.',
          'What the model said.',
          'The right answers.',
          'MSELoss is a ready-made error meter.',
          'Prints tensor(2.5000). Errors 1 and -2. Squares 1 and 4. Average 2.5.',
        ]),
        code(`import numpy as np
pred = np.array([2.0, 3.0])
target = np.array([1.0, 5.0])
err = pred - target
loss = np.mean(err ** 2)
print(err.tolist())
print(loss)`, [
          'Same by hand with NumPy. Run it.',
          'Model says.',
          'Right answers.',
          'Error for each: [1.0, -2.0].',
          'Square each error, then average.',
          'Prints [1.0, -2.0].',
          'Prints 2.5.',
        ]),
        vis('graph', { nodes: [{ id: 'p', label: 'pred', value: 2 }, { id: 't', label: 'target', value: 1 }, { id: 'e', label: 'error', value: 1 }, { id: 'l', label: 'loss', value: 1, grad: 1 }], edges: [['p', 'e'], ['t', 'e'], ['e', 'l']] }, 'pred and target make an error. The error squared is the loss.'),
        vis('d2-code-trace', {"code": "import numpy as np\npred = np.array([1.0, 2.0, 3.0])\ntarget = np.array([1.0, 3.0, 5.0])\nerr = pred - target\nsq = err ** 2\nmse = sq.mean()\nprint(round(float(mse), 3))", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"pred": "array([1.0, 2.0, 3.0])"}}, {"line": 3, "vars": {"pred": "array([1.0, 2.0, 3.0])", "target": "array([1.0, 3.0, 5.0])"}}, {"line": 4, "vars": {"pred": "array([1.0, 2.0, 3.0])", "target": "array([1.0, 3.0, 5.0])", "err": "array([0.0, -1.0, -2.0])"}}, {"line": 5, "vars": {"pred": "array([1.0, 2.0, 3.0])", "target": "array([1.0, 3.0, 5.0])", "err": "array([0.0, -1.0, -2.0])", "sq": "array([0.0, 1.0, 4.0])"}}, {"line": 6, "vars": {"pred": "array([1.0, 2.0, 3.0])", "target": "array([1.0, 3.0, 5.0])", "err": "array([0.0, -1.0, -2.0])", "sq": "array([0.0, 1.0, 4.0])", "mse": "1.6667"}}, {"line": 7, "vars": {"pred": "array([1.0, 2.0, 3.0])", "target": "array([1.0, 3.0, 5.0])", "err": "array([0.0, -1.0, -2.0])", "sq": "array([0.0, 1.0, 4.0])", "mse": "1.6667"}, "out": "1.667"}]}, "Error, square it, average it. That is MSE."),
        quiz('Why do we square the error?', ['To make it negative', 'So plus and minus errors do not cancel', 'To make training slower'], 1, 'Errors of +1 and -1 would add to 0. Squares add to 2.'),
        quiz('Loss is 0. What does that mean?', ['The model is perfect on this data', 'The model is broken', 'Training has not started'], 0, 'Zero error means pred equals target everywhere.'),
        tryIt('pred = [1.0, 2.0, 3.0], target = [1.0, 3.0, 5.0]. Compute the mean squared error. Print it rounded to 3 places.', 'import numpy as np\npred = np.array([1.0, 2.0, 3.0])\ntarget = np.array([1.0, 3.0, 5.0])\n# compute loss and print round(loss, 3)\n', { expectOutput: '1.667' }, 'loss = np.mean((pred - target) ** 2)', 'import numpy as np\npred = np.array([1.0, 2.0, 3.0])\ntarget = np.array([1.0, 3.0, 5.0])\nloss = np.mean((pred - target) ** 2)\nprint(round(float(loss), 3))'),
      ],
    },
    {
      id: 'torch-4-2',
      title: 'Gradient descent by hand',
      minutes: 14,
      steps: [
        t('Training is a **feedback control loop**.\n\n1. Look at the error.\n2. Find which way to turn the knob (the slope).\n3. Turn it a small step against the slope.\n4. Repeat.\n\nThe step size is the **learning rate**. Like the size of a knob turn. Too big: it overshoots and shakes. Too small: very slow.', 'Turn the knob, again and again'),
        sym('lr', 'learning rate', 'How big each knob step is.', 'Knob step size in a control loop.', 'lr = 0.02', 'A big lr makes the loss explode. Try smaller.'),
        sym('-=', 'minus-equals', 'Take a number and subtract from it. Update in place.', 'Turn the knob down by some amount.', 'w -= lr * grad', 'Using + by mistake. The step must go against the slope.'),
        sym('epoch', 'epoch / step', 'One full round of the loop.', 'One cycle of the feedback loop.', 'for step in range(50):', 'Thinking more steps always helps. After it settles, nothing changes.'),
        vis('flow', { nodes: [{ id: 'a', label: 'start', kind: 'start' }, { id: 'b', label: 'predict', kind: 'step' }, { id: 'c', label: 'error', kind: 'step' }, { id: 'd', label: 'slope', kind: 'step' }, { id: 'e', label: 'turn knob', kind: 'step' }, { id: 'f', label: 'small enough?', kind: 'decision' }, { id: 'g', label: 'done', kind: 'end' }], edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd' }, { from: 'd', to: 'e' }, { from: 'e', to: 'f' }, { from: 'f', to: 'b', label: 'no' }, { from: 'f', to: 'g', label: 'yes' }], path: ['a', 'b', 'c', 'd', 'e', 'f', 'b', 'c', 'd', 'e', 'f', 'g'] }, 'Predict, error, slope, turn the knob. Repeat until the error is small.'),
        t('**Our job:** find w so that w * x matches y = 3 * x.\n\nLoss = mean of (w*x - y) squared.\n\nSlope: dLoss/dw = 2 * mean( (w*x - y) * x ).\n\nWe write this by hand now. In Stage 2 autograd did it for us.', 'The slope by hand'),
        code(`import numpy as np
x = np.array([1.0, 2.0, 3.0, 4.0])
y = 3 * x
w = 0.0
lr = 0.02
for step in range(50):
    pred = w * x
    grad = 2 * np.mean((pred - y) * x)
    w = w - lr * grad
print(round(w, 2))`, [
          'NumPy linear regression. Run it.',
          'Input signal.',
          'The right answers: 3 times x.',
          'The knob w starts at 0.',
          'Learning rate: small steps.',
          'Repeat 50 times.',
          'Predict with the current knob.',
          'Slope of the loss for w.',
          'Turn the knob against the slope.',
          'Prints 3.0. The knob found the answer.',
        ]),
        vis('d2-wave', {"kind": "samples", "values": [21.0, 7.059, 2.373, 0.798, 0.269, 0.091, 0.031, 0.011, 0.004, 0.002, 0.001, 0.001, 0.001, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]}, "Loss at each of 30 steps of gradient descent on y = 2x + 1 (lr 0.05). It falls like a capacitor discharging."),
        vis('d2-code-trace', {"code": "import numpy as np\nx = np.array([0., 1., 2., 3.])\ny = 2 * x + 1\nw = 0.0\ndw = 2 * ((w * x - y) * x).mean()\nw = w - 0.05 * dw\nprint(round(w, 4))", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"x": "array([0.0, 1.0, 2.0, 3.0])"}}, {"line": 3, "vars": {"x": "array([0.0, 1.0, 2.0, 3.0])", "y": "array([1.0, 3.0, 5.0, 7.0])"}}, {"line": 4, "vars": {"x": "array([0.0, 1.0, 2.0, 3.0])", "y": "array([1.0, 3.0, 5.0, 7.0])", "w": "0.0"}}, {"line": 5, "vars": {"x": "array([0.0, 1.0, 2.0, 3.0])", "y": "array([1.0, 3.0, 5.0, 7.0])", "w": "0.0", "dw": "-17.0"}}, {"line": 6, "vars": {"x": "array([0.0, 1.0, 2.0, 3.0])", "y": "array([1.0, 3.0, 5.0, 7.0])", "w": "0.85", "dw": "-17.0"}}, {"line": 7, "vars": {"x": "array([0.0, 1.0, 2.0, 3.0])", "y": "array([1.0, 3.0, 5.0, 7.0])", "w": "0.85", "dw": "-17.0"}, "out": "0.85"}]}, "One knob turn: find the slope dw, then move w against it."),
        quiz('The slope is positive. Which way do we turn w?', ['Up', 'Down', 'Stay'], 1, 'Positive slope means loss rises when w rises. So go down.'),
        quiz('Loss explodes to huge numbers. What to try?', ['Bigger lr', 'Smaller lr', 'More data only'], 1, 'The steps are too big. They overshoot. Use a smaller learning rate.'),
        tryIt('Fit y = 2x + 1. x = [0, 1, 2, 3]. Start w = 0, b = 0. Use lr = 0.05 and 500 steps. Slopes: dw = 2 * mean((pred - y) * x), db = 2 * mean(pred - y). Print round(w, 2) and round(b, 2) on one line.', 'import numpy as np\nx = np.array([0.0, 1.0, 2.0, 3.0])\ny = 2 * x + 1\nw = 0.0\nb = 0.0\nlr = 0.05\nfor step in range(500):\n    pred = w * x + b\n    # find dw and db, then update w and b\n    pass\nprint(round(w, 2), round(b, 2))\n', { expectOutput: '2.0 1.0' }, 'dw = 2 * np.mean((pred - y) * x)   db = 2 * np.mean(pred - y)   then w = w - lr * dw  and  b = b - lr * db', 'import numpy as np\nx = np.array([0.0, 1.0, 2.0, 3.0])\ny = 2 * x + 1\nw = 0.0\nb = 0.0\nlr = 0.05\nfor step in range(500):\n    pred = w * x + b\n    dw = 2 * np.mean((pred - y) * x)\n    db = 2 * np.mean(pred - y)\n    w = w - lr * dw\n    b = b - lr * db\nprint(round(w, 2), round(b, 2))'),
      ],
    },
    {
      id: 'torch-4-3',
      title: 'The 4-step loop with micrograd',
      minutes: 15,
      steps: [
        t('Every PyTorch training loop has the same 4 steps:\n\n1. **Forward**: run the model, get predictions.\n2. **Loss**: measure the error.\n3. **zero_grad + backward**: wipe old slopes, then find new slopes.\n4. **step**: turn every knob a little.\n\nRepeat. This is the heart of AI.', 'The same 4 steps, always'),
        sym('zero_grad', 'zero_grad', 'Set every slope back to 0 before a new backward.', 'Wipe the chalkboard.', 'p.grad = 0.0', 'Forgetting it. Old slopes add on top of new ones.'),
        sym('.parameters()', 'parameters', 'The list of all knobs in the model.', 'All trim pots on the board.', 'for p in model.parameters():', 'Thinking it gives data. It gives the knob Values themselves.'),
        sym('optimizer.step()', 'step', 'Turn every knob a small step against its slope.', 'One tick of the control loop.', 'p.data -= lr * p.grad', 'Calling step() before backward(). The slopes are still 0.'),
        vis('loop', { items: ['forward', 'loss', 'backward', 'update'], varName: 'step' }, 'The loop: forward, loss, backward, update. Then again.'),
        code(`import torch
from torch import nn
model = nn.Linear(2, 1)
loss_fn = nn.MSELoss()
optimizer = torch.optim.SGD(model.parameters(), lr=0.05)
for epoch in range(100):
    pred = model(x)
    loss = loss_fn(pred, y)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()`, [
          'Real PyTorch (read only). x and y are your data tensors.',
          'Bring in nn.',
          'The model: one layer, 2 inputs, 1 output.',
          'The error meter.',
          'The optimizer owns the knob update. SGD = plain gradient descent.',
          'The loop.',
          '1. Forward.',
          '2. Loss.',
          '3a. Wipe old slopes.',
          '3b. New slopes.',
          '4. Turn the knobs.',
        ]),
        code(`import random
from micrograd import MLP
random.seed(1)
model = MLP(2, [4, 1])
xs = [[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]]
ys = [0.0, 1.0, 1.0, 2.0]
for step in range(100):
    preds = [model(x) for x in xs]
    loss = sum((p - y) ** 2 for p, y in zip(preds, ys))
    for p in model.parameters():
        p.grad = 0.0
    loss.backward()
    for p in model.parameters():
        p.data -= 0.05 * p.grad
    if step == 0:
        first = loss.data
print(loss.data < first)
print(loss.data < 0.05)`, [
          'The same loop, real, with micrograd. Run it.',
          'Bring in the MLP.',
          'Fixed seed. Same start every time.',
          'A network: 2 in, 4 hidden, 1 out.',
          'Four inputs.',
          'The goal: y = x1 + x2.',
          'Loop 100 times.',
          '1. Forward on every sample.',
          '2. Loss: sum of squared errors.',
          '3a. Go over every knob.',
          'Set its slope to 0. This is zero_grad.',
          '3b. Find the new slopes.',
          '4. Go over every knob.',
          'Move it against its slope. This is step.',
          'At the very first step...',
          '...remember the loss.',
          'Prints True. Loss went down.',
          'Prints True. Loss is small now.',
        ]),
        vis('d2-pipeline', {"item": "batch", "stages": [{"label": "forward", "sub": "pred = model(x)", "out": "pred"}, {"label": "loss", "sub": "loss_fn(pred, y)", "out": "one number"}, {"label": "zero_grad", "sub": "wipe old slopes", "out": "clean"}, {"label": "backward", "sub": "loss.backward()", "out": "grads"}, {"label": "step", "sub": "optimizer.step()", "out": "new knobs"}]}, "The training loop: five calls, then again. One lap = one step."),
        vis('d2-wave', {"kind": "samples", "values": [2.426, 1.761, 1.39, 1.12, 0.918, 0.764, 0.644, 0.552, 0.481, 0.425, 0.382, 0.348, 0.322, 0.3, 0.283, 0.269, 0.257, 0.246, 0.236, 0.227, 0.218, 0.21, 0.202, 0.195, 0.187, 0.18, 0.173, 0.166, 0.159, 0.153, 0.146, 0.14, 0.133, 0.128, 0.123, 0.119, 0.113, 0.11, 0.105, 0.101]}, "Real loss from 40 steps of a micrograd MLP learning to add two inputs. It goes down."),
        vis('d2-timeline', {"events": [{"t": "1", "label": "epoch 1", "lane": "epoch 1"}, {"t": "2", "label": "batches", "lane": "epoch 1"}, {"t": "3", "label": "epoch 1 done", "lane": "epoch 1"}, {"t": "3", "label": "epoch 2", "lane": "epoch 2"}, {"t": "4", "label": "batches", "lane": "epoch 2"}, {"t": "5", "label": "epoch 2 done", "lane": "epoch 2"}]}, "An epoch is one full lap over the data. Training is many laps."),
        quiz('What does optimizer.zero_grad() do?', ['Sets all weights to 0', 'Sets all slopes to 0', 'Stops training'], 1, 'It wipes the slopes. The weights stay.'),
        quiz('Put the steps in order.', ['loss, forward, step, backward', 'forward, loss, zero_grad, backward, step', 'step, forward, loss'], 1, 'Forward, loss, wipe, backward, step.'),
        tryIt('Train a single neuron to learn y = 2x. Data: xs = [[1.0],[2.0],[3.0]], ys = [2.0, 4.0, 6.0]. Use MLP(1, [1]), lr 0.02, 400 steps. Then print round(model([4.0]).data, 1). It should be near 8.', 'import random\nfrom micrograd import MLP\nrandom.seed(0)\nmodel = MLP(1, [1])\nxs = [[1.0], [2.0], [3.0]]\nys = [2.0, 4.0, 6.0]\nfor step in range(400):\n    # forward, loss, zero_grad, backward, step\n    pass\nprint(round(model([4.0]).data, 1))\n', { expectOutput: '8.0' }, 'preds = [model(x) for x in xs]   loss = sum((p - y) ** 2 for p, y in zip(preds, ys))   then zero the grads, loss.backward(), update p.data', 'import random\nfrom micrograd import MLP\nrandom.seed(0)\nmodel = MLP(1, [1])\nxs = [[1.0], [2.0], [3.0]]\nys = [2.0, 4.0, 6.0]\nfor step in range(400):\n    preds = [model(x) for x in xs]\n    loss = sum((p - y) ** 2 for p, y in zip(preds, ys))\n    for p in model.parameters():\n        p.grad = 0.0\n    loss.backward()\n    for p in model.parameters():\n        p.data -= 0.02 * p.grad\nprint(round(model([4.0]).data, 1))'),
      ],
    },
    {
      id: 'torch-4-4',
      title: 'Real loop: AdamW and CrossEntropyLoss',
      minutes: 14,
      steps: [
        t('Real projects use better tools than plain SGD.\n\n- **AdamW**: a smart optimizer. It adapts the step size for each knob.\n- **CrossEntropyLoss**: the error meter for choosing a class (cat, dog, bird).\n\nFor classes, the model outputs raw scores called **logits**. Do not apply softmax yourself. The loss does it inside.', 'Better tools'),
        sym('logits', 'logits', 'Raw scores from the last layer. One per class.', 'Raw amplifier outputs before normalizing.', 'logits = model(x)', 'Putting softmax before CrossEntropyLoss. It does that itself.'),
        sym('softmax', 'softmax', 'Turn scores into shares that add up to 1.', 'Like splitting 100 percent of power among channels.', 'p = e / e.sum()', 'Forgetting that big scores get a much bigger share.'),
        sym('AdamW', 'AdamW', 'An optimizer. Smart knob steps, with weight decay.', 'An auto-tuning knob turner.', 'torch.optim.AdamW(model.parameters(), lr=1e-3)', 'Using a very big lr. 1e-3 is a safe start.'),
        sym('train/eval', 'model.train() / model.eval()', 'train: learning mode. eval: testing mode.', 'Calibration mode and measurement mode.', 'model.eval()', 'Testing without eval(). Dropout stays active and results shake.'),
        vis('machine', { name: 'softmax', inputs: ['2.0', '1.0', '0.1'], output: '0.66  0.24  0.10' }, 'Softmax turns raw scores into shares that sum to 1.'),
        code(`import torch
from torch import nn
model = nn.Sequential(nn.Linear(4, 8), nn.ReLU(), nn.Linear(8, 3))
loss_fn = nn.CrossEntropyLoss()
opt = torch.optim.AdamW(model.parameters(), lr=1e-3)
model.train()
for xb, yb in loader:
    logits = model(xb)
    loss = loss_fn(logits, yb)
    opt.zero_grad()
    loss.backward()
    opt.step()
model.eval()
with torch.no_grad():
    pred = model(x_test).argmax(dim=1)`, [
          'Real PyTorch (read only). loader and x_test come from your data.',
          'Bring in nn.',
          'A small net: 4 inputs, 3 classes out.',
          'Loss for classes. Takes logits and class numbers.',
          'AdamW owns the knob updates.',
          'Learning mode on.',
          'Each batch from the DataLoader.',
          'Forward: logits.',
          'Loss.',
          'Wipe slopes.',
          'Find slopes.',
          'Turn knobs.',
          'Testing mode on.',
          'No slope tracking while testing.',
          'The class with the biggest logit is the answer.',
        ]),
        code(`import numpy as np
logits = np.array([2.0, 1.0, 0.1])
e = np.exp(logits - logits.max())
p = e / e.sum()
print([round(float(v), 3) for v in p])
print(round(float(-np.log(p[0])), 3))`, [
          'Softmax and cross entropy by hand. Run it.',
          'Raw scores for 3 classes.',
          'Exponent. Subtract the max first so numbers stay small.',
          'Divide by the total. Now shares sum to 1.',
          'Prints [0.659, 0.242, 0.099].',
          'If class 0 is correct, loss = -log(p[0]). Prints 0.417.',
        ]),
        vis('d2-code-trace', {"code": "import numpy as np\nlogits = np.array([1.0, 2.0, 3.0])\ne = np.exp(logits)\nshare = e / e.sum()\nloss = -np.log(share[2])\nprint(round(float(loss), 3))", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"logits": "array([1.0, 2.0, 3.0])"}}, {"line": 3, "vars": {"logits": "array([1.0, 2.0, 3.0])", "e": "array([2.7183, 7.3891, 20.0855])"}}, {"line": 4, "vars": {"logits": "array([1.0, 2.0, 3.0])", "e": "array([2.7183, 7.3891, 20.0855])", "share": "array([0.09, 0.2447, 0.6652])"}}, {"line": 5, "vars": {"logits": "array([1.0, 2.0, 3.0])", "e": "array([2.7183, 7.3891, 20.0855])", "share": "array([0.09, 0.2447, 0.6652])", "loss": "0.4076"}}, {"line": 6, "vars": {"logits": "array([1.0, 2.0, 3.0])", "e": "array([2.7183, 7.3891, 20.0855])", "share": "array([0.09, 0.2447, 0.6652])", "loss": "0.4076"}, "out": "0.408"}]}, "Softmax makes shares. The loss is minus log of the correct share."),
        vis('d2-compare', {"left": {"title": "train mode", "code": "model.train()\nloss = loss_fn(model(x), y)\nloss.backward()\noptimizer.step()"}, "right": {"title": "eval mode", "code": "model.eval()\nwith torch.no_grad():\n    pred = model(x)\n# no backward, no step"}, "notes": ["Switch the layer behaviour.", "Eval: no slopes needed.", "Train: slopes flow back.", "Train: knobs move. Eval: they stay fixed."]}, "Train changes the knobs. Eval only reads the answer."),
        quiz('Which output do you give CrossEntropyLoss?', ['Probabilities after softmax', 'Raw logits', 'Class names as words'], 1, 'Give raw logits. The loss applies softmax inside.'),
        quiz('Before testing your model, what do you call?', ['model.train()', 'model.eval()', 'opt.step()'], 1, 'eval() switches layers like Dropout to testing mode.'),
        tryIt('logits = [1.0, 2.0, 3.0]. The correct class is 2. Compute cross entropy: -log of the softmax share of class 2. Print it rounded to 3. Then print the class with the biggest logit (argmax).', 'import numpy as np\nlogits = np.array([1.0, 2.0, 3.0])\n# softmax, then loss, then argmax\n', { expectOutput: '0.408\n2' }, 'e = np.exp(logits - logits.max())   p = e / e.sum()   print(round(float(-np.log(p[2])), 3))   print(int(logits.argmax()))', 'import numpy as np\nlogits = np.array([1.0, 2.0, 3.0])\ne = np.exp(logits - logits.max())\np = e / e.sum()\nprint(round(float(-np.log(p[2])), 3))\nprint(int(logits.argmax()))'),
      ],
    },
  ],
  cheatsheet: [
    cs('LOOP', [
      ['1 forward', 'pred = model(x)', 'run model'],
      ['2 loss', 'loss = loss_fn(pred, y)', 'error signal'],
      ['3 wipe', 'optimizer.zero_grad()', 'clear slopes'],
      ['3 slopes', 'loss.backward()', 'find slopes'],
      ['4 update', 'optimizer.step()', 'turn knobs'],
    ]),
    cs('LOSS', [
      ['regression', 'nn.MSELoss()', 'numbers'],
      ['classes', 'nn.CrossEntropyLoss()', 'give logits'],
      ['by hand', 'torch.mean((pred - y) ** 2)', 'MSE formula'],
      ['read number', 'loss.item()', 'plain float'],
    ]),
    cs('OPTIMIZER', [
      ['plain', 'torch.optim.SGD(model.parameters(), lr=0.01)', 'simple steps'],
      ['smart', 'torch.optim.AdamW(model.parameters(), lr=1e-3)', 'good default'],
      ['momentum', 'torch.optim.SGD(p, lr=0.01, momentum=0.9)', 'smooth steps'],
      ['change lr', 'opt.param_groups[0]["lr"] = 1e-4', 'smaller steps'],
    ]),
    cs('MODE', [
      ['learn', 'model.train()', 'dropout on'],
      ['test', 'model.eval()', 'dropout off'],
      ['no slopes', 'with torch.no_grad():', 'faster test'],
      ['best class', 'logits.argmax(dim=1)', 'pick class'],
    ]),
    cs('CHECK', [
      ['accuracy', '(pred == y).float().mean()', 'fraction right'],
      ['softmax', 'torch.softmax(logits, dim=1)', 'shares'],
      ['loss falls?', 'print(loss.item())', 'watch it drop'],
    ]),
  ],
};

export default stage;
