/* global jest */
// Shopping mode through the real screen, for the tests of fix-silent-save-errors. The list has
// Milk, with quantity "2 un", and Bread, nothing checked.
import { Text } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { list, seedAll } from 'testing/edit-screens';

const { SHOPPINGLISTS } = STORAGE_KEYS;
export const both = { ...list, itemsIds: ['i1', 'i2'] };
export const PATH = '/shopping-list/shop-now/l1';
export const NOTICE = 'Not saved yet. Your next change will try again.';
export const REFUSED = {
  type: 'customError',
  text1: 'Error saving list',
  text2: 'Your latest changes are not saved.',
};
export const WRITE_LOG = `Error when saving data to key ${SHOPPINGLISTS}:`;
export const READ_LOG = `Error when reading data from key ${SHOPPINGLISTS}:`;

/** Opens l1; `others` are stored beside it. */
export async function open(record: typeof list = both, ...others: (typeof list)[]) {
  await seedAll();
  await seed(SHOPPINGLISTS, [record, ...others]);
  await renderApp({
    'shopping-list/index': () => <Text>Every list</Text>,
    'shopping-list/shop-now/[id]/index': ShopNow,
  });
  await visit(PATH);
  await screen.findByText(/Milk/);
  jest.mocked(Toast.show).mockClear();
}

/** Presses without waiting for the save, which the test holds open. */
export const tap = async (text: string | RegExp) =>
  act(async () => void fireEvent.press(screen.getByText(text)));

export const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options);
export const notice = () => screen.queryByText(NOTICE);
export const storedList = async () => (await stored(SHOPPINGLISTS))[0];
export const checked = async () => (await storedList()).checkedItemsIds;
export const expectLogged = (message: string) =>
  expect(console.error).toHaveBeenCalledWith(message, expect.anything());
