import type { TFunction } from 'i18next';
import type * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';
import store from 'store';

export function initializeMonacoAccessibility(
  editor: monaco.editor.IStandaloneCodeEditor,
  monacoApi: typeof monaco,
  t: TFunction,
  editorName: string
): boolean {
  const syncAccessibility = () => {
    const enabled = !!store.get('accessibilityMode');
    const isMacOS = navigator.userAgent.includes('Mac OS');
    const ariaLabel = enabled
      ? isMacOS
        ? t('aria.editor-a11y-on-macos', { editorName })
        : t('aria.editor-a11y-on-non-macos', { editorName })
      : isMacOS
        ? t('aria.editor-a11y-off-macos', { editorName })
        : t('aria.editor-a11y-off-non-macos', { editorName });

    editor.updateOptions({
      accessibilitySupport: enabled ? 'on' : 'auto',
      ariaLabel
    });
    return enabled;
  };

  const toggleAction = editor.addAction({
    id: 'toggle-accessibility',
    label: 'Toggle Accessibility Mode',
    keybindings: [
      monacoApi.KeyMod.CtrlCmd | monacoApi.KeyCode.KeyE,
      monacoApi.KeyMod.WinCtrl | monacoApi.KeyCode.KeyE
    ],
    run: () => {
      store.set('accessibilityMode', !store.get('accessibilityMode'));
      syncAccessibility();
    }
  });

  // Another example or file may have changed the preference since mounting.
  const focusListener = editor.onDidFocusEditorText(syncAccessibility);
  editor.onDidDispose(() => {
    toggleAction.dispose();
    focusListener.dispose();
  });

  return syncAccessibility();
}
