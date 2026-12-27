// Brief fix-silent-save-errors, characterization: the Add window and "Finish" while saves
// work. Nothing starts checked, so no test records the check-offs that are lost today.
import { Text } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import ShopNow from 'app/shopping-list/shop-now/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { list, press, seedAll } from 'testing/edit-screens';
import { raw, toastTitles } from 'testing/unreadable';

const { SHOPPINGLISTS } = STORAGE_KEYS;
const both = { ...list, itemsIds: ['i1', 'i2'] };
// Sorts after "Week": every save stores the lists ordered by name.
const other = { ...list, id: 'l2', name: 'Xmas' };
const WINDOW = 'Add Forgotten Items';
// The brand in parentheses is written only in the Add window, never in the list behind it.
const MILK_OPTION = /\(Farm\)/;
const BREAD_OPTION = /\(Oven\)/;

async function open(record: typeof list) {
  await seedAll();
  await seed(SHOPPINGLISTS, [record, other]);
  await renderApp({
    'shopping-list/index': () => <Text>Every list</Text>,
    'shopping-list/shop-now/[id]/index': ShopNow,
  });
  await visit('/shopping-list/shop-now/l1');
  await screen.findByText(/Milk/);
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
}

const typeQuantity = async (from: string, to: string) =>
  act(async () => fireEvent.changeText(screen.getByDisplayValue(from), to));

describe('the Add window of shopping mode, with saves working', () => {
  it('stores an added item and shows it in the list', async () => {
    await open(list);
    await press('Add Items');

    await press(BREAD_OPTION);

    expect(await stored(SHOPPINGLISTS)).toEqual([{ ...list, itemsIds: ['i1', 'i2'] }, other]);
    // The list behind the open window already shows it.
    expect(screen.getByText('Bread')).toBeTruthy();
    await press('Done');
    expect(screen.queryByText(WINDOW)).toBeNull();
    expect(screen.getByText('Bread')).toBeTruthy();
    expect(screen.getByText('Other Items')).toBeTruthy();
    expect(screen.getByText('0 of 2 items')).toBeTruthy();
    expect(toastTitles()).toEqual([]);
  });

  it('stores the removal of an item and of its quantity, and hides it', async () => {
    await open(both);
    await press('Add Items');

    await press(MILK_OPTION);

    const removed = { ...both, itemsIds: ['i2'], itemQuantities: {} };
    expect(await stored(SHOPPINGLISTS)).toEqual([removed, other]);
    expect(screen.getByText('0 of 1 items')).toBeTruthy();
    expect(screen.queryByText('Dairy')).toBeNull();
    await press('Done');
    expect(screen.queryByText(/Milk/)).toBeNull();
    expect(screen.getByText('Bread')).toBeTruthy();
    expect(screen.getByText('0 of 1 items')).toBeTruthy();
    expect(toastTitles()).toEqual([]);
  });

  it('stores a typed quantity on "Done", not while it is typed', async () => {
    await open(list);
    await press('Add Items');
    const before = await raw(SHOPPINGLISTS);

    await typeQuantity('2 un', '3 un');

    expect(await raw(SHOPPINGLISTS)).toBe(before);
    await press('Done');
    const typed = { ...list, itemQuantities: { i1: '3 un' } };
    expect(await stored(SHOPPINGLISTS)).toEqual([typed, other]);
    expect(screen.queryByText(WINDOW)).toBeNull();
    expect(screen.getByText('3 un • Milk')).toBeTruthy();
    expect(toastTitles()).toEqual([]);
  });

  it('keeps a typed quantity when another item is added before "Done"', async () => {
    await open(list);
    await press('Add Items');
    await typeQuantity('2 un', '3 un');

    await press(BREAD_OPTION);
    await press('Done');

    const saved = { ...list, itemsIds: ['i1', 'i2'], itemQuantities: { i1: '3 un' } };
    expect(await stored(SHOPPINGLISTS)).toEqual([saved, other]);
    expect(screen.getByText('3 un • Milk')).toBeTruthy();
  });
});

describe('"Finish" in shopping mode', () => {
  it('goes to the lists with items left and leaves the stored text unchanged', async () => {
    await open(both);
    const before = await raw(SHOPPINGLISTS);
    await press('End Shopping Early');
    expect(screen.getByText('You still have 2 items left. End anyway?')).toBeTruthy();

    await press('Finish');

    expect(await screen.findByText('Every list')).toBeTruthy();
    expect(await raw(SHOPPINGLISTS)).toBe(before);
    expect(toastTitles()).toEqual(['Shopping Complete! 🎉']);
  });
});
