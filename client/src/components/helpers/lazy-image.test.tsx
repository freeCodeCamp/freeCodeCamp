import React from 'react';
import { renderToString } from 'react-dom/server';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import LazyImage from './lazy-image';

describe('LazyImage', () => {
  it('shows an image that finished loading before hydration', () => {
    const element = <LazyImage alt='Alumni' src='/Shawn.png' />;
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    const image = container.querySelector('img');
    if (!image) throw new Error('Expected server-rendered image');
    Object.defineProperties(image, {
      complete: { value: true },
      naturalWidth: { value: 320 }
    });
    fireEvent.load(image);

    render(element, { container, hydrate: true });

    expect(image).toHaveClass('img-loaded');
  });

  it('does not show a broken image as loaded', () => {
    const element = <LazyImage alt='Alumni' src='/missing.png' />;
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    const image = container.querySelector('img');
    if (!image) throw new Error('Expected server-rendered image');
    Object.defineProperties(image, {
      complete: { value: true },
      naturalWidth: { value: 0 }
    });

    render(element, { container, hydrate: true });

    expect(image).toHaveClass('img-loading');
  });

  it('still waits for the load event on a pending image', () => {
    render(<LazyImage alt='Alumni' src='/Shawn.png' />);
    const image = screen.getByRole('img');
    expect(image).toHaveClass('img-loading');
    fireEvent.load(image);
    expect(image).toHaveClass('img-loaded');
  });
});
