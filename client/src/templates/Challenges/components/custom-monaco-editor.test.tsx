import React from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import store from 'store';
import type { MonacoEditorProps } from 'react-monaco-editor';
import type * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';

import translations from '../../../../i18n/locales/english/translations.json';
import CustomMonacoEditor from './custom-monaco-editor';

let editorProps: MonacoEditorProps;
let activeFile = '/index.html';

const enabledLabel =
  "index.html editor content. Accessibility mode set to 'on'. Press Ctrl+E to disable.";
const automaticLabel =
  'index.html editor content. Press Ctrl+E to enable accessibility mode.';

vi.mock('@loadable/component', () => ({
  default: () => (props: MonacoEditorProps) => {
    editorProps = props;
    return null;
  }
}));

vi.mock('@codesandbox/sandpack-react', () => ({
  useActiveCode: () => ({ code: '<h1>Hello</h1>', updateCode: vi.fn() }),
  useSandpack: () => ({ sandpack: { activeFile } })
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, { editorName }: { editorName: string }) =>
      translations.aria[key.slice(5) as keyof typeof translations.aria].replace(
        '{{editorName}}',
        editorName
      )
  })
}));

function mountEditor() {
  const actions = new Map<string, monaco.editor.IActionDescriptor>();
  let onFocus = () => {};
  let onDispose = () => {};
  const actionDisposable = { dispose: vi.fn() };
  const focusDisposable = { dispose: vi.fn() };
  const updateOptions = vi.fn();
  const editor = {
    updateOptions,
    addAction: (action: monaco.editor.IActionDescriptor) => {
      actions.set(action.id, action);
      return actionDisposable;
    },
    onDidFocusEditorText: (listener: () => void) => {
      onFocus = listener;
      return focusDisposable;
    },
    onDidDispose: (listener: () => void) => {
      onDispose = listener;
      return { dispose: vi.fn() };
    }
  } as unknown as monaco.editor.IStandaloneCodeEditor;
  const monacoApi = {
    KeyMod: { CtrlCmd: 2048, WinCtrl: 256 },
    KeyCode: { KeyE: 35 }
  } as typeof monaco;

  editorProps.editorDidMount?.(editor, monacoApi);

  return {
    updateOptions,
    actions,
    toggle: () => actions.get('toggle-accessibility')!.run(editor),
    focus: () => onFocus(),
    dispose: () => onDispose(),
    actionDisposable,
    focusDisposable
  };
}

describe('lecture editor accessibility', () => {
  beforeEach(() => {
    store.remove('accessibilityMode');
    activeFile = '/index.html';
  });

  afterEach(() => {
    store.remove('accessibilityMode');
    vi.restoreAllMocks();
  });

  it.each([undefined, false, true])(
    'restores the saved preference (%s) when mounted',
    preference => {
      if (preference !== undefined) store.set('accessibilityMode', preference);
      render(<CustomMonacoEditor />);
      const editor = mountEditor();

      expect(editorProps.options).toMatchObject({ editContext: false });
      expect(editor.updateOptions).toHaveBeenLastCalledWith({
        accessibilitySupport: preference ? 'on' : 'auto',
        ariaLabel: preference ? enabledLabel : automaticLabel
      });
    }
  );

  it('saves both shortcut changes and restores them after remounting', async () => {
    const { unmount } = render(<CustomMonacoEditor />);
    const editor = mountEditor();

    expect(editor.actions.get('toggle-accessibility')?.keybindings).toEqual([
      2048 | 35,
      256 | 35
    ]);
    await editor.toggle();
    expect(store.get('accessibilityMode')).toBe(true);
    expect(editor.updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'on',
      ariaLabel: enabledLabel
    });

    unmount();
    render(<CustomMonacoEditor />);
    const remountedEditor = mountEditor();
    expect(remountedEditor.updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'on',
      ariaLabel: enabledLabel
    });
    await remountedEditor.toggle();
    expect(store.get('accessibilityMode')).toBe(false);
    expect(remountedEditor.updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'auto',
      ariaLabel: automaticLabel
    });
  });

  it('applies changes from another example when the editor receives focus', async () => {
    render(<CustomMonacoEditor />);
    const first = mountEditor();
    render(<CustomMonacoEditor />);
    const second = mountEditor();

    await first.toggle();
    second.focus();
    expect(second.updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'on',
      ariaLabel: enabledLabel
    });
    await second.toggle();
    first.focus();
    expect(first.updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'auto',
      ariaLabel: automaticLabel
    });
  });

  it('uses the active file name and the macOS shortcut in announcements', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mac OS');
    store.set('accessibilityMode', true);
    activeFile = '/styles.css';
    render(<CustomMonacoEditor />);
    const editor = mountEditor();

    expect(editor.updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'on',
      ariaLabel:
        "styles.css editor content. Accessibility mode set to 'on'. Press Command+E to disable."
    });
    await editor.toggle();
    expect(editor.updateOptions).toHaveBeenLastCalledWith({
      accessibilitySupport: 'auto',
      ariaLabel:
        'styles.css editor content. Press Command+E to enable accessibility mode.'
    });
  });

  it('cleans up the shortcut and focus listener when disposed', () => {
    render(<CustomMonacoEditor />);
    const editor = mountEditor();
    editor.dispose();

    expect(editor.actionDisposable.dispose).toHaveBeenCalledOnce();
    expect(editor.focusDisposable.dispose).toHaveBeenCalledOnce();
  });
});
