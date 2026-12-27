// The pickers of the item and list forms with loads that do not overlap, as before
// fix-overlapping-picker-loads.
import { fireEvent, screen } from 'expo-router/testing-library';

import { Market } from 'interfaces/Market';
import { STORAGE_KEYS } from 'services/storage';
import { seed } from 'testing/app-router';
import { holdReads, press, seedAll } from 'testing/edit-screens';
import {
  FAILED,
  FORMS,
  MARKET_SELECT,
  closeWindow,
  createItemFromList,
  idOf,
  open,
  savedItem,
  savedList,
} from 'testing/form-pickers';
import { storedRecords } from 'testing/record-collections';
import { createCategory, createMarket, newNameIn, openShortcut } from 'testing/shortcut-windows';
import { repairReads, toastTitles } from 'testing/unreadable';

// A new id on each call, so a stored id can only be the one of the record it names.
jest.mock('expo-crypto', () => {
  let count = 0;
  return { randomUUID: () => `created-${++count}` };
});

const { MARKETS, ITEMS, CATEGORIES } = STORAGE_KEYS;

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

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
    await fireEvent.changeText(screen.getByPlaceholderText('Qty (e.g. 2, 500g)'), '3');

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

describe('the item window of the list form, closed while its load is held', () => {
  it('shows no toast when that load then fails', async () => {
    await open(FORMS.list);
    const markets = holdReads(MARKETS);
    const categories = holdReads(CATEGORIES);
    await press('Add Items');
    await openShortcut('Register New Item');

    await closeWindow('New Item');
    expect(screen.queryByPlaceholderText('Ex: Tomato Sauce')).toBeNull();
    expect([markets.held.length, categories.held.length]).toEqual([1, 1]);
    await markets.held[0].fail();
    await categories.held[0].fail();

    expect(console.error).toHaveBeenCalledTimes(2);
    expect(toastTitles()).toEqual([]);
  });
});
