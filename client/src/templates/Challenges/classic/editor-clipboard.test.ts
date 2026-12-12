import { describe, expect, it, vi } from 'vitest';

import {
  copyEditorSelection,
  cutEditorSelection,
  registerClipboardFallbackActions,
  type ClipboardActionDescriptor,
  type ClipboardEdit,
  type ClipboardRange,
  type ClipboardSelection
} from './editor-clipboard';

const selection = (
  startLineNumber: number,
  startColumn: number,
  endLineNumber: number,
  endColumn: number
): ClipboardSelection => ({
  startLineNumber,
  startColumn,
  endLineNumber,
  endColumn,
  isEmpty: () => startLineNumber === endLineNumber && startColumn === endColumn
});

class FakeEditor {
  versionId = 1;
  edits: ClipboardEdit[] = [];
  addedActions: ClipboardActionDescriptor[] = [];
  availableActions = new Set<string>();

  constructor(
    private lines: string[],
    private selections: ClipboardSelection[] | null
  ) {}

  // Monaco returns the same model object on every call, and the cut guard
  // relies on that identity, so the fake must do the same.
  private model = {
    getValueInRange: (range: ClipboardRange): string => {
      const picked: string[] = [];
      for (
        let line = range.startLineNumber;
        line <= range.endLineNumber;
        line++
      ) {
        const content = this.lines[line - 1] ?? '';
        const from = line === range.startLineNumber ? range.startColumn - 1 : 0;
        const to =
          line === range.endLineNumber ? range.endColumn - 1 : content.length;
        picked.push(content.slice(from, to));
      }
      return picked.join('\n');
    },
    getLineContent: (lineNumber: number): string =>
      this.lines[lineNumber - 1] ?? '',
    getLineCount: (): number => this.lines.length,
    getEOL: (): string => '\n',
    getVersionId: (): number => this.versionId
  };

  getModel = () => this.model;

  getSelections = (): ClipboardSelection[] | null => this.selections;

  setSelections = (selections: ClipboardSelection[]): void => {
    this.selections = selections;
  };

  executeEdits = (_source: string, edits: ClipboardEdit[]): boolean => {
    this.edits = edits;
    return true;
  };

  getAction = (id: string): unknown =>
    this.availableActions.has(id) ? { id } : null;

  addAction = (descriptor: ClipboardActionDescriptor): unknown => {
    this.addedActions.push(descriptor);
    return descriptor;
  };
}

