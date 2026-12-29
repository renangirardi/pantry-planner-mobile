/* global jest */
// The create and edit screens of markets and items, for the tests of what their rows save.
import { act } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditMarket from 'app/markets/[id]';
import CreateNewMarket from 'app/markets/create-new';
import EditItem from 'app/pantry-items/[id]';
import CreateNewItem from 'app/pantry-items/create-new';
import { renderApp, visit } from 'testing/app-router';
import { press } from 'testing/edit-screens';

export const MARKET_NAME = 'Ex: Supermarket Zaffari';
export const AISLE_NAME = 'Ex: Beverages, Cleaning...';

async function openAt(routes: Parameters<typeof renderApp>[0], path: string) {
  const app = await renderApp(routes);
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit(path);
  return app;
}

export const openMarketForm = (path: '/markets/create-new' | '/markets/m1') =>
  openAt({ 'markets/create-new/index': CreateNewMarket, 'markets/[id]/index': EditMarket }, path);

export const openItemForm = (path: '/pantry-items/create-new' | '/pantry-items/i1') =>
  openAt(
    { 'pantry-items/create-new/index': CreateNewItem, 'pantry-items/[id]/index': EditItem },
    path
  );

/** A new row takes its id from the clock, which the router's fake timers freeze. */
export async function addAisle() {
  await act(async () => jest.advanceTimersByTime(1));
  await press('Add aisle');
}
