import type { Stage } from '../../types';
import { T, S, V, C, Q, TRY, L, CH } from './h';

const stage4: Stage = {
  id: 'py4',
  title: 'Errors, Files, Modules and Classes',
  goal: 'Handle errors safely, save and read files, use ready-made tools, and build your own objects.',
  lessons: [
    L('py4-l1', 'Errors: try, except, finally, raise', 14, [
      T(`Errors will happen. Even in good circuits, a fuse can blow.\n\nA fuse stops damage. In Python, **try / except** is the fuse. It catches the error so the program does not crash.`, 'Fuse'),
      S('try', 'try', 'try: runs risky code. If an error happens, Python jumps to except.', 'Like testing a circuit with a fuse in place.', 'try:\n    x = 1 / 0', 'Writing try without an except below it.'),
      S('except', 'except', 'except Name: runs only if that kind of error happened.', 'Like the alarm that goes off when the fuse blows.', 'except ZeroDivisionError:\n    print("no")', 'Catching everything with a bare except. Name the error kind.'),
      V('flow', { nodes: [{ id: 's', label: 'start', kind: 'start' }, { id: 't', label: 'try: 1 / 0', kind: 'step' }, { id: 'd', label: 'error?', kind: 'decision' }, { id: 'x', label: 'except block', kind: 'step' }, { id: 'f', label: 'finally', kind: 'step' }, { id: 'e', label: 'end', kind: 'end' }], edges: [{ from: 's', to: 't' }, { from: 't', to: 'd' }, { from: 'd', to: 'x', label: 'yes' }, { from: 'd', to: 'f', label: 'no' }, { from: 'x', to: 'f' }, { from: 'f', to: 'e' }], path: ['s', 't', 'd', 'x', 'f', 'e'] }, 'Error found: jump to except. Finally always runs.'),
      C(`try:\n    x = 10 / 0\n    print("not shown")\nexcept ZeroDivisionError:\n    print("cannot divide by zero")\nfinally:\n    print("always runs")`, ['Try the risky line.', 'Error! Python leaves the try block here.', 'This line is skipped.', 'Catch that kind of error.', 'Shows the friendly message.', 'finally: runs error or not.', 'Like a cleanup step: power off the supply.']),
      S('as e', 'as (name the error)', 'except X as e: stores the error in e so you can print it.', 'Like reading the fault code from the display.', 'except ValueError as e:\n    print(e)', 'Using e outside the except block.'),
      C(`try:\n    n = int("abc")\nexcept ValueError as e:\n    print("bad number")\n    print(e)`, ['Try the risky line.', 'int("abc") cannot work. It raises a ValueError.', 'Catch that error and name it e.', 'Our message.', "Shows: invalid literal for int() with base 10: 'abc'."]),
      S('raise', 'raise', 'raise makes an error on purpose.', 'Like a protection circuit that trips when voltage is too high.', 'raise ValueError("too high")', 'Forgetting that raise stops the function at once.'),
      C(`def check(v):\n    if v > 5:\n        raise ValueError("too high")\n    return v\ntry:\n    check(9)\nexcept ValueError as e:\n    print("trip:", e)`, ['A function with a protection.', 'If v is too big...', 'trip the error on purpose.', 'Otherwise give back v.', 'Try the call.', 'It trips.', 'Catch it.', 'Shows: trip: too high.']),
      Q('When does finally run?', ['Only on error', 'Only if no error', 'Always', 'Never'], 2, 'finally always runs. Use it for cleanup.'),
      Q('What does raise do?', ['Prints text', 'Makes an error on purpose', 'Ends loops', 'Raises a number'], 1, 'raise throws an error that you choose.'),
      TRY('Try int("xyz"). In except ValueError print: bad input. In finally print: done.', `# write try / except / finally\n`, { expectOutput: 'bad input\ndone' }, 'try: int("xyz") then except ValueError: print("bad input") then finally: print("done")', `try:\n    int("xyz")\nexcept ValueError:\n    print("bad input")\nfinally:\n    print("done")`),
    ]),

    L('py4-l2', 'Files: with open', 12, [
      T(`Files are like a notebook that remembers after power off.\n\nSteps: **open** the notebook, **write or read**, **close** it.\n\nIn this app, files live in a small virtual disk. Writing then reading works the same as on a normal PC.`, 'Notebook'),
      S('with', 'with', 'with opens something and closes it for you at the end.', 'Like a switch that turns itself off after use. Safe.', 'with open("a.txt") as f:\n    pass', 'Forgetting to indent the lines that use f.'),
      S('open()', 'open', 'open(name, mode) opens a file. "w" write, "r" read, "a" add at the end.', 'Like opening a notebook to a page. w erases the page first!', 'open("a.txt", "w")', 'Using "w" on a file you want to keep. It erases it.'),
      V('stackheap', { stack: [{ name: 'f', value: 'file handle', points: 'file' }], heap: [{ id: 'file', value: 'notes.txt on disk' }] }, 'f is only a pointer (a handle) to the real file.'),
      C(`with open("note.txt", "w") as f:\n    f.write("hello\\n")\n    f.write("world\\n")\nprint("saved")`, ['Open for writing. The name f is the handle.', 'Write one line. \\n means new line.', 'Write another.', 'Out of the block, the file is closed. Shows saved.']),
      C(`with open("note.txt", "r") as f:\n    text = f.read()\nprint(text)\nwith open("note.txt") as f:\n    for line in f:\n        print(line.strip())`, ['Open for reading.', 'read() gives the whole text.', 'Show it.', 'Open again (r is the default).', 'A file can be looped line by line.', 'strip() removes the extra new line.']),
      T(`**Remember:**\n\n- \`f.write(text)\` writes text only (use str() for numbers).\n- \`f.read()\` all text. \`f.readlines()\` a list of lines.\n- If the file does not exist, reading gives **FileNotFoundError**. Use try / except.`, 'Notes'),
      C(`try:\n    open("missing.txt")\nexcept FileNotFoundError:\n    print("no such file")`, ['Try the risky line.', 'Open a file that is not there.', 'Catch the error that comes.', 'Friendly message.']),
      Q('Which mode erases the file first?', ['"r"', '"w"', '"a"', 'none'], 1, '"w" starts a fresh empty file. "a" adds to the end.'),
      Q('Why use with open?', ['It is faster', 'It closes the file for you', 'It reads twice', 'No reason'], 1, 'The file is closed at the end of the block, even if an error happens.'),
      TRY('Write the lines "R1" and "R2" to a file called parts.txt (each ends with a new line). Then read the file and print its text (use print(text, end="")).', `# write the file, then read it\n`, { expectOutput: 'R1\nR2' }, 'with open("parts.txt", "w") as f: f.write("R1\\n") f.write("R2\\n"). Then open with "r" and read().', `with open("parts.txt", "w") as f:\n    f.write("R1\\n")\n    f.write("R2\\n")\nwith open("parts.txt", "r") as f:\n    text = f.read()\nprint(text, end="")`),
    ]),

    L('py4-l3', 'Modules: import', 10, [
      T(`You do not build every part yourself. Engineers buy chips from a catalog.\n\nIn Python, a **module** is a catalog of ready-made tools. You **import** it to use it.`, 'Catalog'),
      S('import', 'import', 'import name brings in a whole module. Use it as name.tool.', 'Like picking a whole toolbox and putting it on the table.', 'import math\nprint(math.sqrt(9))', 'Using math.sqrt without import math first.', 'Rust uses use.'),
      S('.', 'dot', 'A dot means "from inside". math.pi is pi from inside math.', 'Like a path to a pin: U1.pin3.', 'import math\nprint(math.pi)', 'Forgetting the module name: sqrt(9) alone gives NameError.', 'In Rust, :: is used for paths. The dot is for methods.'),
      S('from x import y', 'from import', 'Take only one tool from the toolbox. Then use it with no prefix.', 'Like taking only the screwdriver, not the whole box.', 'from math import sqrt\nprint(sqrt(16))', 'Using the module name after from-import. sqrt is now alone.'),
      V('symbol', { text: 'import math' }, 'import opens the box. The dot takes a tool out of it.'),
      C(`import math\nprint(math.sqrt(16))\nprint(math.pi)\nprint(math.floor(3.7))\nprint(round(math.sin(math.pi / 2), 2))`, ['Bring in the math toolbox.', 'Square root: 4.0.', 'pi: 3.141592653589793.', 'Round down: 3.', 'sin of 90 degrees (pi / 2 in radians): 1.0.']),
      C(`from math import sqrt, pi\nprint(sqrt(25))\nr = 2\nprint(round(pi * r ** 2, 2))\nimport cmath\nprint(cmath.sqrt(-4))`, ['Take two tools.', 'No math. prefix: 5.0.', 'Radius 2.', 'Area of a circle: 12.57.', 'cmath is math for complex numbers.', 'The square root of -4 is 2j.']),
      T(`**Other handy modules:** \`random\` (random numbers), \`statistics\`, \`json\`, \`collections\`, \`datetime\`.\n\n\`numpy\` is also in this app. It is for fast number arrays: \`import numpy as np\`.\n\n\`as\` gives a short nickname: \`import math as m\`.`, 'More'),
      Q('How do you get pi from math?', ['pi(math)', 'math.pi', 'math->pi', 'math::pi'], 1, 'A dot: module.name.'),
      Q('After from math import sqrt, how do you call it?', ['math.sqrt(4)', 'sqrt(4)', 'import sqrt(4)', 'math(sqrt, 4)'], 1, 'The tool is now alone, no prefix.'),
      TRY('Use math to print the square root of 144 and then math.floor(9.99). Two lines.', `import math\n# print two things\n`, { expectOutput: '12.0\n9' }, 'print(math.sqrt(144)) and print(math.floor(9.99))', `import math\nprint(math.sqrt(144))\nprint(math.floor(9.99))`),
    ]),

    L('py4-l4', 'Classes: build your own part', 16, [
      T(`A **class** is a blueprint. An **object** is a real part made from it.\n\nBlueprint: "Resistor" with a value. Objects: R1 (100 ohm), R2 (220 ohm). Same blueprint, different values.`, 'Blueprint'),
      S('class', 'class', 'class Name: starts a new blueprint.', 'Like a datasheet for a part type.', 'class Resistor:\n    pass', 'Writing the class name in small letters. Use a capital: Resistor.', 'Rust uses struct + impl.'),
      S('__init__', 'init (startup)', '__init__ runs once when a new object is made. It sets the start values.', 'Like the power-on reset. Sets the registers to start values.', 'def __init__(self, ohm):\n    self.ohm = ohm', 'Writing _init_ with one underscore. It needs two on each side.', 'Underscores are only a naming rule in Rust.'),
      S('self', 'self', 'self means "this object". It is always the first input of a method.', 'Like the part number sticker: "this very part".', 'self.ohm = 100', 'Forgetting self in def. Python then gives a TypeError.', 'In Rust it is &self.'),
      V('stackheap', { stack: [{ name: 'r1', value: 'Resistor', points: 'h1' }, { name: 'r2', value: 'Resistor', points: 'h2' }], heap: [{ id: 'h1', value: 'ohm = 100' }, { id: 'h2', value: 'ohm = 220' }] }, 'Two jars point to two different objects built from the same blueprint.'),
      C(`class Resistor:\n    def __init__(self, ohm):\n        self.ohm = ohm\n    def current(self, volts):\n        return volts / self.ohm\nr1 = Resistor(100)\nprint(r1.ohm)\nprint(r1.current(5))`, ['The blueprint.', 'Startup. It gets the value ohm.', 'Save it inside this object.', 'A method (a function inside a class).', 'Use self.ohm to read the saved value.', 'Make an object. Python calls __init__ with 100.', 'Read saved value: 100.', 'Call the method: 5 / 100 is 0.05.']),
      S('__str__', 'str (text form)', '__str__ says how the object looks when you print it.', 'Like the label printed on the part.', 'def __str__(self):\n    return "R"', 'Using print inside __str__. It must return text.'),
      C(`class Resistor:\n    def __init__(self, ohm):\n        self.ohm = ohm\n    def __str__(self):\n        return f"R({self.ohm} ohm)"\nprint(Resistor(220))`, ['Blueprint.', 'Startup.', 'Save value.', 'Text form.', 'Give back a nice text.', 'print uses __str__: R(220 ohm).']),
      T(`**Change an object:** \`r1.ohm = 470\` changes only r1.\n\nTwo jars can point to the **same** object: \`b = a\`. Then changing one changes both. They share one object, like two probes on one wire.`, 'Same object'),
      Q('What is self?', ['A module', 'This object itself', 'A string', 'A loop'], 1, 'self is the object whose method is running.'),
      Q('When does __init__ run?', ['When the object is made', 'When printed', 'At the end', 'Never'], 0, 'It is the startup step. It runs once when you call Resistor(...).'),
      TRY('Make a class Counter. __init__ sets self.n = 0. Method add(self) does self.n = self.n + 1. Make c = Counter(), call c.add() two times, print c.n.', `# write class Counter\n`, { expectOutput: '2' }, 'class Counter: then def __init__(self): self.n = 0. def add(self): self.n = self.n + 1', `class Counter:\n    def __init__(self):\n        self.n = 0\n    def add(self):\n        self.n = self.n + 1\nc = Counter()\nc.add()\nc.add()\nprint(c.n)`),
    ]),

    L('py4-l5', 'Inheritance: child classes', 12, [
      T(`A new part can start from an old part and add something. Like a "Precision resistor" is a resistor with a tolerance.\n\nThis is **inheritance**. The child gets everything the parent has.`, 'Parent and child'),
      S('class B(A)', 'inherit', 'class Child(Parent): Child gets all methods of Parent.', 'Like a new datasheet that says "same as R-series, plus tolerance".', 'class Dog(Animal):\n    pass', 'Forgetting the brackets with the parent name.', 'Rust has no inheritance. It uses traits.'),
      S('super()', 'super', 'super() points to the parent. Use it to run the parent startup.', 'Like calling the base block first, then adding your part.', 'super().__init__(ohm)', 'Forgetting super().__init__. Then parent values are missing.'),
      V('stackheap', { stack: [{ name: 'p', value: 'Precision', points: 'h1' }], heap: [{ id: 'h1', value: 'ohm = 100, tol = 1' }] }, 'One object holds the parent data (ohm) and the child data (tol).'),
      C(`class Resistor:\n    def __init__(self, ohm):\n        self.ohm = ohm\n    def info(self):\n        return f"{self.ohm} ohm"\nclass Precision(Resistor):\n    def __init__(self, ohm, tol):\n        super().__init__(ohm)\n        self.tol = tol\np = Precision(100, 1)\nprint(p.info())\nprint(p.tol)`, ['Parent blueprint.', 'Parent startup.', 'Save ohm.', 'A parent method.', 'Show the text.', 'Child blueprint. Brackets name the parent.', 'Child startup, with one more input.', 'Run the parent startup first.', 'Then add its own value.', 'Make a child object.', 'The child can use the parent method: 100 ohm.', 'Its own value: 1.']),
      T(`**Override:** a child can write a method with the **same name** as the parent. Then the child version runs. Like replacing a part with a better one in the same slot.`, 'Override'),
      C(`class Animal:\n    def speak(self):\n        return "..."\nclass Dog(Animal):\n    def speak(self):\n        return "Woof"\nfor a in [Animal(), Dog()]:\n    print(a.speak())`, ['Parent.', 'Parent version.', 'Says dots.', 'Child.', 'Same name: it overrides.', 'Says Woof.', 'Use both in one loop.', 'Prints ... then Woof.']),
      T(`**isinstance(x, Class)** asks: is x made from this class (or its child)?\n\n\`isinstance(Dog(), Animal)\` is True.`, 'isinstance'),
      Q('What does super() give?', ['The parent', 'The child', 'A module', 'A file'], 0, 'super() reaches the parent class.'),
      Q('The child has a method with the same name as the parent. Which one runs?', ['Parent', 'Child', 'Both', 'Error'], 1, 'The child version overrides the parent.'),
      TRY('Class Shape has method name(self) returning "shape". Class Circle(Shape) overrides name to return "circle". Print Circle().name().', `class Shape:\n    def name(self):\n        return "shape"\n# write class Circle\n`, { expectOutput: 'circle' }, 'class Circle(Shape): then def name(self): return "circle"', `class Shape:\n    def name(self):\n        return "shape"\nclass Circle(Shape):\n    def name(self):\n        return "circle"\nprint(Circle().name())`),
    ]),
  ],
  cheatsheet: [
    CH('ERRORS', [['catch', 'try: ... except X:', 'the fuse'], ['name it', 'except X as e:', 'e is message'], ['cleanup', 'finally:', 'always runs'], ['make error', 'raise ValueError("x")', 'on purpose']]),
    CH('FILES', [['write', 'open("a.txt", "w")', 'erases first'], ['read', 'open("a.txt")', 'r is default'], ['add', 'open("a.txt", "a")', 'at the end'], ['safe open', 'with open(...) as f:', 'auto close'], ['write text', 'f.write("hi")', 'needs str'], ['read all', 'f.read()', 'whole text']]),
    CH('MODULES', [['import', 'import math', 'whole box'], ['use', 'math.sqrt(9)', 'dot = from inside'], ['one tool', 'from math import pi', 'no prefix'], ['nickname', 'import numpy as np', 'short name']]),
    CH('CLASS', [['blueprint', 'class R:', 'capital letter'], ['startup', 'def __init__(self):', 'runs once'], ['save', 'self.x = 1', 'inside object'], ['make', 'r = R()', 'new object'], ['call', 'r.method()', 'dot then name'], ['text form', 'def __str__(self):', 'for print']]),
    CH('INHERIT', [['child', 'class B(A):', 'B gets A'], ['parent call', 'super().__init__()', 'run parent'], ['check', 'isinstance(x, A)', 'True or False']]),
  ],
};
export default stage4;
