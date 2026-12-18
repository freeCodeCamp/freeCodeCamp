import { describe, beforeAll, it, expect } from 'vitest';
import parseFixture from '../../__fixtures__/parse-fixture';
import mdastToHTML from './mdast-to-html';

describe('mdast-to-html', () => {
  let mdastMixedNodes, singleNode, inlineHTMLNodes;

  beforeAll(async () => {
    const mdastMixedAST = await parseFixture('mixed-nodes.md');
    const mdastInlineHTMLAST = await parseFixture('inline-html.md');
    mdastMixedNodes = mdastMixedAST.children;
    singleNode = mdastMixedAST.children[0];
    inlineHTMLNodes = mdastInlineHTMLAST.children;
  });

  it('should return a string', () => {
    expect.assertions(1);
    const actual = mdastToHTML(mdastMixedNodes);
    expect(typeof actual).toBe('string');
  });

  it('throws if it is not passed an array', () => {
    expect.assertions(1);
    expect(() => mdastToHTML(singleNode)).toThrow(
      'mdastToHTML expects an array argument'
    );
  });

  it('should not escape html', () => {
    const actual = mdastToHTML(mdastMixedNodes);
    expect(actual).toBe(`<p>Paragraph 1</p>
<p>Third <em>hint</em> with <code>code</code> and <code>inline code</code></p>`);
  });

  it('should put inline html inside the enclosing paragraph', () => {
    const actual = mdastToHTML(inlineHTMLNodes);
    expect(actual).toBe(
      '<p><code> code in </code> code tags <em>emphasis</em> followed' +
        ' by <div><span>some nested html </span></div></p>'
    );
  });

  it('should validate the HTML', () => {
    const nodesWithDisallowedTag = [
      {
        type: 'paragraph',
        children: [
          {
            type: 'html',
            value: '<script>alert("test")</script>'
          }
        ]
      }
    ];

    expect(() => mdastToHTML(nodesWithDisallowedTag)).toThrow(
      'HTML validation failed'
    );
  });

  it.each([
    {
      attribute: 'srcset',
      html: '<img src="fallback.png" srcset="one.png 1x, two.png 2x" alt="chart">'
    },
    {
      attribute: 'referrerpolicy',
      html: '<iframe src="https://example.com" referrerpolicy="no-referrer"></iframe>'
    }
  ])('preserves raw HTML with an allowed $attribute', ({ html }) => {
    const nodes = [{ type: 'html', value: html }];

    expect(mdastToHTML(nodes)).toBe(html);
  });
});
