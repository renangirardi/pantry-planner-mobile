// Brief fix-dropped-rows, criterion 4 and the location edge cases: the item form stores a
// location that has a market and no aisle.
import { fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditItem from 'app/pantry-items/[id]';
import CreateNewItem from 'app/pantry-items/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { items, markets, press, seedAll } from 'testing/edit-screens';
import { storedRecords } from 'testing/record-collections';
import { rejectReads, repairReads } from 'testing/unreadable';

// The stored id of a new item, so that the test can reopen it.
jest.mock('expo-crypto', () => ({ randomUUID: () => 'created' }));

const { ITEMS, MARKETS } = STORAGE_KEYS;
const NO_AISLE = 'Select an aisle...';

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
const success = (text1: string) => [expect.objectContaining({ type: 'customSuccess', text1 })];

const item = async (id: string) =>
  (await storedRecords(ITEMS)).find((record) => record.id === id) as (typeof items)[number];

/** Stores Milk with these locations instead of its own. */
const seedMilk = (...locations: object[]) => seed(ITEMS, [{ ...items[0], locations }, items[1]]);

async function updateMilk() {
  await open('/pantry-items/i1');
  await screen.findByDisplayValue('Milk');
  jest.mocked(Toast.show).mockClear();
  await press('Update Item');
}

async function createButter(marketName: string) {
  await open('/pantry-items/create-new');
  await fireEvent.changeText(screen.getByPlaceholderText('Ex: Tomato Sauce'), 'Butter');
  await press('Select a category...');
  await press('Fridge');
  await press('Add location');
  await press('Select a market...');
  await press(marketName);
  await press('Create Item');
}

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(repairReads);

describe('criterion 4: a location without an aisle is stored and shown again', () => {
  async function expectStoredAndShown(id: string, marketId: string, marketName: string) {
    expect((await item(id)).locations).toEqual([{ marketId, aisleId: '' }]);

    await visit(`/pantry-items/${id}`);

    expect(await screen.findByText(marketName)).toBeTruthy();
    expect(screen.getByText(NO_AISLE)).toBeTruthy();
  }

  it('for a new item with the market Depot and no aisle chosen', async () => {
    await createButter('Depot');

    expect(toasts()).toEqual(success('Item Created!'));
    await expectStoredAndShown('created', 'm2', 'Depot');
  });

  it('for a new item with a market that has no aisles', async () => {
    await seed(MARKETS, [...markets, { id: 'm3', name: 'Kiosk', aisles: [] }]);

    await createButter('Kiosk');

    expect(toasts()).toEqual(success('Item Created!'));
    await expectStoredAndShown('created', 'm3', 'Kiosk');
  });

  it('for Milk, moved from Corner to Depot with no aisle chosen', async () => {
    await open('/pantry-items/i1');
    await screen.findByText('Dairy (Nº 7)');
    await press('Corner');
    await press('Depot');

    await press('Update Item');

    expect(toasts()).toEqual(success('Item Updated!'));
    await expectStoredAndShown('i1', 'm2', 'Depot');
    expect(screen.queryByText('Dairy (Nº 7)')).toBeNull();
  });

  it('and can be completed later', async () => {
    await seedMilk({ marketId: 'm2', aisleId: '' });
    await open('/pantry-items/i1');
    await screen.findByText('Depot');

    await press(NO_AISLE);
    await press('Frozen');
    await press('Update Item');

    expect(toasts()).toEqual(success('Item Updated!'));
    expect((await item('i1')).locations).toEqual([{ marketId: 'm2', aisleId: 'a2' }]);
  });
});

describe('edge: a location whose market or aisle was deleted elsewhere', () => {
  it.each([
    { how: 'with an aisle', location: { marketId: 'gone', aisleId: 'gone-too' } },
    { how: 'without an aisle', location: { marketId: 'gone', aisleId: '' } },
  ])('is kept by an edit of the item, $how', async ({ location }) => {
    await seedMilk(location);

    await updateMilk();

    expect(toasts()).toEqual(success('Item Updated!'));
    expect((await item('i1')).locations).toEqual([location]);
  });
});

describe('edge: the markets cannot be read', () => {
  it('saves a location with a market and no aisle as stored', async () => {
    await seedMilk({ marketId: 'm2', aisleId: '' });
    rejectReads(MARKETS);

    await updateMilk();

    expect(toasts()).toEqual(success('Item Updated!'));
    expect((await item('i1')).locations).toEqual([{ marketId: 'm2', aisleId: '' }]);
  });
});

describe('edge: an imported location with an aisle and no market', () => {
  it('is dropped with no error', async () => {
    await seedMilk({ marketId: '', aisleId: 'a1' });

    await updateMilk();

    expect(toasts()).toEqual(success('Item Updated!'));
    expect((await item('i1')).locations).toEqual([]);
  });
});

describe('edge: two locations in one market, neither with an aisle', () => {
  it('stores both', async () => {
    const bare = { marketId: 'm2', aisleId: '' };
    await seedMilk(bare, bare);

    await updateMilk();

    expect(toasts()).toEqual(success('Item Updated!'));
    expect((await item('i1')).locations).toEqual([bare, bare]);
  });
});
