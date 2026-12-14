declare module '@freecodecamp/loop-protect';
declare module '@freecodecamp/strip-comments';
declare module '@types/react-redux';
declare module '@types/validator';
declare module '@types/lodash-es';
declare module '*.css';
declare module '*.svg' {
  const content: string;
  export default content;
}
declare module '*.woff' {
  const url: string;
  export default url;
}

declare module '*.png' {
  const content: string;
  export default content;
}

declare module 'sha-1' {
  export default function sha1(str: string): string;
}

// This has to be declared as var, not let or const, to be added to globalThis
// oxlint-disable-next-line no-var
declare var MathJax: {
  Hub: {
    Config: (attributes: {
      tex2jax: {
        inlineMath: Array<string[]>;
        processEscapes: boolean;
        processClass: string;
      };
    }) => void;
    Queue: (attributes: unknown[]) => void;
  };
};

declare module 'monaco-editor/esm/vs/base/common/platform.js';
declare module 'monaco-editor/esm/vs/editor/common/core/selection.js' {
  export { Selection } from 'monaco-editor/esm/vs/editor/editor.api.js';
}
declare module 'monaco-editor/esm/vs/editor/common/standalone/standaloneEnums.js' {
  export { SelectionDirection } from 'monaco-editor/esm/vs/editor/editor.api.js';
}
