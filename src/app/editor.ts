import { EditorView, lineNumbers, keymap, drawSelection } from '@codemirror/view';
import { history, historyKeymap, defaultKeymap, indentWithTab } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet } from '@codemirror/view';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { oneDark } from '@codemirror/theme-one-dark';
import type { Lang } from '../types';

const setLine = StateEffect.define<number>(); // 0 = clear
const lineMark = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(d, tr) {
    for (const e of tr.effects) if (e.is(setLine)) {
      if (!e.value || e.value > tr.state.doc.lines) return Decoration.none;
      return Decoration.set([Decoration.line({ class: 'cm-errline' }).range(tr.state.doc.line(e.value).from)]);
    }
    return tr.docChanged ? Decoration.none : d;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export interface Ed { view: EditorView; get(): string; set(s: string): void; mark(line: number): void }

export function createEditor(parent: HTMLElement, doc: string, lang: Lang, opts: { readOnly?: boolean; onLine?: (n: number) => void; onChange?: () => void } = {}): Ed {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        lineNumbers(), drawSelection(), history(), indentUnit.of('    '), keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]), oneDark, lang === 'python' ? python() : rust(), lineMark,
        EditorView.lineWrapping,
        EditorState.readOnly.of(!!opts.readOnly), EditorView.editable.of(!opts.readOnly),
        EditorView.updateListener.of((u) => u.docChanged && opts.onChange?.()),
        EditorView.domEventHandlers({
          click: (e, v) => {
            if (!opts.onLine) return;
            const pos = v.posAtCoords({ x: e.clientX, y: e.clientY });
            if (pos != null) opts.onLine(v.state.doc.lineAt(pos).number - 1);
          },
        }),
      ],
    }),
  });
  return {
    view,
    get: () => view.state.doc.toString(),
    set: (s) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s } }),
    mark: (n) => view.dispatch({ effects: setLine.of(n) }),
  };
}
