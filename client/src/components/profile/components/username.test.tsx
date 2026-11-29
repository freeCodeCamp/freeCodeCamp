import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { ns } from '../../../redux/settings/action-types';
import { submitNewUsername } from '../../../redux/settings/actions';
import UsernameSettings from './username';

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
      <UsernameSettings username={username} setIsEditing={setIsEditing} />
    </Provider>
  );

  return { dispatch, setIsEditing };
}

const getUsernameInput = () =>
  screen.getByRole('textbox', { name: 'settings.labels.username' });

const getSaveButton = () =>
  screen.getByRole('button', {
    name: 'buttons.save settings.labels.username'
  });

describe('<UsernameSettings />', () => {
  it('shows the current username and disables saving an unchanged value', async () => {
    const user = userEvent.setup();
    renderUsername();

    expect(getUsernameInput()).toHaveValue(username);
    expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');

    await user.clear(getUsernameInput());
    await user.type(getUsernameInput(), 'new-camper');
    expect(getSaveButton()).not.toHaveAttribute('aria-disabled', 'true');

    await user.clear(getUsernameInput());
    await user.type(getUsernameInput(), username);
    expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it.each([
    ['404', 'is a reserved error code'],
    ['user!', 'contains invalid characters'],
    ['us', 'is too short']
  ])(
    'shows the validation error for %s and prevents saving',
    async (value, error) => {
      const user = userEvent.setup();
      const { dispatch } = renderUsername();

      await user.clear(getUsernameInput());
      await user.type(getUsernameInput(), value);

      expect(screen.getByRole('alert')).toHaveTextContent(
        `settings.username.${error}`
      );
      expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');
      await user.click(getSaveButton());
      expect(dispatch).not.toHaveBeenCalledWith(submitNewUsername(value));
    }
  );

  it('shows an unavailable username message and prevents saving', async () => {
    const user = userEvent.setup();
    const { dispatch } = renderUsername({ isValidUsername: false });
    const unavailableUsername = 'another-camper';

    await user.clear(getUsernameInput());
    await user.type(getUsernameInput(), unavailableUsername);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'settings.username.unavailable'
    );
    expect(getSaveButton()).toHaveAttribute('aria-disabled', 'true');

    await user.click(getSaveButton());
    expect(dispatch).not.toHaveBeenCalledWith(
      submitNewUsername(unavailableUsername)
    );
  });

  it.each(['clicking Save', 'pressing Enter'])(
    'submits the entered username without changing its case when %s',
    async method => {
      const user = userEvent.setup();
      const { dispatch, setIsEditing } = renderUsername();
      const newUsername = 'New-Camper';

      await user.clear(getUsernameInput());
      await user.type(getUsernameInput(), newUsername);

      if (method === 'clicking Save') {
        await user.click(getSaveButton());
      } else {
        await user.keyboard('{Enter}');
      }

      expect(dispatch).toHaveBeenCalledWith(submitNewUsername(newUsername));
      expect(setIsEditing).toHaveBeenCalledWith(false);
    }
  );
});
