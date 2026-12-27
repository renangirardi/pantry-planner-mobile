// Brief fix-stale-edit-forms, criterion 1, through the real shopping mode screen.
import { screen } from 'expo-router/testing-library';

import EditShoppingList from 'app/shopping-list/[id]';
import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { list, press, seedAll } from 'testing/edit-screens';

const storedList = async () => (await stored(STORAGE_KEYS.SHOPPINGLISTS))[0];

it('criterion 1: an item checked in shopping mode stays checked after "Update List"', async () => {
  await seedAll();
  await seed(STORAGE_KEYS.SHOPPINGLISTS, [{ ...list, itemsIds: ['i1', 'i2'] }]);
  await renderApp({
    'shopping-list/[id]/index': EditShoppingList,
    'shopping-list/shop-now/[id]/index': ShopNow,
  });
  await visit('/shopping-list/l1');
  await screen.findByDisplayValue('Week');

  await visit('/shopping-list/shop-now/l1');
  await screen.findByText("Let's get everything.");
  await press(/Milk/);
  expect((await storedList()).checkedItemsIds).toEqual(['i1']);
  await visit('/shopping-list/l1');
  await screen.findByDisplayValue('Week');
  await press('Update List');

  expect((await storedList()).checkedItemsIds).toEqual(['i1']);
});
