import AsyncStorage from '@react-native-async-storage/async-storage';

import starterData from 'data/default-data.json';
import { populateDatabaseWhenEmpty } from 'services/seed';
import { STORAGE_KEYS } from 'services/storage';

const stored = async (key: string) => JSON.parse((await AsyncStorage.getItem(key)) ?? 'null');

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

describe('the launch seed', () => {
  it('writes the starter categories and items when nothing is stored', async () => {
    await populateDatabaseWhenEmpty();

    expect(await stored(STORAGE_KEYS.CATEGORIES)).toEqual(starterData.categories);
    expect(await stored(STORAGE_KEYS.ITEMS)).toEqual(starterData.items);
  });

  it('writes nothing when there are items', async () => {
    const items = JSON.stringify([{ id: 'i1', name: 'Milk', categoryId: 'c1' }]);
    await AsyncStorage.setItem(STORAGE_KEYS.ITEMS, items);

    await populateDatabaseWhenEmpty();

    expect(await AsyncStorage.getItem(STORAGE_KEYS.ITEMS)).toBe(items);
    expect(await AsyncStorage.getAllKeys()).toEqual([STORAGE_KEYS.ITEMS]);
  });
});
