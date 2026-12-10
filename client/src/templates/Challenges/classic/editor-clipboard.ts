// Monaco does not register its copy and cut actions in browsers where
// document.queryCommandSupported reports no support, which includes Safari
// on iPad. It also binds no clipboard shortcut in browsers because it expects
// the browser to handle the shortcut. On iPad that native path is unreliable
// with a Bluetooth keyboard, so the editor ends up with no working copy or
// cut for a selection and no matching context menu entry. The actions below
// fill that gap only when the Monaco action is missing, and they write
// through the Clipboard API in the same way as the existing select all and
// copy action.

export interface ClipboardRange {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
}

export interface ClipboardSelection extends ClipboardRange {
  isEmpty: () => boolean;
}

export interface ClipboardModel {
  getValueInRange: (range: ClipboardRange) => string;
  getLineContent: (lineNumber: number) => string;
  getLineCount: () => number;
  getEOL: () => string;
  getVersionId: () => number;
}

export interface ClipboardEdit {
  range: ClipboardRange;
  text: string;
  forceMoveMarkers?: boolean;
}

export interface ClipboardEditor {
  getModel: () => ClipboardModel | null;
  getSelections: () => ClipboardSelection[] | null;
  executeEdits: (source: string, edits: ClipboardEdit[]) => boolean;
}

export interface ClipboardActionDescriptor {
  id: string;
  label: string;
  keybindings: number[];
  contextMenuGroupId: string;
  contextMenuOrder: number;
  run: () => void;
}

export interface ClipboardActionEditor extends ClipboardEditor {
  getAction: (id: string) => unknown;
  addAction: (descriptor: ClipboardActionDescriptor) => unknown;
}

export type WriteClipboardText = (text: string) => Promise<void>;

const MONACO_COPY_ACTION_ID = 'editor.action.clipboardCopyAction';
const MONACO_CUT_ACTION_ID = 'editor.action.clipboardCutAction';

interface ClipboardTarget {
  text: string;
  deleteRanges: ClipboardRange[];
}

const toRange = (selection: ClipboardRange): ClipboardRange => ({
  startLineNumber: selection.startLineNumber,
  startColumn: selection.startColumn,
  endLineNumber: selection.endLineNumber,
  endColumn: selection.endColumn
});

const comparePositions = (
  aLine: number,
  aColumn: number,
  bLine: number,
  bColumn: number
): number => aLine - bLine || aColumn - bColumn;

const sortRanges = (ranges: ClipboardRange[]): ClipboardRange[] =>
  [...ranges].sort((a, b) =>
    comparePositions(
      a.startLineNumber,
      a.startColumn,
      b.startLineNumber,
      b.startColumn
    )
  );

