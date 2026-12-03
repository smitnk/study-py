import type { Stage } from '../../types';
import { T, S, V, C, Q, TRY, L, CH } from './h';

const stage5: Stage = {
  id: 'py5',
  title: 'Advanced Python',
  goal: 'Use generators, lambda, map/filter/sorted, decorators, type hints, dataclasses and async ideas.',
  lessons: [
    L('py5-l1', 'Generators: yield', 12, [
      T(`A normal function gives **one** answer and stops.\n\nA **generator** gives answers **one at a time**, and waits in between. Like a signal generator that sends one sample on each clock pulse.\n\nIt saves memory because it does not keep all values.`, 'Sample by sample'),
      S('yield', 'yield', 'yield gives one value out and then pauses. Next time it continues from the same place.', 'Like a pulse generator. One pulse out, then wait for the next clock.', 'def g():\n    yield 1\n    yield 2', 'Using return. return stops for ever. yield only pauses.'),
      V('loop', { items: ['1', '2', '3'], varName: 'x' }, 'Each tick of the loop asks the generator for the next value.'),
      C(`def count_to(n):\n    i = 1\n    while i <= n:\n        yield i\n        i = i + 1\nfor x in count_to(3):\n    print(x)`, ['A generator function (it has yield).', 'Start at 1.', 'Keep going while i <= n.', 'Give i out, then pause here.', 'When asked again, continue: add 1.', 'The for loop asks again and again.', 'Shows 1, 2, 3.']),
      T(`**next()** asks for one value by hand. When values finish, Python raises **StopIteration**. A for loop handles this for you.\n\n\`\`\`\ng = count_to(2)\nprint(next(g))\nprint(next(g))\n\`\`\``, 'next()'),
      S('( for ... )', 'generator expression', 'Like a list comprehension but with round brackets. Values come one by one.', 'Like a live feed, not a recorded tape.', 'g = (x * 2 for x in range(3))\nprint(sum(g))', 'Printing g and expecting values. It prints the generator object.'),
      C(`g = (x * x for x in range(4))\nprint(sum(g))\nsig = (n for n in [1, 2])\nprint(next(sig))\nprint(next(sig))`, ['Squares made on demand.', 'sum asks for all: 0+1+4+9 = 14.', 'A new generator with two values.', 'First value: 1.', 'Second value: 2.']),
      Q('What does yield do?', ['Ends the function for ever', 'Gives a value and pauses', 'Prints', 'Makes a list'], 1, 'yield pauses and remembers where it was.'),
      Q('Why use a generator?', ['It is bigger', 'It makes values one by one and saves memory', 'It sorts', 'It is a loop'], 1, 'It does not keep all values at once.'),
      TRY('Write a generator evens(n) that yields 0, 2, 4 ... up to n (include n if even). Print each value from evens(6) in a for loop.', `# write def evens\n`, { expectOutput: '0\n2\n4\n6' }, 'Use for i in range(0, n + 1, 2): yield i', `def evens(n):\n    for i in range(0, n + 1, 2):\n        yield i\nfor x in evens(6):\n    print(x)`),
    ]),

    L('py5-l2', 'lambda, map, filter, sorted', 14, [
      T(`Sometimes you need a tiny function just once. Naming it is too much work.\n\nA **lambda** is a function with no name, in one line. Like a quick jumper wire instead of a full cable.`, 'Tiny function'),
      S('lambda', 'lambda', 'lambda x: expr is a one-line function. It returns expr.', 'Like a jumper wire: short, quick, no label.', 'f = lambda x: x * 2\nprint(f(4))', 'Writing return inside a lambda. It is not allowed.', 'Rust closures look like |x| x * 2.'),
      C(`double = lambda x: x * 2\nprint(double(5))\nadd = lambda a, b: a + b\nprint(add(2, 3))`, ['Input x, output x * 2.', '10', 'Two inputs.', '5']),
      V('machine', { name: 'map(lambda x: x*x)', inputs: ['1', '2', '3'], output: '[1, 4, 9]' }, 'map puts every item through the machine.'),
      T(`**Three helpers:**\n\n- \`map(f, items)\`: apply f to every item\n- \`filter(f, items)\`: keep items where f gives True\n- \`sorted(items, key=f)\`: order items by what f gives\n\nmap and filter give a lazy stream. Wrap with \`list()\` to see it.`, 'map, filter, sorted'),
      C(`v = [3, 1, 4, 1, 5]\nprint(list(map(lambda x: x * 10, v)))\nprint(list(filter(lambda x: x > 2, v)))\nprint(sorted(v))\nprint(sorted(v, reverse=True))`, ['Some readings.', 'Multiply each by 10.', 'Keep only those bigger than 2.', 'Order small to big. v itself is not changed.', 'Big to small.']),
      S('key=', 'key (how to rank)', 'key=f tells sorted what to look at when it orders the items.', 'Like sorting resistors by value, not by name.', 'sorted(["bb", "a"], key=len)', 'Using a function call key=len(). Give the name, no brackets.'),
      C(`parts = [("R1", 220), ("R2", 100), ("R3", 470)]\nby_value = sorted(parts, key=lambda p: p[1])\nprint(by_value)\nprint(max(parts, key=lambda p: p[1]))`, ['Pairs: (name, ohm).', 'Order by the second item.', '[("R2", 100), ("R1", 220), ("R3", 470)]', 'The biggest by ohm: ("R3", 470).']),
      Q('What does filter(lambda x: x > 2, [1, 5, 3]) keep?', ['1', '5 and 3', 'all', 'none'], 1, 'Only items where x > 2 is True.'),
      Q('What does key= do in sorted?', ['Sets a password', 'Says what to compare when ordering', 'Reverses', 'Counts'], 1, 'sorted looks at what the key function gives.'),
      TRY('Given words = ["pear", "fig", "banana"], print them sorted by length (short first), as a list.', `words = ["pear", "fig", "banana"]\n# sort by length\n`, { expectOutput: "['fig', 'pear', 'banana']" }, 'print(sorted(words, key=len))', `words = ["pear", "fig", "banana"]\nprint(sorted(words, key=len))`),
    ]),

    L('py5-l3', 'Decorators: @', 12, [
      T(`A **decorator** wraps a function with extra work. Like putting a **filter** or a **fuse** around a circuit block: the block stays the same, new behaviour is added outside.\n\nTo understand it: a function is a value. It can be sent into another function.`, 'Wrapper'),
      C(`def hi():\n    return "hi"\nf = hi\nprint(f())\ndef run(func):\n    return func()\nprint(run(hi))`, ['A normal function.', 'Return text.', 'Another name for the same function. No brackets: not called.', 'Now call it: hi.', 'A function that takes a function.', 'It calls it.', 'Shows hi.']),
      S('@', 'decorator at-sign', '@name above a def wraps that function with name.', 'Like adding a fuse in front of a block, with one line.', '@loud\ndef hi():\n    ...', 'Putting a space or colon after @name. Write it alone on its line.', 'In PyTorch, @ is matrix multiply. In Rust, @ binds a name in a pattern.'),
      V('circuit', { label: 'decorator = a filter around the block' }, 'The original block stays. The decorator adds work before and after.'),
      C(`def loud(func):\n    def wrapper(*args, **kwargs):\n        print("start")\n        result = func(*args, **kwargs)\n        print("end")\n        return result\n    return wrapper\n@loud\ndef add(a, b):\n    return a + b\nprint(add(2, 3))`, ['The decorator takes a function.', 'It makes a new function wrapper.', 'Before: show start.', 'Call the real function with any inputs.', 'After: show end.', 'Give back the answer.', 'Return the new function.', '@loud means add = loud(add).', 'The real function.', 'Return a + b.', 'Shows start, end, then 5.']),
      T(`**Remember:** \`@loud\` above \`def add\` is the same as writing \`add = loud(add)\` after it. Just shorter.\n\nBuilt-in decorators you will meet: \`@property\`, \`@staticmethod\`, \`@dataclass\`.`, 'Same thing'),
      S('...', 'ellipsis (placeholder)', 'Three dots mean "nothing here yet". It is a valid line that does nothing.', 'Like a dotted box on a block diagram: to be filled later.', 'def todo():\n    ...', 'Thinking it is an error. It is real Python.', 'In Rust, .. is a range and ... is not used in code.'),
      Q('What does @loud above def f do?', ['Makes f louder', 'Same as f = loud(f)', 'Deletes f', 'Comments f'], 1, 'The decorator takes f and gives back a wrapped f.'),
      Q('Why use *args, **kwargs inside a wrapper?', ['To accept any inputs', 'To print', 'To loop', 'No reason'], 0, 'The wrapper then works with any function.'),
      TRY('Write a decorator shout. Its wrapper calls the function and returns the result .upper(). Decorate def greet(): return "hi there". Print greet().', `# write def shout, then @shout def greet\n`, { expectOutput: 'HI THERE' }, 'wrapper: return func(*args, **kwargs).upper(). Return wrapper from shout.', `def shout(func):\n    def wrapper(*args, **kwargs):\n        return func(*args, **kwargs).upper()\n    return wrapper\n@shout\ndef greet():\n    return "hi there"\nprint(greet())`),
    ]),

    L('py5-l4', 'Type hints and dataclasses', 14, [
      T(`Python does not force types. But you can **write** the type as a note. It helps people and tools read your code. Like writing "5 V" on a wire label.\n\nPython does **not** check hints when it runs.`, 'Notes about types'),
      S('x: int', 'type hint', 'name: type writes which type a jar should hold.', 'Like the voltage rating printed on a part.', 'volts: float = 5.0', 'Thinking Python will stop a wrong type. It will not.', 'In Rust the type is enforced.'),
      S('->', 'arrow (return type)', '-> type after the brackets says what the function returns.', 'Like the output rating on a block.', 'def f(x: int) -> int:\n    return x', 'Writing => or -. Use ->.', 'In Rust, -> is also the return type. Same idea!'),
      C(`def power(v: float, i: float) -> float:\n    return v * i\nprint(power(5.0, 2.0))\nname: str = "R1"\nitems: list[int] = [1, 2]\nprint(name, items)`, ['v and i are floats. It returns a float.', 'Body is the same as before.', 'Shows 10.0.', 'A jar with a type note.', 'A list of ints.', 'Shows R1 [1, 2].']),
      T(`**dataclass** builds a class for you. You list the fields with their types. Python writes __init__ and the nice print text.\n\nIt is like a ready-made part form: fill the boxes, done.`, 'dataclass'),
      V('stackheap', { stack: [{ name: 'p', value: 'Point', points: 'h1' }], heap: [{ id: 'h1', value: 'x = 3, y = 4' }] }, 'A dataclass object is just a box with named fields.'),
      C(`from dataclasses import dataclass\n@dataclass\nclass Point:\n    x: int\n    y: int\np = Point(3, 4)\nprint(p)\nprint(p.x + p.y)\nprint(p == Point(3, 4))`, ['Bring the tool.', 'The decorator builds the class code.', 'The class.', 'Field x of type int.', 'Field y of type int.', 'Make an object. No __init__ needed.', 'Shows Point(x=3, y=4).', 'Fields work with a dot: 7.', 'Two equal fields are equal: True.']),
      C(`from dataclasses import dataclass\n@dataclass\nclass Part:\n    name: str\n    ohm: float = 100.0\nprint(Part("R1"))\nprint(Part("R2", 220.0))`, ['Same tool.', 'Decorator.', 'Class.', 'A field with no default.', 'A field with a default value.', 'Shows Part(name=\'R1\', ohm=100.0).', "Shows Part(name='R2', ohm=220.0).",]),
      Q('Does Python stop you from using the wrong type in a hint?', ['Yes, always', 'No, hints are notes', 'Only for int', 'Only for str'], 1, 'Hints are for people and tools. Python does not check them when running.'),
      Q('What does @dataclass write for you?', ['A loop', '__init__ and a nice print text', 'A file', 'A module'], 1, 'It makes __init__, __repr__ (print text) and == for you.'),
      TRY('Make a dataclass Reading with fields volts: float and amps: float. Create Reading(5.0, 2.0) and print it. (Expected: Reading(volts=5.0, amps=2.0))', `from dataclasses import dataclass\n# write the dataclass\n`, { expectOutput: 'Reading(volts=5.0, amps=2.0)' }, '@dataclass on a line, then class Reading: and two lines of fields.', `from dataclasses import dataclass\n@dataclass\nclass Reading:\n    volts: float\n    amps: float\nprint(Reading(5.0, 2.0))`),
    ]),

    L('py5-l5', 'async and await (idea)', 12, [
      T(`Imagine a cook who boils water. While the water boils, the cook does not stand and stare. He cuts vegetables.\n\nThat is **async**: while one task waits, the program does another task.\n\nUseful for network calls, waiting for a sensor, and so on. It is about **waiting**, not about speed of maths.`, 'Do not wait idle'),
      S('async def', 'async function', 'async def makes a coroutine: a function that can pause and resume.', 'Like an interrupt-friendly task. It can give up the CPU while it waits.', 'async def f():\n    return 1', 'Calling f() and expecting the value. You get a coroutine object, not the value.', 'Rust has async fn too, but needs a runtime library.'),
      S('await', 'await', 'await waits for another coroutine to finish, and lets others run meanwhile.', 'Like a task that sleeps until its interrupt flag is set.', 'result = await other()', 'Using await outside an async def. It is an error.'),
      V('flow', { nodes: [{ id: 's', label: 'task A starts', kind: 'start' }, { id: 'a', label: 'A: await (waiting)', kind: 'step' }, { id: 'b', label: 'B runs now', kind: 'step' }, { id: 'c', label: 'A continues', kind: 'step' }, { id: 'e', label: 'end', kind: 'end' }], edges: [{ from: 's', to: 'a' }, { from: 'a', to: 'b', label: 'pause' }, { from: 'b', to: 'c', label: 'A is ready' }, { from: 'c', to: 'e' }], path: ['s', 'a', 'b', 'c', 'e'] }, 'While A waits, B uses the time.'),
      C(`import asyncio\nasync def fetch(n):\n    await asyncio.sleep(1)\n    return n * 2\nasync def main():\n    a = await fetch(1)\n    b = await fetch(2)\n    print(a + b)\nasyncio.run(main())`, ['The async toolbox.', 'A coroutine.', 'Wait 1 second without blocking others.', 'Then give a result.', 'Another coroutine that uses it.', 'await gets the result of fetch.', 'Again.', 'Shows 6.', 'asyncio.run starts the loop. Read only: not run in this app.']),
      T(`**Many at once:** \`await asyncio.gather(fetch(1), fetch(2))\` runs both tasks together. Total wait is 1 second, not 2.\n\nIn this app we do not run asyncio (no real waiting here). Just understand the idea. A coroutine can also be driven by hand with \`.send(None)\`. Next, you will try this.`, 'gather'),
      Q('What is an async def function called when you call it?', ['It returns the value at once', 'It returns a coroutine object', 'It prints', 'It crashes'], 1, 'You must await it (or run it with an event loop) to get the value.'),
      Q('Where can you use await?', ['Anywhere', 'Only inside async def', 'Only in loops', 'Only in classes'], 1, 'await is only allowed inside an async def.'),
      TRY('The helper run(c) is ready. Write async def add(a, b) that returns a + b. Then print run(add(2, 3)).', `def run(c):\n    # drives a coroutine by hand (no event loop needed)\n    try:\n        c.send(None)\n    except StopIteration as e:\n        return e.value\n# write async def add\n`, { expectOutput: '5' }, 'async def add(a, b): return a + b. Then print(run(add(2, 3))).', `def run(c):\n    # drives a coroutine by hand (no event loop needed)\n    try:\n        c.send(None)\n    except StopIteration as e:\n        return e.value\nasync def add(a, b):\n    return a + b\nprint(run(add(2, 3)))`),
    ]),
  ],
  cheatsheet: [
    CH('GENERATE', [['generator', 'def g(): yield x', 'one at a time'], ['next value', 'next(g)', 'ask by hand'], ['gen expression', '(x*x for x in v)', 'lazy stream']]),
    CH('FUNCTIONAL', [['lambda', 'lambda x: x * 2', 'tiny function'], ['map', 'list(map(f, v))', 'apply to all'], ['filter', 'list(filter(f, v))', 'keep some'], ['sort by', 'sorted(v, key=f)', 'rank rule'], ['biggest by', 'max(v, key=f)', 'with rule']]),
    CH('WRAP', [['decorator', '@name', 'wrap a function'], ['same as', 'f = name(f)', 'long form'], ['any inputs', 'def w(*a, **k):', 'inside wrapper']]),
    CH('TYPES', [['jar type', 'x: int = 5', 'a note only'], ['return type', 'def f() -> int:', 'a note only'], ['dataclass', '@dataclass', 'auto __init__'], ['field', 'name: str', 'in dataclass'], ['placeholder', '...', 'does nothing']]),
    CH('ASYNC', [['coroutine', 'async def f():', 'can pause'], ['wait', 'await f()', 'inside async'], ['together', 'await asyncio.gather(a, b)', 'run both'], ['start loop', 'asyncio.run(main())', 'normal Python']]),
  ],
};
export default stage5;
