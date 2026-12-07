import React from 'react';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as monacoEditor from 'monaco-editor/esm/vs/editor/editor.api.js';
import store from 'store';

import CustomMonacoEditor from './custom-monaco-editor';

type EditorDidMount = (
  editor: monacoEditor.editor.IStandaloneCodeEditor,
  monaco: typeof monacoEditor
) => void;

const monacoMock = vi.hoisted(() => ({
  editorDidMount: undefined as EditorDidMount | undefined
}));

vi.mock('@loadable/component', () => ({
  default: () => (props: { editorDidMount?: EditorDidMount }) => {
    monacoMock.editorDidMount = props.editorDidMount;
    return null;
  }
}));

vi.mock('@codesandbox/sandpack-react', () => ({
  useActiveCode: () => ({ code: '', updateCode: vi.fn() }),
  useSandpack: () => ({ sandpack: { activeFile: '/index.html' } })
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

const accessibilityModeStorageKey = 'accessibilityMode';

describe('CustomMonacoEditor accessibility mode', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    monacoMock.editorDidMount = undefined;
  });

  it('registers Ctrl+E, syncs accessibilitySupport, persists changes, and keeps focus', async () => {
    render(<CustomMonacoEditor />);

    const updateOptions = vi.fn();
    const focus = vi.fn();
    const addAction = vi.fn();
    const onDidDispose = vi.fn();

    const editor = {
      updateOptions,
      focus,
      addAction,
      onDidDispose
    } as unknown as monacoEditor.editor.IStandaloneCodeEditor;

    const monaco = {
      KeyMod: { CtrlCmd: 1, WinCtrl: 2 },
      KeyCode: { KeyE: 4 }
    } as unknown as typeof monacoEditor;

    monacoMock.editorDidMount?.(editor, monaco);

    expect(updateOptions).toHaveBeenCalledWith({
      accessibilitySupport: 'on',
      ariaLabel: 'aria.editor-a11y-on-non-macos'
    });
    expect(onDidDispose).toHaveBeenCalledOnce();

    expect(addAction).toHaveBeenCalledOnce();
    const action = addAction.mock
      .calls[0][0] as monacoEditor.editor.IActionDescriptor;
    expect(action.id).toBe('toggle-accessibility');
    expect(action.keybindings).toEqual([
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyE,
      monaco.KeyMod.WinCtrl | monaco.KeyCode.KeyE
    ]);

    await action.run(editor);

    expect(store.get(accessibilityModeStorageKey)).toBe(false);
    expect(updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'off',
      ariaLabel: 'aria.editor-a11y-off-non-macos'
    });
    expect(focus).toHaveBeenCalledOnce();

    await action.run(editor);

    expect(store.get(accessibilityModeStorageKey)).toBe(true);
    expect(updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'on',
      ariaLabel: 'aria.editor-a11y-on-non-macos'
    });
    expect(focus).toHaveBeenCalledTimes(2);
  });

  it('restores explicitly disabled accessibility mode on mount', () => {
    store.set(accessibilityModeStorageKey, false);
    render(<CustomMonacoEditor />);

    const updateOptions = vi.fn();
    const editor = {
      updateOptions,
      focus: vi.fn(),
      addAction: vi.fn(),
      onDidDispose: vi.fn()
    } as unknown as monacoEditor.editor.IStandaloneCodeEditor;

    monacoMock.editorDidMount?.(editor, {
      KeyMod: { CtrlCmd: 1, WinCtrl: 2 },
      KeyCode: { KeyE: 4 }
    } as unknown as typeof monacoEditor);

    expect(updateOptions).toHaveBeenCalledWith({
      accessibilitySupport: 'off',
      ariaLabel: 'aria.editor-a11y-off-non-macos'
    });
  });
});
