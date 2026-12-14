import { describe, expect, it, vi } from 'vitest';
import type { editor } from 'monaco-editor/esm/vs/editor/editor.api.js';
import { Selection } from 'monaco-editor/esm/vs/editor/common/core/selection.js';
import { SelectionDirection } from 'monaco-editor/esm/vs/editor/common/standalone/standaloneEnums.js';

import {
  fixReversedSelectionOnType,
  isTextInputKey,
  toLeftToRightSelections
} from './selection-direction';

const monaco = { Selection, SelectionDirection };

const key = (
  value: string,
  modifiers: Partial<Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey'>> = {}
) => ({
  key: value,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...modifiers
});

// "hello world" on line 2, selected from the end back to the start.
const reversed = () => new Selection(2, 12, 2, 1);
const forward = () => new Selection(2, 1, 2, 12);
const empty = () => new Selection(2, 5, 2, 5);

describe('isTextInputKey', () => {
  it('returns true for printable characters', () => {
    expect(isTextInputKey(key('a'))).toBe(true);
    expect(isTextInputKey(key('A'))).toBe(true);
    expect(isTextInputKey(key(' '))).toBe(true);
    expect(isTextInputKey(key('<'))).toBe(true);
    expect(isTextInputKey(key('😀'))).toBe(true);
  });

  it('returns true for Enter and IME composition', () => {
    expect(isTextInputKey(key('Enter'))).toBe(true);
    expect(isTextInputKey(key('Process'))).toBe(true);
  });

  it('returns true for AltGr / Option characters', () => {
    expect(isTextInputKey(key('@', { ctrlKey: true, altKey: true }))).toBe(
      true
    );
    expect(isTextInputKey(key('å', { altKey: true }))).toBe(true);
  });

  it('returns false for navigation and editing keys', () => {
    for (const value of [
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
      'Shift',
      'Backspace',
      'Delete',
      'Tab',
      'Escape'
    ]) {
      expect(isTextInputKey(key(value))).toBe(false);
    }
  });

  it('returns false for shortcuts', () => {
    expect(isTextInputKey(key('c', { metaKey: true }))).toBe(false);
    expect(isTextInputKey(key('c', { ctrlKey: true }))).toBe(false);
  });
});

describe('toLeftToRightSelections', () => {
  it('returns null when no selection is reversed', () => {
    expect(toLeftToRightSelections([forward()], monaco)).toBeNull();
    expect(toLeftToRightSelections([empty()], monaco)).toBeNull();
  });

  it('flips a reversed selection without changing the selected range', () => {
    const result = toLeftToRightSelections([reversed()], monaco);

    expect(result).toHaveLength(1);
    const [selection] = result!;
    expect(selection.getDirection()).toBe(SelectionDirection.LTR);
    expect(selection.equalsRange(reversed())).toBe(true);
    expect(selection.getPosition().column).toBe(12);
  });

  it('only flips the reversed selections when using multiple cursors', () => {
    const result = toLeftToRightSelections(
      [forward(), reversed(), empty()],
      monaco
    )!;

    expect(result[0]).toEqual(forward());
    expect(result[1].getDirection()).toBe(SelectionDirection.LTR);
    expect(result[1].equalsRange(reversed())).toBe(true);
    expect(result[2]).toEqual(empty());
  });
});

describe('fixReversedSelectionOnType', () => {
  const setup = (selections: Selection[]) => {
    let listener: (e: { browserEvent: KeyboardEvent }) => void = () => {};
    const fakeEditor = {
      onKeyDown: vi.fn((cb: typeof listener) => {
        listener = cb;
        return { dispose: vi.fn() };
      }),
      getSelections: vi.fn(() => selections),
      setSelections: vi.fn()
    };

    fixReversedSelectionOnType(
      fakeEditor as unknown as editor.IStandaloneCodeEditor,
      monaco
    );

    const press = (value: string, modifiers = {}) =>
      listener({ browserEvent: key(value, modifiers) as KeyboardEvent });

    return { fakeEditor, press };
  };

  it('makes a reversed selection left-to-right before text is typed', () => {
    const { fakeEditor, press } = setup([reversed()]);

    press('a');

    expect(fakeEditor.setSelections).toHaveBeenCalledTimes(1);
    const [[selections]] = fakeEditor.setSelections.mock.calls as [
      [Selection[]]
    ];
    expect(selections[0].getDirection()).toBe(SelectionDirection.LTR);
    expect(selections[0].equalsRange(reversed())).toBe(true);
  });

  it('does not change the selection while it is being extended', () => {
    const { fakeEditor, press } = setup([reversed()]);

    press('ArrowLeft');
    press('Home');
    press('Shift');

    expect(fakeEditor.setSelections).not.toHaveBeenCalled();
  });

  it('does not touch left-to-right selections', () => {
    const { fakeEditor, press } = setup([forward()]);

    press('a');

    expect(fakeEditor.setSelections).not.toHaveBeenCalled();
  });
});
