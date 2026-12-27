// Criteria 1 to 3 of fix-overlapping-picker-loads: the first load ends after the second. The
// hold is restored once the first load's read is taken, so later reads run.
import { fireEvent, screen } from 'expo-router/testing-library';

import { Market } from 'interfaces/Market';
import { STORAGE_KEYS } from 'services/storage';
import { holdReads, press, seedAll } from 'testing/edit-screens';
import {
  FORMS,
  MARKET_SELECT,
  createItemFromList,
  idOf,
  open,
  openMarketPicker,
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

/** Opens the form with the first load's read of `key` held, and lets later reads run. */
async function openWithFirstReadHeld(form: (typeof FORMS)['list'], key: string) {
  const reads = holdReads(key);
  await open(form);
  reads.restore();
  expect(reads.held).toHaveLength(1);
  return reads.held[0];
}

describe('criterion 1: a new record stays offered and selected', () => {
  it('a market in the list form', async () => {
    const first = await openWithFirstReadHeld(FORMS.list, MARKETS);
    await press(MARKET_SELECT);
    await createMarket();
    await press(MARKET_SELECT);
    await press('Newmart');

    await first.finish();

    await press('Newmart');
    const [, option] = screen.getAllByText('Newmart');
    await fireEvent.press(option);
    expect((await savedList()).marketId).toBe(await idOf(MARKETS, 'Newmart'));
  });

  it('an item in the list form, with its quantity', async () => {
    const first = await openWithFirstReadHeld(FORMS.list, ITEMS);
    await createItemFromList();
    await press('Add Items');
    await press(/Newitem/);
    await press('Done');
    await fireEvent.changeText(screen.getByPlaceholderText('Qty (e.g. 2, 500g)'), '3');

    await first.finish();

    expect(screen.getByText(/Newitem/)).toBeTruthy();
    expect(screen.getByDisplayValue('3')).toBeTruthy();
    await press('Add Items');
    // The row of the form and the option of the picker.
    expect(screen.getAllByText(/Newitem/)).toHaveLength(2);
    await press('Done');
    const saved = await savedList();
    const id = await idOf(ITEMS, 'Newitem');
    expect(saved.itemsIds).toEqual([id]);
    expect(saved.itemQuantities).toEqual({ [id]: '3' });
  });

  it('a category in the item form', async () => {
    const first = await openWithFirstReadHeld(FORMS.item, CATEGORIES);
    await press('Select a category...');
    await createCategory();
    await press('Select a category...');
    await press('Newcat');

    await first.finish();

    await press('Newcat');
    const [, option] = screen.getAllByText('Newcat');
    await fireEvent.press(option);
    const item = await savedItem('Butter');
    expect(item).toMatchObject({ categoryId: await idOf(CATEGORIES, 'Newcat') });
  });
});

describe("criterion 2: a new market's aisle can be chosen", () => {
  it('after the first load ends, and is stored with the market', async () => {
    const first = await openWithFirstReadHeld(FORMS.item, MARKETS);
    await press('Select a category...');
    await press('Shelf');
    await openMarketPicker(FORMS.item);
    await openShortcut('Register New Market');
    await newNameIn('Ex: Supermarket Zaffari', 'Newmart');
    await newNameIn('Nº', '3');
    await newNameIn('Ex: Beverages, Cleaning...', 'Bakery');
    await press('Create Market');
    await press('Select a market...');
    await press('Newmart');

    await first.finish();

    expect(screen.getByText('Newmart')).toBeTruthy();
    await press('Select an aisle...');
    await press('Bakery');
    const item = await savedItem('Butter');
    const markets = (await storedRecords(MARKETS)) as unknown as Market[];
    const newmart = markets.find(({ name }) => name === 'Newmart')!;
    expect(item).toMatchObject({
      locations: [{ marketId: newmart.id, aisleId: newmart.aisles[0].id }],
    });
  });
});

describe('criterion 3: an earlier load that fails late', () => {
  it.each([FORMS.list, FORMS.item])(
    'says nothing in the $route form, and is still logged',
    async (form) => {
      const first = await openWithFirstReadHeld(form, MARKETS);
      await openMarketPicker(form);
      await createMarket();

      await first.fail();

      expect(toastTitles()).toEqual(['Market Created!']);
      expect(console.error).toHaveBeenCalledTimes(1);
      await press(form === FORMS.list ? MARKET_SELECT : 'Select a market...');
      expect(screen.getByText('Newmart')).toBeTruthy();
    }
  );
});