describe('editor clipboard fallback', () => {
  it('copies the selected text without editing the document', async () => {
    const editor = new FakeEditor(
      ['const answer = 42;', 'console.log(answer);'],
      [selection(1, 7, 1, 13)]
    );
    const writeText = vi.fn(async () => undefined);

    await expect(copyEditorSelection(editor, writeText)).resolves.toBe(true);

    expect(writeText).toHaveBeenCalledWith('answer');
    expect(editor.edits).toEqual([]);
  });

  it('copies several selections in document order', async () => {
    const editor = new FakeEditor(
      ['alpha', 'beta', 'gamma'],
      [selection(3, 1, 3, 6), selection(1, 1, 1, 6)]
    );
    const writeText = vi.fn(async () => undefined);

    await copyEditorSelection(editor, writeText);

    expect(writeText).toHaveBeenCalledWith('alpha\ngamma');
  });

  it('copies the whole line when the selection is empty', async () => {
    const editor = new FakeEditor(['alpha', 'beta'], [selection(2, 3, 2, 3)]);
    const writeText = vi.fn(async () => undefined);

    await copyEditorSelection(editor, writeText);

    expect(writeText).toHaveBeenCalledWith('beta\n');
  });

  it('does nothing when there is no selection', async () => {
    const editor = new FakeEditor(['alpha'], null);
    const writeText = vi.fn(async () => undefined);

    await expect(copyEditorSelection(editor, writeText)).resolves.toBe(false);
    await expect(cutEditorSelection(editor, writeText)).resolves.toBe(false);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('cuts only after the clipboard write succeeds', async () => {
    const editor = new FakeEditor(['alpha beta'], [selection(1, 7, 1, 11)]);
    let resolveWrite: () => void = () => undefined;
    const writeText = vi.fn(
      () =>
        new Promise<void>(resolve => {
          resolveWrite = resolve;
        })
    );

    const pending = cutEditorSelection(editor, writeText);
    expect(writeText).toHaveBeenCalledWith('beta');
    expect(editor.edits).toEqual([]);

    resolveWrite();
    await expect(pending).resolves.toBe(true);
    expect(editor.edits).toEqual([
      {
        range: {
          startLineNumber: 1,
          startColumn: 7,
          endLineNumber: 1,
          endColumn: 11
        },
        text: '',
        forceMoveMarkers: true
      }
    ]);
  });

  it('keeps the selected text when the clipboard write fails', async () => {
    const editor = new FakeEditor(['alpha beta'], [selection(1, 7, 1, 11)]);
    const writeText = vi.fn(async () => {
      throw new Error('denied');
    });

    await expect(cutEditorSelection(editor, writeText)).rejects.toThrow(
      'denied'
    );
    expect(editor.edits).toEqual([]);
  });

  it('cuts the whole line when the selection is empty', async () => {
    const editor = new FakeEditor(
      ['alpha', 'beta', 'gamma'],
      [selection(2, 2, 2, 2)]
    );
    const writeText = vi.fn(async () => undefined);

    await cutEditorSelection(editor, writeText);

    expect(writeText).toHaveBeenCalledWith('beta\n');
    expect(editor.edits[0]?.range).toEqual({
      startLineNumber: 2,
      startColumn: 1,
      endLineNumber: 3,
      endColumn: 1
    });
  });

  it('cuts the last line together with the break before it', async () => {
    const editor = new FakeEditor(['alpha', 'beta'], [selection(2, 2, 2, 2)]);
    const writeText = vi.fn(async () => undefined);

    await cutEditorSelection(editor, writeText);

    expect(editor.edits[0]?.range).toEqual({
      startLineNumber: 1,
      startColumn: 6,
      endLineNumber: 2,
      endColumn: 5
    });
  });

  it('does not cut when the document changes during the write', async () => {
    const editor = new FakeEditor(['alpha beta'], [selection(1, 7, 1, 11)]);
    const writeText = vi.fn(async () => {
      editor.versionId++;
    });

    await expect(cutEditorSelection(editor, writeText)).resolves.toBe(false);
    expect(editor.edits).toEqual([]);
  });

  it('does not cut when the selection moves during the write', async () => {
    const editor = new FakeEditor(['alpha beta'], [selection(1, 7, 1, 11)]);
    const writeText = vi.fn(async () => {
      editor.setSelections([selection(1, 1, 1, 6)]);
    });

    await expect(cutEditorSelection(editor, writeText)).resolves.toBe(false);
    expect(editor.edits).toEqual([]);
  });

  it('registers copy and cut when Monaco has neither action', () => {
    const editor = new FakeEditor(['alpha'], [selection(1, 1, 1, 6)]);
    const writeText = vi.fn(async () => undefined);

    registerClipboardFallbackActions(
      editor,
      { copy: [11, 12], cut: [21, 22] },
      writeText,
      () => undefined
    );

    expect(editor.addedActions.map(action => action.label)).toEqual([
      'Cut',
      'Copy'
    ]);
    expect(editor.addedActions[0]?.keybindings).toEqual([21, 22]);
    expect(editor.addedActions[1]?.keybindings).toEqual([11, 12]);
    expect(
      editor.addedActions.every(
        action => action.contextMenuGroupId === '9_cutcopypaste'
      )
    ).toBe(true);
  });

  it('registers only the action Monaco is missing', () => {
    const editor = new FakeEditor(['alpha'], [selection(1, 1, 1, 6)]);
    editor.availableActions.add('editor.action.clipboardCopyAction');
    const writeText = vi.fn(async () => undefined);

    registerClipboardFallbackActions(
      editor,
      { copy: [11], cut: [21] },
      writeText,
      () => undefined
    );

    expect(editor.addedActions.map(action => action.label)).toEqual(['Cut']);
  });

  it('registers nothing when Monaco already provides both actions', () => {
    const editor = new FakeEditor(['alpha'], [selection(1, 1, 1, 6)]);
    editor.availableActions.add('editor.action.clipboardCopyAction');
    editor.availableActions.add('editor.action.clipboardCutAction');
    const writeText = vi.fn(async () => undefined);

    registerClipboardFallbackActions(
      editor,
      { copy: [11], cut: [21] },
      writeText,
      () => undefined
    );

    expect(editor.addedActions).toEqual([]);
  });

  it('runs copy from the registered action and reports write errors', async () => {
    const editor = new FakeEditor(['alpha'], [selection(1, 1, 1, 6)]);
    const failure = new Error('denied');
    const writeText = vi.fn(async () => {
      throw failure;
    });
    const onError = vi.fn();

    registerClipboardFallbackActions(
      editor,
      { copy: [11], cut: [21] },
      writeText,
      onError
    );
    editor.addedActions.find(action => action.label === 'Copy')?.run();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(onError).toHaveBeenCalledWith(failure);
    expect(writeText).toHaveBeenCalledWith('alpha');
  });
});
