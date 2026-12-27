// The pickers of the item and list forms with loads that do not overlap, as before
// fix-overlapping-picker-loads.
import { fireEvent, screen } from 'expo-router/testing-library';
import { Feather } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';

import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import { Market } from 'interfaces/Market';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { holdReads, list as seeded, press, seedAll } from 'testing/edit-screens';
import { storedRecords } from 'testing/record-collections';
import { createCategory, createMarket, newNameIn, openShortcut } from 'testing/shortcut-windows';
import { repairReads, toastTitles } from 'testing/unreadable';

// A new id on each call, so a stored id can only be the one of the record it names.
jest.mock('expo-crypto', () => {
  let count = 0;
  return { randomUUID: () => `created-${++count}` };
});

const { MARKETS, ITEMS, CATEGORIES, SHOPPINGLISTS } = STORAGE_KEYS;
const FAILED = 'Could not load some options.';
const MARKET_SELECT = 'Select a market (or leave blank)';
const FORMS = {
  list: { route: 'shopping-list', Screen: CreateNewShoppingList },
  item: { route: 'pantry-items', Screen: CreateNewItem },
};

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

async function open({ route, Screen }: (typeof FORMS)['list']) {
  renderApp({ [`${route}/create-new/index`]: Screen });
  jest.mocked(Toast.show).mockClear();
  await visit(`/${route}/create-new`);
}

async function idOf(key: string, name: string) {
  const records: { id: string; name: string }[] = await storedRecords(key);
  const found = records.find((record) => record.name === name);
  expect(found?.id).toBeTruthy();
  return found!.id;
}

/** The list the form saved, next to the seeded one. */
async function savedList() {
  await press('Save List');
  const lists: { id: string }[] = await storedRecords(SHOPPINGLISTS);
  expect(lists).toHaveLength(2);
  return lists.find(({ id }) => id !== seeded.id) as typeof seeded;
}

async function savedItem(name: string) {
  await newNameIn('Ex: Tomato Sauce', name);
  await press('Create Item');
  const records: { name: string }[] = await storedRecords(ITEMS);
  return records.find((record) => record.name === name);
}

/** In a shortcut window of the list form; the item is Newitem, of the category Fridge. */
async function createItemFromList() {
  await press('Add Items');
  await openShortcut('Register New Item');
  await newNameIn('Ex: Tomato Sauce', 'Newitem');
  await press('Select a category...');
  await press('Fridge');
  await press('Create Item');
}

describe('a record created in a shortcut window and then selected', () => {
  it('a market in the list form is stored by its id', async () => {
    await open(FORMS.list);
    await press(MARKET_SELECT);
    await createMarket();

    await press(MARKET_SELECT);
    await press('Newmart');

    expect((await savedList()).marketId).toBe(await idOf(MARKETS, 'Newmart'));
  });

  it('a market with an aisle in the item form is stored by both ids', async () => {
    await open(FORMS.item);
    await press('Select a category...');
    await press('Shelf');
    await press('Add location');
    await press('Select a market...');
    await openShortcut('Register New Market');
    await newNameIn('Ex: Supermarket Zaffari', 'Newmart');
    await newNameIn('Nº', '3');
    await newNameIn('Ex: Beverages, Cleaning...', 'Bakery');
    await press('Create Market');

    await press('Select a market...');
    await press('Newmart');
    await press('Select an aisle...');
    await press('Bakery');
    const item = await savedItem('Butter');

    const markets = (await storedRecords(MARKETS)) as unknown as Market[];
    const newmart = markets.find(({ name }) => name === 'Newmart')!;
    expect(item).toMatchObject({
      locations: [{ marketId: newmart.id, aisleId: newmart.aisles[0].id }],
    });
  });

  it('a category in the item form is stored by its id', async () => {
    await open(FORMS.item);
    await press('Select a category...');
    await createCategory();

    await press('Select a category...');
    await press('Newcat');
    const item = await savedItem('Butter');

    expect(item).toMatchObject({ categoryId: await idOf(CATEGORIES, 'Newcat') });
  });

  it('an item in the list form is stored by its id', async () => {
    await open(FORMS.list);
    await createItemFromList();

    await press('Add Items');
    await press(/Newitem/);
    await press('Done');

    expect((await savedList()).itemsIds).toEqual([await idOf(ITEMS, 'Newitem')]);
  });
});

