import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import i18nTestConfig from '../../../../i18n/config-for-tests';
import translations from '../../../../i18n/locales/english/translations.json';
import { ns } from '../../../redux/settings/action-types';
import {
  submitNewUsername,
  validateUsername
} from '../../../redux/settings/actions';
import UsernameSettings from './username';

vi.unmock('react-i18next');

i18nTestConfig.addResourceBundle(
  'en',
  'translations',
  translations,
  true,
  true
);

const username = 'current-camper';

function renderUsername({ isValidUsername = true } = {}) {
  const store = configureStore({
    reducer: () => ({
      [ns]: {
        usernameValidation: {
          isValidUsername,
          fetchState: { pending: false }
        }
      }
    })
  });
  const dispatch = vi.spyOn(store, 'dispatch');
  const setIsEditing = vi.fn();

  render(
    <Provider store={store}>
      <I18nextProvider i18n={i18nTestConfig}>
        <UsernameSettings username={username} setIsEditing={setIsEditing} />
      </I18nextProvider>
    </Provider>
  );

  return { dispatch, setIsEditing };
}

const getUsernameInput = () =>
  screen.getByRole('textbox', { name: 'Username' });

const getSaveButton = () =>
  screen.getByRole('button', { name: 'Save Username' });

describe.each(['clicking Save', 'pressing Enter'])(
  '<UsernameSettings /> when %s',
  method => {
    const attemptSave = async (user: ReturnType<typeof userEvent.setup>) => {
      if (method === 'clicking Save') {
        await user.click(getSaveButton());
      } else {
        await user.keyboard('{Enter}');
      }
    };

    it('shows the current username and prevents saving an unchanged value', async () => {
      const user = userEvent.setup();
      const { dispatch, setIsEditing } = renderUsername();

      expect(getUsernameInput()).toHaveValue(username);
      expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');

      await user.clear(getUsernameInput());
      await user.type(getUsernameInput(), 'new-camper');
      expect(getSaveButton()).not.toHaveAttribute('aria-disabled', 'true');

      await user.clear(getUsernameInput());
      await user.type(getUsernameInput(), username);
      expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');

      await attemptSave(user);
      expect(dispatch).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: submitNewUsername.toString() })
      );
      expect(setIsEditing).not.toHaveBeenCalled();
    });

    it.each([
      ['404', 'Username "404" is a reserved error code'],
      [
        'user!',
        "Username \"user!\" contains invalid characters. Use only alphanumeric values like 'camperbot', or 'camperbot123'."
      ],
      ['us', 'Username "us" is too short']
    ])(
      'shows the validation error for %s and prevents saving',
      async (value, message) => {
        const user = userEvent.setup();
        const { dispatch, setIsEditing } = renderUsername();

        await user.clear(getUsernameInput());
        await user.type(getUsernameInput(), value);

        expect(screen.getByRole('alert').textContent).toBe(message);
        expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');

        await attemptSave(user);
        expect(dispatch).not.toHaveBeenCalledWith(
          expect.objectContaining({ type: submitNewUsername.toString() })
        );
        expect(setIsEditing).not.toHaveBeenCalled();
      }
    );

    it('requests availability and prevents saving an unavailable username', async () => {
      const user = userEvent.setup();
      const { dispatch, setIsEditing } = renderUsername({
        isValidUsername: false
      });
      const unavailableUsername = 'another-camper';

      await user.clear(getUsernameInput());
      await user.type(getUsernameInput(), unavailableUsername);

      expect(dispatch).toHaveBeenCalledWith(
        validateUsername(unavailableUsername)
      );
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Username not available'
      );
      expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');

      await attemptSave(user);
      expect(dispatch).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: submitNewUsername.toString() })
      );
      expect(setIsEditing).not.toHaveBeenCalled();
    });

    it('submits the entered username without changing its case', async () => {
      const user = userEvent.setup();
      const { dispatch, setIsEditing } = renderUsername();
      const newUsername = 'New-Camper';

      await user.clear(getUsernameInput());
      await user.type(getUsernameInput(), newUsername);

      await attemptSave(user);

      expect(dispatch).toHaveBeenCalledWith(submitNewUsername(newUsername));
      expect(setIsEditing).toHaveBeenCalledWith(false);
    });
  }
);
