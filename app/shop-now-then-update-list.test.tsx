// Criterion 2 of fix-overlapping-saves, through the real shopping mode and edit screens.
import { Text } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';

import EditShoppingList from 'app/shopping-list/[id]';
import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { press, seedAll } from 'testing/edit-screens';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { PATH, both, checked, storedList, tap } from 'testing/shop-mode';

const { SHOPPINGLISTS } = STORAGE_KEYS;

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

it('criterion 2: a check-off whose write is held survives "Update List"', async () => {
  await seedAll();
  await seed(SHOPPINGLISTS, [both]);
  await renderApp({
    'shopping-list/index': () => <Text>Every list</Text>,
    'shopping-list/[id]/index': EditShoppingList,
    'shopping-list/shop-now/[id]/index': ShopNow,
  });
  await visit(PATH);
  await screen.findByText(/Milk/);
  const held = holdWrite(SHOPPINGLISTS);
  await tap(/Milk/);

  await visit('/shopping-list/l1');

  expect(screen.getByText('Loading list data...')).toBeTruthy();
  expect(screen.queryByText('Update List')).toBeNull();
  expect(screen.queryByDisplayValue('Week')).toBeNull();
  await act(async () => held.finish());
  const name = await screen.findByDisplayValue('Week');
  await act(async () => fireEvent.changeText(name, 'Party'));
  await press('Update List');

  expect((await storedList()).name).toBe('Party');
  expect(await checked()).toEqual(['i1']);
});
