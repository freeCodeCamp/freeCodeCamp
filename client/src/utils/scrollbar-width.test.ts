import store from 'store';
import { afterEach, describe, expect, it } from 'vitest';

import { getScrollbarWidth } from './scrollbar-width';

describe('getScrollbarWidth', () => {
  afterEach(() => {
    store.clearAll();
  });

  it('returns 5 when no width has been stored', () => {
    expect(getScrollbarWidth()).toBe(5);
  });

  it.each([5, 10, 15, 20, 25])('returns the stored width of %i', width => {
    store.set('monacoScrollbarWidth', width);
    expect(getScrollbarWidth()).toBe(width);
  });

  it.each([0, 4, 26, 100, -10])(
    'falls back to 5 when the stored width of %i is out of range',
    width => {
      store.set('monacoScrollbarWidth', width);
      expect(getScrollbarWidth()).toBe(5);
    }
  );
});