describe('a selected item when a second load succeeds', () => {
  it.each([
    {
      record: 'a market',
      create: async () => {
        await press(MARKET_SELECT);
        await createMarket();
        await press(MARKET_SELECT);
      },
      offered: 'Newmart',
      close: () => press('Depot'),
    },
    {
      record: 'an item',
      create: async () => {
        await createItemFromList();
        await press('Add Items');
      },
      offered: /Newitem/,
      close: () => press('Done'),
    },
  ])('keeps its row and quantity after $record is created', async (spec) => {
    await open(FORMS.list);
    await press('Add Items');
    await press(/Milk/);
    await press('Done');
    fireEvent.changeText(screen.getByPlaceholderText('Qty (e.g. 2, 500g)'), '3');

    await spec.create();
    // Shows that the second load ended.
    expect(screen.getByText(spec.offered)).toBeTruthy();
    await spec.close();

    expect(screen.getByText(/Milk/)).toBeTruthy();
    expect(screen.getByDisplayValue('3')).toBeTruthy();
    expect((await savedList()).itemQuantities).toEqual({ i1: '3' });
  });
});

describe('a picker while the read of the other is held', () => {
  it.each([
    {
      picker: 'items',
      form: FORMS.list,
      held: MARKETS,
      openPicker: () => press('Add Items'),
      records: [/Milk/, /Bread/],
    },
    {
      picker: 'markets',
      form: FORMS.list,
      held: ITEMS,
      openPicker: () => press(MARKET_SELECT),
      records: ['Corner', 'Depot'],
    },
    {
      picker: 'categories',
      form: FORMS.item,
      held: MARKETS,
      openPicker: () => press('Select a category...'),
      records: ['Fridge', 'Shelf'],
    },
    {
      picker: 'markets',
      form: FORMS.item,
      held: CATEGORIES,
      openPicker: async () => {
        await press('Add location');
        await press('Select a market...');
      },
      records: ['Corner', 'Depot'],
    },
  ])('offers the $picker of the $form.route form', async ({ form, held, openPicker, records }) => {
    const reads = holdReads(held);
    await open(form);

    await openPicker();

    expect(reads.held).toHaveLength(1);
    for (const record of records) expect(screen.getByText(record)).toBeTruthy();
  });
});

describe('a load whose two reads fail', () => {
  it.each([
    { form: FORMS.list, keys: [MARKETS, ITEMS] },
    { form: FORMS.item, keys: [MARKETS, CATEGORIES] },
  ])('shows one toast in the $form.route form', async ({ form, keys }) => {
    // Not an array, so the service throws.
    for (const key of keys) await seed(key, {});

    await open(form);

    expect(console.error).toHaveBeenCalledTimes(2);
    expect(toastTitles()).toEqual([FAILED]);
  });
});

/** Presses the "x" next to the title of a shortcut window. */
function closeWindow(title: string) {
  let header = screen.getByText(title).parent!;
  while (header.findAllByType(Feather).length === 0) header = header.parent!;
  fireEvent.press(header.findByType(Feather));
}

describe('the item window of the list form, closed while its load is held', () => {
  it('shows no toast when that load then fails', async () => {
    await open(FORMS.list);
    const markets = holdReads(MARKETS);
    const categories = holdReads(CATEGORIES);
    await press('Add Items');
    await openShortcut('Register New Item');

    closeWindow('New Item');
    expect(screen.queryByPlaceholderText('Ex: Tomato Sauce')).toBeNull();
    expect([markets.held.length, categories.held.length]).toEqual([1, 1]);
    await markets.held[0].fail();
    await categories.held[0].fail();

    expect(console.error).toHaveBeenCalledTimes(2);
    expect(toastTitles()).toEqual([]);
  });
});