// Deleting overlapping or touching ranges in one edit batch is not allowed,
// so merge them first. This matters when several cursors sit on neighbouring
// lines and each empty selection expands to its whole line.
const mergeRanges = (ranges: ClipboardRange[]): ClipboardRange[] => {
  const merged: ClipboardRange[] = [];
  for (const range of sortRanges(ranges)) {
    const last = merged[merged.length - 1];
    const touchesLast =
      last &&
      comparePositions(
        range.startLineNumber,
        range.startColumn,
        last.endLineNumber,
        last.endColumn
      ) <= 0;
    if (last && touchesLast) {
      if (
        comparePositions(
          range.endLineNumber,
          range.endColumn,
          last.endLineNumber,
          last.endColumn
        ) > 0
      ) {
        last.endLineNumber = range.endLineNumber;
        last.endColumn = range.endColumn;
      }
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
};

const wholeLineRange = (
  model: ClipboardModel,
  lineNumber: number
): ClipboardRange => {
  if (lineNumber < model.getLineCount()) {
    return {
      startLineNumber: lineNumber,
      startColumn: 1,
      endLineNumber: lineNumber + 1,
      endColumn: 1
    };
  }
  if (lineNumber > 1) {
    // The last line has no trailing line break, so include the break before
    // it instead of leaving an empty line behind.
    return {
      startLineNumber: lineNumber - 1,
      startColumn: model.getLineContent(lineNumber - 1).length + 1,
      endLineNumber: lineNumber,
      endColumn: model.getLineContent(lineNumber).length + 1
    };
  }
  return {
    startLineNumber: 1,
    startColumn: 1,
    endLineNumber: 1,
    endColumn: model.getLineContent(1).length + 1
  };
};

const getClipboardTarget = (
  editor: ClipboardEditor
): ClipboardTarget | null => {
  const model = editor.getModel();
  const selections = editor.getSelections();
  if (!model || !selections || selections.length === 0) {
    return null;
  }

  const selectedRanges = sortRanges(
    selections.filter(selection => !selection.isEmpty()).map(toRange)
  );
  if (selectedRanges.length > 0) {
    return {
      text: selectedRanges
        .map(range => model.getValueInRange(range))
        .join(model.getEOL()),
      deleteRanges: mergeRanges(selectedRanges)
    };
  }

  // Copying or cutting with no selection acts on the whole line. That is the
  // behaviour Monaco provides through its emptySelectionClipboard option, and
  // binding the shortcut here must not take it away.
  const lineNumbers = [
    ...new Set(selections.map(selection => selection.startLineNumber))
  ].sort((a, b) => a - b);
  return {
    text: lineNumbers
      .map(lineNumber => model.getLineContent(lineNumber) + model.getEOL())
      .join(''),
    deleteRanges: mergeRanges(
      lineNumbers.map(lineNumber => wholeLineRange(model, lineNumber))
    )
  };
};

export const copyEditorSelection = async (
  editor: ClipboardEditor,
  writeText: WriteClipboardText
): Promise<boolean> => {
  const target = getClipboardTarget(editor);
  if (!target || target.text.length === 0) {
    return false;
  }
  await writeText(target.text);
  return true;
};

export const cutEditorSelection = async (
  editor: ClipboardEditor,
  writeText: WriteClipboardText
): Promise<boolean> => {
  const model = editor.getModel();
  const target = getClipboardTarget(editor);
  if (!model || !target || target.text.length === 0) {
    return false;
  }
  const versionId = model.getVersionId();
  const selectionsBefore = JSON.stringify(
    (editor.getSelections() ?? []).map(toRange)
  );

  // Delete only after the clipboard write succeeds, so a denied write never
  // loses the selected code.
  await writeText(target.text);

  // The write is asynchronous. If the document or the selection changed
  // while it was pending, the captured ranges may no longer mean what the
  // user asked to cut.
  const selectionsAfter = JSON.stringify(
    (editor.getSelections() ?? []).map(toRange)
  );
  if (
    editor.getModel() !== model ||
    model.getVersionId() !== versionId ||
    selectionsAfter !== selectionsBefore
  ) {
    return false;
  }

  return editor.executeEdits(
    'cutSelection',
    target.deleteRanges.map(range => ({
      range,
      text: '',
      forceMoveMarkers: true
    }))
  );
};

interface ClipboardKeybindings {
  copy: number[];
  cut: number[];
}

export const registerClipboardFallbackActions = (
  editor: ClipboardActionEditor,
  keybindings: ClipboardKeybindings,
  writeText: WriteClipboardText,
  onError: (error: unknown) => void
): void => {
  if (!editor.getAction(MONACO_CUT_ACTION_ID)) {
    editor.addAction({
      id: 'cutSelection',
      label: 'Cut',
      keybindings: keybindings.cut,
      contextMenuGroupId: '9_cutcopypaste',
      contextMenuOrder: 1,
      run: () => {
        cutEditorSelection(editor, writeText).catch(onError);
      }
    });
  }
  if (!editor.getAction(MONACO_COPY_ACTION_ID)) {
    editor.addAction({
      id: 'copySelection',
      label: 'Copy',
      keybindings: keybindings.copy,
      contextMenuGroupId: '9_cutcopypaste',
      contextMenuOrder: 2,
      run: () => {
        copyEditorSelection(editor, writeText).catch(onError);
      }
    });
  }
};
