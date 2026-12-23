import AsyncStorage from '@react-native-async-storage/async-storage';

import starterData from 'data/default-data.json';
import { populateDatabaseWhenEmpty } from 'services/seed';
import { STORAGE_KEYS } from 'services/storage';
import { UNREADABLE, raw, repairReads } from 'testing/unreadable';

const { ITEMS, CATEGORIES } = STORAGE_KEYS;
const own = JSON.stringify([{ id: 'own', name: 'My own record' }]);

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(repairReads);

async function launch() {
  jest.mocked(AsyncStorage.setItem).mockClear();
  await expect(populateDatabaseWhenEmpty()).resolves.toBeUndefined();
}

describe.each(UNREADABLE)('a launch after $how', ({ damage }) => {
  it('writes nothing when the items are unreadable', async () => {
    await AsyncStorage.setItem(ITEMS, own);
    await AsyncStorage.setItem(CATEGORIES, own);
    await damage(ITEMS);
    const before = await raw(ITEMS);

    await launch();

    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(await raw(ITEMS)).toBe(before);
    expect(await raw(CATEGORIES)).toBe(own);
  });

  it('writes nothing when no item is stored and the categories are unreadable', async () => {
    await AsyncStorage.setItem(CATEGORIES, own);
    await damage(CATEGORIES);
    const before = await raw(CATEGORIES);

    await launch();

    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(await raw(CATEGORIES)).toBe(before);
    expect(await raw(ITEMS)).toBeNull();
  });
});

describe('a launch that can read', () => {
  it('writes the starter data when neither key is stored', async () => {
    await launch();

    expect(JSON.parse((await raw(ITEMS))!)).toEqual(starterData.items);
    expect(JSON.parse((await raw(CATEGORIES))!)).toEqual(starterData.categories);
  });

  it('writes the starter data on the launch after a first one that could not read', async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('once'));
    await launch();
    expect(await raw(ITEMS)).toBeNull();

    await launch();

    expect(JSON.parse((await raw(ITEMS))!)).toEqual(starterData.items);
  });
});
