/* global jest */
// Creating a record in a shortcut window of the item form or the list form.
import { act, fireEvent, screen } from 'expo-router/testing-library';

import { press } from 'testing/edit-screens';

export const newNameIn = async (placeholder: string, value: string) =>
  fireEvent.changeText(screen.getByPlaceholderText(placeholder), value);

// The picker closes itself and opens the window after a short delay.
export const openShortcut = async (button: string) => {
  await press(button);
  await act(async () => jest.advanceTimersByTime(100));
};

export const createMarket = async () => {
  await openShortcut('Register New Market');
  await newNameIn('Ex: Supermarket Zaffari', 'Newmart');
  await press('Create Market');
};

export const createCategory = async () => {
  await openShortcut('Register New Category');
  await newNameIn('Ex: Dairy & Eggs', 'Newcat');
  await press('Create Category');
};
