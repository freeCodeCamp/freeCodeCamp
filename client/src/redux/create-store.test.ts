import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  removePortalWindow,
  setShowPreviewPortal,
  storePortalWindow
} from '../templates/Challenges/redux/actions';
import {
  portalDocumentSelector,
  portalWindowSelector
} from '../templates/Challenges/redux/selectors';
import { createStore } from './create-store';

vi.mock('../utils/get-words');

interface MockDocument {
  defaultView?: MockWindow;
}

interface MockWindow {
  document: MockDocument;
  window?: MockWindow;
  self?: MockWindow;
  top?: MockWindow;
  parent?: MockWindow;
  frames?: MockWindow;
}

const createCircularWindowMock = (): MockWindow => {
  const doc: MockDocument = {};
  const mockWindow: MockWindow = { document: doc };
  mockWindow.window = mockWindow;
  mockWindow.self = mockWindow;
  mockWindow.top = mockWindow;
  mockWindow.parent = mockWindow;
  mockWindow.frames = mockWindow;
  doc.defaultView = mockWindow;
  return mockWindow;
};

describe('createStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stores a circular portal window without overflowing the stack or logging serialization errors', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const store = createStore();
    const mockWindow = createCircularWindowMock();

    expect(() => store.dispatch(storePortalWindow(mockWindow))).not.toThrow();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(portalWindowSelector(store.getState())).toBe(mockWindow);
    expect(portalDocumentSelector(store.getState())).toBe(mockWindow.document);
  });

  it('handles subsequent actions and portal window removal without throwing or logging serialization errors', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const store = createStore();
    const mockWindow = createCircularWindowMock();

    store.dispatch(storePortalWindow(mockWindow));

    expect(() => store.dispatch(setShowPreviewPortal(true))).not.toThrow();
    expect(() => store.dispatch(removePortalWindow())).not.toThrow();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(portalWindowSelector(store.getState())).toBeNull();
  });
});
