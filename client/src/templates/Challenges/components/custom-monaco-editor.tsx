import React from 'react';
import Loadable from '@loadable/component';
import type * as monacoEditor from 'monaco-editor/esm/vs/editor/editor.api.js';
import { useActiveCode, useSandpack } from '@codesandbox/sandpack-react';
import { useTranslation } from 'react-i18next';
import store from 'store';
import './custom-monaco-editor.css';

const MonacoEditor = Loadable(() => import('react-monaco-editor'));

const accessibilityModeStorageKey = 'accessibilityMode';
const accessibilityModeChangeEvent = 'fcc-accessibility-mode-change';

const getAccessibilityMode = () =>
  store.get(accessibilityModeStorageKey) !== false;

const setAccessibilityMode = (enabled: boolean) => {
  store.set(accessibilityModeStorageKey, enabled);
  window.dispatchEvent(
    new CustomEvent(accessibilityModeChangeEvent, { detail: enabled })
  );
};

const CustomMonacoEditor = () => {
  const { code, updateCode } = useActiveCode();
  const { sandpack } = useSandpack();
  const { t } = useTranslation();

  const getLanguage = (filePath: string): string => {
    const extension = filePath.split('.').pop();

    switch (extension) {
      case 'js':
      case 'jsx':
        return 'javascript';
      case 'ts':
      case 'tsx':
        return 'typescript';
      case 'html':
        return 'html';
      case 'css':
        return 'css';
      default:
        return 'plaintext';
    }
  };
  // theme
  const FCC_DARK_CUSTOM: monacoEditor.editor.IStandaloneThemeData = {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '858591', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'dbb8ff' },
      { token: 'tag', foreground: 'f07178' },
      { token: 'punctuation', foreground: '99c9ff' },
      { token: 'definition', foreground: 'ffffff' },
      { token: 'property', foreground: '99c9ff' },
      { token: 'static', foreground: 'f78c6c' },
      { token: 'string', foreground: 'acd157' },
      { token: 'number', foreground: 'f78c6c' },
      { token: 'variable', foreground: 'ffffff' },
      { token: 'type', foreground: 'dbb8ff' },
      { token: 'function', foreground: 'ffffff' },
      { token: 'identifier', foreground: 'ffffff' },
      { token: 'regexp', foreground: 'acd157' },
      { token: 'delimiter', foreground: 'ffffff' },
      { token: 'attribute.name', foreground: '99c9ff' },
      { token: 'attribute.value', foreground: 'acd157' },
      { token: 'annotation', foreground: 'dbb8ff' },
      { token: 'constant', foreground: 'f78c6c' },
      { token: 'class', foreground: 'dbb8ff' },
      { token: 'interface', foreground: 'dbb9ff' },
      { token: 'namespace', foreground: 'dbb8ff' },
      { token: 'enum', foreground: 'dbb8ff' },
      { token: 'operator', foreground: 'ffffff' }
    ],
    colors: {
      'editor.background': '#0a0a23', // surface1
      'editor.foreground': '#ffffff', // base (plain syntax)
      'editorCursor.foreground': '#ffffff',
      'editor.selectionBackground': '#3b3b4f',
      'editor.lineHighlightBackground': '#3b3b4f', // surface3
      'editorBracketMatch.border': '#dbb8ff'
    }
  };

  const handleEditor = (monaco: typeof monacoEditor) => {
    monaco.editor.defineTheme('fcc-dark', FCC_DARK_CUSTOM);
  };

  const handleEditorDidMount = (
    editor: monacoEditor.editor.IStandaloneCodeEditor,
    monaco: typeof monacoEditor
  ) => {
    const isMacOS = navigator.userAgent.includes('Mac OS');
    const editorName =
      sandpack.activeFile.split('/').pop() ?? sandpack.activeFile;
    const a11yOffText = isMacOS
      ? t('aria.editor-a11y-off-macos', { editorName })
      : t('aria.editor-a11y-off-non-macos', { editorName });
    const a11yOnText = isMacOS
      ? t('aria.editor-a11y-on-macos', { editorName })
      : t('aria.editor-a11y-on-non-macos', { editorName });

    const updateAccessibilityMode = (enabled: boolean) => {
      editor.updateOptions({
        accessibilitySupport: enabled ? 'on' : 'off',
        ariaLabel: enabled ? a11yOnText : a11yOffText
      });
    };

    const onAccessibilityModeChange = (event: Event) => {
      updateAccessibilityMode((event as CustomEvent<boolean>).detail);
    };

    updateAccessibilityMode(getAccessibilityMode());
    window.addEventListener(
      accessibilityModeChangeEvent,
      onAccessibilityModeChange
    );
    editor.onDidDispose(() => {
      window.removeEventListener(
        accessibilityModeChangeEvent,
        onAccessibilityModeChange
      );
    });

    editor.addAction({
      id: 'toggle-accessibility',
      label: 'Toggle Accessibility Mode',
      keybindings: [
        monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyE,
        monaco.KeyMod.WinCtrl | monaco.KeyCode.KeyE
      ],
      run: () => {
        setAccessibilityMode(!getAccessibilityMode());
        editor.focus();
      }
    });
  };

  return (
    <div className='monaco-editor-wrapper'>
      <MonacoEditor
        width='100%'
        height='100%'
        language={getLanguage(sandpack.activeFile)}
        theme='fcc-dark'
        editorWillMount={handleEditor}
        editorDidMount={handleEditorDidMount}
        key={sandpack.activeFile}
        defaultValue={code}
        onChange={value => {
          updateCode(value || '');
        }}
        options={{
          lineNumbersMinChars: 2,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true
        }}
      />
    </div>
  );
};

CustomMonacoEditor.displayname = 'CustomMonacoEditor';

export default CustomMonacoEditor;
