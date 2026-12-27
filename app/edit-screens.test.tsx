import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

import EditShoppingList from 'app/shopping-list/[id]';
import EditMarket from 'app/markets/[id]';
import EditItem from 'app/pantry-items/[id]';
import EditCategory from 'app/categories/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';

const market = { id: 'm1', name: 'Corner', aisles: [{ id: 'a1', name: 'Dairy', number: '7' }] };
const category = { id: 'c1', name: 'Fridge' };
const item = {
  id: 'i1',
  name: 'Milk',
  brand: 'Farm',
  categoryId: 'c1',
  locations: [{ marketId: 'm1', aisleId: 'a1' }],
};
const list = {
  id: 'l1',
  name: 'Week',
  marketId: 'm1',
  itemsIds: ['i1'],
  checkedItemsIds: [],
  itemQuantities: { i1: '2 un' },
  createdAt: '2026-01-02T00:00:00.000Z',
};

const SCREENS = [
  {
    screenName: 'list',
    route: 'shopping-list',
    Screen: EditShoppingList,
    key: STORAGE_KEYS.SHOPPINGLISTS,
    records: [list, { ...list, id: 'other', name: 'Party' }],
    shownValues: ['Week', '2 un'],
    shownTexts: ['Corner', /Milk/],
    notFound: 'Shopping list not found.',
    loadError: 'Could not load the shopping list data.',
    update: 'Update List',
    updated: 'List Updated!',
    saveError: 'Error saving list',
    deleteTitle: 'Delete List',
  },
  {
    screenName: 'market',
    route: 'markets',
    Screen: EditMarket,
    key: STORAGE_KEYS.MARKETS,
    records: [market, { ...market, id: 'other', name: 'Party' }],
    shownValues: ['Corner', 'Dairy', '7'],
    shownTexts: [],
    notFound: 'Market not found.',
    loadError: 'Could not load market data.',
    update: 'Update Market',
    updated: 'Market Updated!',
    saveError: 'Error saving market',
    deleteTitle: 'Delete Market',
  },
  {
    screenName: 'item',
    route: 'pantry-items',
    Screen: EditItem,
    key: STORAGE_KEYS.ITEMS,
    records: [item, { ...item, id: 'other', name: 'Party' }],
    shownValues: ['Milk', 'Farm'],
    shownTexts: ['Fridge', 'Corner', 'Dairy (Nº 7)'],
    notFound: 'Item not found.',
    loadError: 'Could not load item data.',
    update: 'Update Item',
    updated: 'Item Updated!',
    saveError: 'Error saving item',
    deleteTitle: 'Delete Item',
  },
  {
    screenName: 'category',
    route: 'categories',
    Screen: EditCategory,
    key: STORAGE_KEYS.CATEGORIES,
    records: [category, { id: 'other', name: 'Party' }],
    shownValues: ['Fridge'],
    shownTexts: [],
    notFound: 'Category not found.',
    loadError: 'Could not load category.',
    update: 'Update Category',
    updated: 'Category Updated!',
    saveError: 'Error',
    deleteTitle: 'Delete Category',
  },
];

describe.each(SCREENS)('edit $screenName screen', (spec) => {
  const { route, key, records, shownValues } = spec;
  let app: Awaited<ReturnType<typeof renderApp>>;
  const [first] = shownValues;
  const ids = async () => (await stored(key)).map((record: { id: string }) => record.id);

  beforeEach(async () => {
    await seed(STORAGE_KEYS.MARKETS, [market]);
    await seed(STORAGE_KEYS.CATEGORIES, [category]);
    await seed(STORAGE_KEYS.ITEMS, [item]);
    await seed(key, records);
    app = await renderApp({ [`${route}/[id]/index`]: spec.Screen });
  });

  const open = async (id: string = records[0].id) => {
    await visit(`/${route}/${id}`);
    await screen.findByDisplayValue(id === 'other' ? 'Party' : first);
  };

  it('shows the stored values on first open', async () => {
    await open();

    for (const value of shownValues) expect(screen.getByDisplayValue(value)).toBeTruthy();
    for (const text of spec.shownTexts) expect(await screen.findByText(text)).toBeTruthy();
  });

  it('shows "not found" and no form for an unknown id', async () => {
    await visit(`/${route}/missing`);

    expect(await screen.findByText(spec.notFound)).toBeTruthy();
    expect(screen.queryByText(spec.update)).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  it('shows the error toast and goes back when reading throws', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
    // Not an array, so the real service throws.
    await seed(key, {});

    await visit(`/${route}`);
    await visit(`/${route}/${records[0].id}`);

    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'customError', text2: spec.loadError })
    );
    // router.back() from a drawer screen returns home, not to the list screen.
    expect(app.getPathname()).toBe('/');
  });

  it('loads the other record when opened with a different id', async () => {
    await open();
    await visit(`/${route}`);

    await open('other');

    expect(screen.getByDisplayValue('Party')).toBeTruthy();
    expect(screen.queryByDisplayValue(first)).toBeNull();
  });

  it('saves, shows the success toast and goes to the list screen', async () => {
    await open();
    await fireEvent.changeText(screen.getByDisplayValue(first), 'Renamed');

    await act(async () => fireEvent.press(screen.getByText(spec.update)));

    expect(await stored(key)).toContainEqual(
      expect.objectContaining({ id: records[0].id, name: 'Renamed' })
    );
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'customSuccess', text1: spec.updated })
    );
    expect(app.getPathname()).toBe(`/${route}`);
  });

  it('keeps the typed value and shows the error toast when saving fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await open();
    await fireEvent.changeText(screen.getByDisplayValue(first), 'Renamed');
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk full'));

    await act(async () => fireEvent.press(screen.getByText(spec.update)));

    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'customError', text1: spec.saveError })
    );
    expect(screen.getByDisplayValue('Renamed')).toBeTruthy();
    expect(app.getPathname()).toBe(`/${route}/${records[0].id}`);
  });

  it('keeps the record when the delete confirmation is cancelled', async () => {
    await open();

    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText(spec.deleteTitle)).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByText('Cancel')));

    expect(screen.queryByText(spec.deleteTitle)).toBeNull();
    expect(await ids()).toContain(records[0].id);
  });

  it('deletes after confirmation and leaves the screen', async () => {
    await visit(`/${route}`);
    await open();

    await act(async () => fireEvent.press(screen.getByText('Delete')));
    expect(await ids()).toContain(records[0].id);
    // The last "Delete" is the confirmation button of the dialog.
    await act(async () => fireEvent.press(screen.getAllByText('Delete').at(-1)!));

    expect(await ids()).toEqual(['other']);
    // Categories call router.back(), which returns home; the others go to their list.
    expect(app.getPathname()).toBe(route === 'categories' ? '/' : `/${route}`);
  });
});
