import type * as monacoEditor from 'monaco-editor/esm/vs/editor/editor.api.js';
import type {
  IDisposable,
  Selection,
  editor
} from 'monaco-editor/esm/vs/editor/editor.api.js';

type MonacoSelectionApi = Pick<
  typeof monacoEditor,
  'Selection' | 'SelectionDirection'
>;

type KeyLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>;

/**
 * Returns true if the key press is expected to insert text (and therefore
 * replace the current selection) rather than run a command or move the cursor.
 */
export const isTextInputKey = ({
  key,
  ctrlKey,
  metaKey,
  altKey
}: KeyLike): boolean => {
  if (metaKey) return false;
  // AltGr is reported as Ctrl+Alt on Windows and is used to type characters.
  if (ctrlKey && !altKey) return false;
  // 'Process' is sent while an IME is composing text.
  return [...key].length === 1 || key === 'Enter' || key === 'Process';
};

/**
 * Converts any non-empty right-to-left selections into the equivalent
 * left-to-right selections. Returns null if nothing needs to change.
 */
export const toLeftToRightSelections = (
  selections: Selection[],
  monaco: MonacoSelectionApi
): Selection[] | null => {
  const isReversed = (selection: Selection) =>
    !selection.isEmpty() &&
    selection.getDirection() === monaco.SelectionDirection.RTL;

  if (!selections.some(isReversed)) return null;

  return selections.map(selection =>
    isReversed(selection)
      ? monaco.Selection.fromRange(selection, monaco.SelectionDirection.LTR)
      : selection
  );
};

/**
 * Works around a Monaco bug that drops the first character typed after making
 * a right-to-left keyboard selection (e.g. Shift+Home or Shift+ArrowLeft).
 *
 * With `editContext: false`, Monaco mirrors the selection into a hidden
 * textarea by calling `setSelectionRange(start, end)` with start > end for
 * reversed selections. Browsers collapse such a range, so the textarea no
 * longer matches Monaco's internal state and the first keystroke is lost when
 * Monaco diffs the textarea content.
 *
 * Since typed text replaces the selection anyway, flipping the selection to
 * left-to-right just before the key is handled has no visible effect, but
 * keeps the textarea in sync.
 */
export const fixReversedSelectionOnType = (
  editorInstance: editor.IStandaloneCodeEditor,
  monaco: MonacoSelectionApi
): IDisposable =>
  editorInstance.onKeyDown(({ browserEvent }) => {
    if (!isTextInputKey(browserEvent)) return;

    const selections = editorInstance.getSelections();
    if (!selections) return;

    const leftToRight = toLeftToRightSelections(selections, monaco);
    if (leftToRight) editorInstance.setSelections(leftToRight);
  });
