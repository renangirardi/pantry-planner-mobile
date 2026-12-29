// Brief fix-dropped-rows, "Not covered, to characterize first": the location rows of the item form.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditItem from 'app/pantry-items/[id]';
import CreateNewItem from 'app/pantry-items/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, stored, visit } from 'testing/app-router';
import { items, press, seedAll } from 'testing/edit-screens';
import { getAllIcons } from 'testing/lookups';
import { storedRecords } from 'testing/record-collections';

const { ITEMS } = STORAGE_KEYS;

async function open(path: '/pantry-items/create-new' | '/pantry-items/i1') {
  await renderApp({
    'pantry-items/create-new/index': CreateNewItem,
    'pantry-items/[id]/index': EditItem,
  });
  // The spy outlives each test; only this test's toasts may count.
  jest.mocked(Toast.show).mockClear();
  await visit(path);
}

const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options);

beforeEach(seedAll);

describe('item form, location rows on save', () => {
  it('drops a location row with nothing chosen when creating', async () => {
    await open('/pantry-items/create-new');
    await fireEvent.changeText(screen.getByPlaceholderText('Ex: Tomato Sauce'), 'Butter');
    await press('Select a category...');
    await press('Fridge');
    await press('Add location');

    await press('Create Item');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Item Created!' })]);
    const created = (await stored(ITEMS)).find((i: { name: string }) => i.name === 'Butter');
    expect(created.locations).toEqual([]);
  });

  it('drops a location row with nothing chosen when updating', async () => {
    await open('/pantry-items/i1');
    await screen.findByText('Corner');
    await press('Add location');

    await press('Update Item');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Item Updated!' })]);
    expect(await storedRecords(ITEMS)).toEqual(items);
  });

  it('stores the other locations unchanged after a row is removed', async () => {
    const corner = { marketId: 'm1', aisleId: 'a1' };
    const depot = { marketId: 'm2', aisleId: 'a2' };
    // A second place in Corner, whose ids the save must keep although no aisle has them.
    const last = { marketId: 'm1', aisleId: 'gone' };
    await seed(ITEMS, [{ ...items[0], locations: [corner, depot, last] }, items[1]]);
    await open('/pantry-items/i1');
    await screen.findByText('Depot');

    await act(async () => fireEvent.press(getAllIcons('trash-2')[1]));
    await press('Update Item');

    expect(toasts()).toEqual([expect.objectContaining({ text1: 'Item Updated!' })]);
    expect(await storedRecords(ITEMS)).toEqual([
      { ...items[0], locations: [corner, last] },
      items[1],
    ]);
  });
});

describe('item form, the market of a location', () => {
  it('clears the aisle of the location when another market is chosen', async () => {
    await open('/pantry-items/i1');
    expect(await screen.findByText('Dairy (Nº 7)')).toBeTruthy();

    await press('Corner');
    await press('Depot');

    expect(screen.getByText('Depot')).toBeTruthy();
    expect(screen.getByText('Select an aisle...')).toBeTruthy();
    expect(screen.queryByText('Dairy (Nº 7)')).toBeNull();

    // Another market has no label for the old aisle even if its id is kept; going back would.
    await press('Depot');
    await press('Corner');

    expect(screen.getByText('Select an aisle...')).toBeTruthy();
    expect(screen.queryByText('Dairy (Nº 7)')).toBeNull();
  });
});
