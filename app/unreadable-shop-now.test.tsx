import { screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { everywhere, list, press, seedAll } from 'testing/edit-screens';
import { UNREADABLE, raw, repairReads, toastTitles } from 'testing/unreadable';

const { SHOPPINGLISTS, ITEMS, MARKETS, CATEGORIES } = STORAGE_KEYS;
const both = { ...list, itemsIds: ['i1', 'i2'] };
const PATH = '/shopping-list/shop-now/l1';

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
  await seed(SHOPPINGLISTS, [both]);
});

afterEach(repairReads);

async function openAndCheckMilk() {
  await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });
  await visit(PATH);
  await screen.findByText(/Milk/);
  await press(/Milk/);
  await visit('/');
  jest.mocked(Toast.show).mockClear();
}

const checked = async () => (await stored(SHOPPINGLISTS))[0].checkedItemsIds;

describe.each([
  { kind: 'list', key: SHOPPINGLISTS },
  { kind: 'items', key: ITEMS },
])('shopping mode when the $kind cannot be read on return', ({ key }) => {
  describe.each(UNREADABLE)('after $how', ({ damage }) => {
    it('leaves nothing to check, add or finish, then shows the check again', async () => {
      await openAndCheckMilk();
      const repair = await damage(key);
      const before = await raw(SHOPPINGLISTS);

      await visit(PATH);

      expect(await screen.findByText('Could not load this shopping list.')).toBeTruthy();
      for (const gone of [/Milk/, /Bread/, 'Week', /^Add/, /Finish|End Shopping/]) {
        expect(screen.queryByText(gone, everywhere)).toBeNull();
      }
      expect(toastTitles()).toEqual(['Failed to load shopping list.']);
      expect(await raw(SHOPPINGLISTS)).toBe(before);

      await visit('/');
      await repair();
      await visit(PATH);
      await screen.findByText(/Bread/);
      await press(/Bread/);
      expect(await checked()).toEqual(['i1', 'i2']);
    });
  });
});

// Without the market, the items are grouped by category; without categories, by aisle.
describe.each([
  { kind: 'markets', key: MARKETS, sections: ['Fridge', 'Shelf'] },
  { kind: 'categories', key: CATEGORIES, sections: ['Aisle 7 - Dairy', 'Other Items'] },
])('shopping mode when only the $kind cannot be read', ({ key, sections }) => {
  describe.each(UNREADABLE)('after $how', ({ damage }) => {
    it('opens, warns, and stores a check beside the earlier one', async () => {
      await openAndCheckMilk();
      await damage(key);

      await visit(PATH);
      await screen.findByText(/Bread/);

      expect(toastTitles()).toEqual(['Items may be out of order.']);
      expect(screen.getByText(/Milk/)).toBeTruthy();
      for (const section of sections) expect(screen.getByText(section)).toBeTruthy();
      await press(/Bread/);
      expect(await checked()).toEqual(['i1', 'i2']);
    });
  });
});

describe('a list without a market, with unreadable categories', () => {
  it('puts every item under Other Items', async () => {
    await seed(SHOPPINGLISTS, [{ ...both, marketId: '' }]);
    await UNREADABLE[0].damage(CATEGORIES);
    await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });

    await visit(PATH);

    expect(await screen.findByText('Other Items')).toBeTruthy();
    expect(screen.getByText(/Milk/)).toBeTruthy();
    expect(screen.getByText(/Bread/)).toBeTruthy();
    expect(screen.queryByText('Fridge')).toBeNull();
    expect(screen.queryByText('Shelf')).toBeNull();
  });
});

describe.each(UNREADABLE)('a check tapped in an open list after $how', ({ damage }) => {
  it('is not stored', async () => {
    await renderApp({ 'shopping-list/shop-now/[id]/index': ShopNow });
    await visit(PATH);
    await screen.findByText(/Milk/);
    await damage(SHOPPINGLISTS);
    const before = await raw(SHOPPINGLISTS);

    // What a refused save shows is fix-silent-save-errors; only the stored text is under test.
    await press(/Milk/).catch(() => {});

    expect(await raw(SHOPPINGLISTS)).toBe(before);
  });
});
