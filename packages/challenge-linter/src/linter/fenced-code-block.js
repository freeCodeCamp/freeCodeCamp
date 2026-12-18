export const names = ['closed-code-blocks'];
export const description = 'Code blocks must have closing triple backticks';
export const tags = ['code'];
export const parser = 'micromark';
function rule(params, onError) {
  params.parsers.micromark.tokens
    .filter(token => token.type === 'codeFenced')
    .forEach(token => {
      const hasClosingFence =
        token.children.filter(child => child.type === 'codeFencedFence')
          .length === 2;
      if (!hasClosingFence || token.text.trim().slice(-3) !== '```') {
        onError({
          lineNumber: token.endLine,
          detail: `Code blocks must have closing triple backticks.`
        });
      }
    });
}
export { rule as function };
