import type { Stage } from '../../types';
import { t, sym, vis, code, quiz, tryIt, cs } from './h';

const stage: Stage = {
  id: 'torch-2',
  title: 'Autograd: sensitivity and backprop',
  goal: 'See how a computer finds the slope of every knob by itself.',
  lessons: [
    {
      id: 'torch-2-1',
      title: 'Derivative = sensitivity',
      minutes: 12,
      steps: [
        t('You know Ohm law: V = I x R.\n\nIf you change the current I a little, how much does V change? The answer is R. That is **dV/dI**.\n\nThis "how much does the output move" is called the **derivative**, or **slope**, or **sensitivity**.\n\nNeural networks use it to know which knob to turn.', 'Sensitivity'),
        sym('d/dx', 'derivative', 'How fast the output changes when the input changes a tiny bit.', 'Like dV/dI = R. A big R means V is very sensitive to I.', 'f(x) = x ** 2\nslope at 3 = 6', 'Mixing up the slope with the value. Slope is a rate, not a level.'),
        sym('def', 'def (define)', 'Make your own named machine. It takes input and gives output.', 'Like making a small circuit block with a name.', 'def f(x):\n    return x ** 2', 'Forgetting the colon : or the 4 spaces before return.'),
        sym('**', 'power', 'x ** 2 means x times x.', 'Like power P = I**2 * R.', '3 ** 2  # 9', 'Using ^. In Python ^ is XOR, not power.', 'In Python and PyTorch, ** is power and ^ is XOR. In Rust there is no ** at all. Use x.pow(2).'),
        vis('circuit', { label: 'V = I x R   so   dV/dI = R' }, 'Turn the current knob a little. The voltage moves R times as much.'),
        code(`def f(x):
    return x ** 2
h = 0.001
slope = (f(3 + h) - f(3)) / h
print(round(slope, 2))`, [
          'Our machine: it squares the input.',
          'Return the square.',
          'h is a tiny nudge.',
          'Slope = (output change) / (input change).',
          'Prints 6.0. Math says the slope of x squared is 2x. At x=3 that is 6.',
        ]),
        t('Computers can do this nudge test for each knob. But it is slow for millions of knobs.\n\n**Autograd** is the clever way. It finds all slopes exactly, in one backward pass.', 'Why autograd?'),
        code(`import torch
x = torch.tensor(3.0, requires_grad=True)
y = x ** 2
y.backward()
print(x.grad)`, [
          'Real PyTorch (read only).',
          'requires_grad=True means: watch this knob. We want its slope.',
          'Forward: y = x squared = 9.',
          'backward() finds the slope of y for every watched knob.',
          'x.grad is tensor(6.). Same as our nudge test.',
        ]),
        vis('d2-code-trace', {"code": "def f(x): return x ** 3\nh = 0.001\nhi = f(2 + h)\nlo = f(2 - h)\nslope = (hi - lo) / (2 * h)\nprint(round(slope, 3))", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"h": "0.001"}}, {"line": 3, "vars": {"h": "0.001"}}, {"line": 1, "vars": {"h": "0.001"}}, {"line": 4, "vars": {"h": "0.001", "hi": "8.012"}}, {"line": 1, "vars": {"h": "0.001", "hi": "8.012"}}, {"line": 5, "vars": {"h": "0.001", "hi": "8.012", "lo": "7.988", "slope": "12.0"}}, {"line": 6, "vars": {"h": "0.001", "hi": "8.012", "lo": "7.988", "slope": "12.0"}, "out": "12.0"}]}, "Nudge x a little each way. The output change divided by the nudge is the slope."),
        vis('d2-wave', {"kind": "samples", "values": [-8.0, -5.359, -3.375, -1.953, -1.0, -0.422, -0.125, -0.016, 0.0, 0.016, 0.125, 0.422, 1.0, 1.953, 3.375, 5.359, 8.0]}, "f(x) = x cubed from x = -2 to 2. Steep at the ends, flat at 0. The slope changes along the curve."),
        quiz('What does dV/dI = R tell you?', ['V is always R', 'V moves R times as much as I', 'I is R'], 1, 'The slope is R. Change I by 1, V changes by R.'),
        quiz('What does x.grad hold?', ['The slope of the output for x', 'The value of x', 'The shape of x'], 0, 'grad = gradient = slope = sensitivity.'),
        tryIt('Copy the idea. Make f(x) = x ** 3. Find the slope at x = 2 with a nudge h = 0.001, from both sides: (f(2+h) - f(2-h)) / (2*h). Print it rounded to 2 places. Math says 12.', 'def f(x):\n    return x ** 3\nh = 0.001\n# find slope and print round(slope, 2)\n', { expectOutput: '12.0' }, 'slope = (f(2 + h) - f(2 - h)) / (2 * h)', 'def f(x):\n    return x ** 3\nh = 0.001\nslope = (f(2 + h) - f(2 - h)) / (2 * h)\nprint(round(slope, 2))'),
      ],
    },
    {
      id: 'torch-2-2',
      title: 'Chain rule = cascaded gains',
      minutes: 14,
      steps: [
        t('Two amplifiers in a row. First gain is 2. Second gain is 3. Total gain = 2 x 3 = 6.\n\nThis is the **chain rule**: slopes multiply along the chain.\n\ndy/dx = (dy/du) x (du/dx)', 'Cascaded gains'),
        vis('graph', { nodes: [{ id: 'x', label: 'x', value: 1, grad: 6 }, { id: 'u', label: 'u = 2x', value: 2, grad: 3 }, { id: 'y', label: 'y = 3u', value: 6, grad: 1 }], edges: [['x', 'u'], ['u', 'y']] }, 'Forward: 1 to 2 to 6. Backward: gains 1, then 3, then 3 x 2 = 6 flow back.'),
        t('**micrograd** is a tiny autograd engine, about 100 lines. It lives in this app. Real PyTorch does the same job, just bigger and faster.\n\nIn real PyTorch you write `torch.tensor(1.0, requires_grad=True)`. Here we use `Value(1.0)`. Same idea.', 'micrograd'),
        sym('Value', 'Value', 'A number that remembers how it was made. It can find its own slopes.', 'Like a node in a circuit that remembers all wires into it.', 'from micrograd import Value\nx = Value(1.0)', 'Using a plain number. A plain number cannot do backward().'),
        sym('.data', 'data', 'The plain number inside a Value.', 'The voltage at the node.', 'x.data  # 1.0', 'Confusing .data (the value) with .grad (the slope).'),
        sym('.grad', 'grad (gradient)', 'The slope of the final answer for this Value.', 'dOutput/dThisKnob. The sensitivity.', 'x.grad  # 6.0', 'Reading .grad before calling backward(). It is 0 until then.'),
        sym('.backward()', 'backward', 'Walk backward from the answer. Fill every .grad.', 'Like tracing gain backward through the amplifier chain.', 'y.backward()', 'Calling it on a number that is not a Value.'),
        code(`from micrograd import Value
x = Value(1.0)
u = x * 2
y = u * 3
y.backward()
print(x.grad, u.grad, y.grad)`, [
          'Bring in the Value box.',
          'x is a Value with data 1.0.',
          'u = 2x. A new Value remembers it came from x.',
          'y = 3u.',
          'Walk backward. Slopes are filled in.',
          'Prints 6.0 3.0 1.0. dy/dx = 3 x 2 = 6.',
        ]),
        t('**One more rule.** If a Value is used twice, its slopes **add up**.\n\nExample: c = a * b + a. The knob `a` goes in two wires. Both wires send slope back. They add.\n\ndc/da = b + 1. dc/db = a.', 'Two wires add'),
        vis('d2-tree', {"root": {"label": "L = u ** 2", "children": [{"label": "u = s + c", "children": [{"label": "s = a * b", "children": [{"label": "a = 2"}, {"label": "b = -3"}]}, {"label": "c = 10"}]}]}}, "L = (a*b + c) ** 2 as a tree. Values flow up. Slopes flow back down."),
        vis('d2-code-trace', {"code": "from micrograd import Value\na = Value(2.0)\nb = Value(-3.0)\nc = a * b + a\nc.backward()\nprint(a.grad)\nprint(b.grad)", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"a": "V(2.0, g=0.0)"}}, {"line": 3, "vars": {"a": "V(2.0, g=0.0)", "b": "V(-3.0, g=0.0)"}}, {"line": 4, "vars": {"a": "V(2.0, g=0.0)", "b": "V(-3.0, g=0.0)", "c": "V(-4.0, g=0.0)"}}, {"line": 5, "vars": {"a": "V(2.0, g=-2.0)", "b": "V(-3.0, g=2.0)", "c": "V(-4.0, g=1.0)"}}, {"line": 6, "vars": {"a": "V(2.0, g=-2.0)", "b": "V(-3.0, g=2.0)", "c": "V(-4.0, g=1.0)"}, "out": "-2.0"}, {"line": 7, "vars": {"a": "V(2.0, g=-2.0)", "b": "V(-3.0, g=2.0)", "c": "V(-4.0, g=1.0)"}, "out": "2.0"}]}, "backward fills every grad. a.grad is -2 (b + 1). b.grad is 2 (a)."),
        quiz('Gains are 4 and 5 in a chain. What is the total slope?', ['9', '20', '1'], 1, 'Chain rule: slopes multiply. 4 x 5 = 20.'),
        quiz('When is .grad filled in?', ['When you make the Value', 'After backward()', 'After print'], 1, 'backward() fills every .grad. Before that it is 0.'),
        tryIt('Make a = Value(2.0) and b = Value(-3.0). Make c = a * b + a. Call c.backward(). Print a.grad and then b.grad on two lines.', 'from micrograd import Value\n# make a, b, c\n# backward, then print a.grad and b.grad\n', { expectOutput: '-2.0\n2.0' }, 'c = a * b + a   then   c.backward()   then print(a.grad) and print(b.grad)', 'from micrograd import Value\na = Value(2.0)\nb = Value(-3.0)\nc = a * b + a\nc.backward()\nprint(a.grad)\nprint(b.grad)'),
      ],
    },
    {
      id: 'torch-2-3',
      title: 'Backprop on a loss, in micrograd and PyTorch',
      minutes: 14,
      steps: [
        t('Now a real mini job. A knob w and a bias b. We want w * x + b to equal 1.\n\nThe **loss** is the error signal: (w * x + b - 1) squared.\n\nBackward tells us how to turn w and b to make the error smaller.', 'Error signal'),
        sym('requires_grad=True', 'requires_grad', 'Tell PyTorch: watch this tensor. Find its slope later.', 'Mark a knob as adjustable.', 'w = torch.tensor(1.0, requires_grad=True)', 'Forgetting it. Then w.grad stays None.'),
        sym('no_grad', 'with torch.no_grad():', 'Pause the slope notebook for a moment.', 'Like pausing the scope while you turn the knob by hand.', 'with torch.no_grad():\n    w -= 0.1 * w.grad', 'Changing a knob without no_grad. PyTorch gives an error.'),
        vis('graph', { nodes: [{ id: 'w', label: 'w', value: 1, grad: 6 }, { id: 'x', label: 'x', value: 2 }, { id: 'p', label: 'w*x', value: 2 }, { id: 'b', label: 'b', value: 0.5, grad: 3 }, { id: 's', label: 'p+b-1', value: 1.5, grad: 3 }, { id: 'L', label: 'loss', value: 2.25, grad: 1 }], edges: [['w', 'p'], ['x', 'p'], ['p', 's'], ['b', 's'], ['s', 'L']] }, 'Forward builds the loss 2.25. Backward gives dL/dw = 6 and dL/db = 3.'),
        code(`import torch
w = torch.tensor(1.0, requires_grad=True)
b = torch.tensor(0.5, requires_grad=True)
x = 2.0
loss = (w * x + b - 1) ** 2
loss.backward()
print(w.grad, b.grad)
with torch.no_grad():
    w -= 0.1 * w.grad`, [
          'Real PyTorch (read only).',
          'w is a watched knob.',
          'b is a watched knob.',
          'x is just a plain number.',
          'Forward: loss = (2 + 0.5 - 1) squared = 2.25.',
          'Backward: fills w.grad and b.grad.',
          'Prints tensor(6.) tensor(3.).',
          'Turn the knobs by hand. No slope tracking here.',
          'Move w against the slope. This is one step of learning.',
        ]),
        code(`from micrograd import Value
w = Value(1.0)
b = Value(0.5)
x = 2.0
loss = (w * x + b - 1) ** 2
loss.backward()
print(loss.data, w.grad, b.grad)`, [
          'Same job with micrograd. Run it.',
          'w knob.',
          'b knob.',
          'x plain number.',
          'The loss. Value supports + - * and ** so this just works.',
          'Walk backward.',
          'Prints 2.25 6.0 3.0.',
        ]),
        t('**Warning: slopes pile up.** Call backward() twice and the old slope stays. The new one adds on top.\n\nIn micrograd: w.grad is 6.0 after the first call, 12.0 after the second.\n\nThat is why every training loop clears the slopes first. In PyTorch: `optimizer.zero_grad()`. Here: `w.grad = 0.0`.', 'Slopes pile up'),
        vis('d2-code-trace', {"code": "from micrograd import Value\nw = Value(2.0)\nb = Value(1.0)\nloss = (w * 3.0 + b - 5) ** 2\nloss.backward()\nprint(w.grad, b.grad)", "steps": [{"line": 1, "vars": {}}, {"line": 2, "vars": {"w": "V(2.0, g=0.0)"}}, {"line": 3, "vars": {"w": "V(2.0, g=0.0)", "b": "V(1.0, g=0.0)"}}, {"line": 4, "vars": {"w": "V(2.0, g=0.0)", "b": "V(1.0, g=0.0)", "loss": "V(4.0, g=0.0)"}}, {"line": 5, "vars": {"w": "V(2.0, g=12.0)", "b": "V(1.0, g=4.0)", "loss": "V(4.0, g=1.0)"}}, {"line": 6, "vars": {"w": "V(2.0, g=12.0)", "b": "V(1.0, g=4.0)", "loss": "V(4.0, g=1.0)"}, "out": "12.0 4.0"}]}, "One backward call gives a slope for every knob."),
        vis('d2-compare', {"left": {"title": "micrograd", "code": "w = Value(2.0)\nloss = (w * 3 - 5) ** 2\nloss.backward()\nprint(w.grad)"}, "right": {"title": "real PyTorch", "code": "w = torch.tensor(2.0, requires_grad=True)\nloss = (w * 3 - 5) ** 2\nloss.backward()\nprint(w.grad)"}, "notes": ["Make the knob. PyTorch needs requires_grad=True.", "Same math. Same graph is recorded.", "Same call. Slopes flow back.", "Same answer: 6.0."]}, "Same idea. micrograd is a tiny copy of what PyTorch does."),
        quiz('loss = (w*x + b - 1)**2 with w=1, x=2, b=0.5. What is the loss?', ['1.5', '2.25', '6'], 1, 'w*x + b - 1 = 1.5. Squared = 2.25.'),
        quiz('Why use torch.no_grad() when you turn a knob?', ['To go faster only', 'So the knob turn is not recorded as part of the math', 'To print the slope'], 1, 'We do not want the update to be part of the slope graph.'),
        tryIt('Make w = Value(2.0), b = Value(1.0), x = 3.0. Loss = (w * x + b - 5) ** 2. Run backward. Print loss.data, w.grad, b.grad on one line. Then do one step: w.data = w.data - 0.01 * w.grad and print round(w.data, 2).', 'from micrograd import Value\n# make w, b, x, loss\n# backward, print, then one step\n', { expectOutput: '4.0 12.0 4.0\n1.88' }, 'print(loss.data, w.grad, b.grad) then w.data = w.data - 0.01 * w.grad', 'from micrograd import Value\nw = Value(2.0)\nb = Value(1.0)\nx = 3.0\nloss = (w * x + b - 5) ** 2\nloss.backward()\nprint(loss.data, w.grad, b.grad)\nw.data = w.data - 0.01 * w.grad\nprint(round(w.data, 2))'),
      ],
    },
  ],
  cheatsheet: [
    cs('WATCH', [
      ['watch a knob', 'w = torch.tensor(1.0, requires_grad=True)', 'track slope'],
      ['is watched?', 'w.requires_grad', 'True or False'],
      ['how made', 'y.grad_fn', 'last operation'],
      ['stop watching', 'y.detach()', 'cut the graph'],
    ]),
    cs('BACKWARD', [
      ['find slopes', 'loss.backward()', 'fills .grad'],
      ['read slope', 'w.grad', 'dLoss/dw'],
      ['clear slopes', 'optimizer.zero_grad()', 'wipe board'],
      ['clear by hand', 'w.grad = None', 'manual wipe'],
    ]),
    cs('PAUSE', [
      ['turn knob', 'with torch.no_grad():\n    w -= 0.1 * w.grad', 'no tracking'],
      ['test mode', 'with torch.inference_mode():', 'fast testing'],
      ['switch model', 'model.eval()', 'test behavior'],
    ]),
    cs('MICROGRAD', [
      ['make value', 'x = Value(2.0)', 'watched number'],
      ['forward', 'y = x * 3 + 1', 'builds graph'],
      ['backward', 'y.backward()', 'fills grads'],
      ['read', 'x.grad', 'slope'],
    ]),
  ],
};

export default stage;
