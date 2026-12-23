import AsyncStorage from '@react-native-async-storage/async-storage';

import { createCategory } from 'services/category-service';
import { STORAGE_KEYS, setStorageData } from 'services/storage';

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

describe('a rejected setItem', () => {
  it('is reported as an error', async () => {
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk full'));

    await expect(setStorageData(STORAGE_KEYS.ITEMS, [])).rejects.toThrow(
      'Error saving data to device storage.'
    );
  });

  it('reaches the caller of a create, which leaves the stored records', async () => {
    await createCategory({ id: 'c1', name: 'Fridge' });
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk full'));

    await expect(createCategory({ id: 'c2', name: 'Shelf' })).rejects.toThrow();
    expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.CATEGORIES)) ?? '[]')).toEqual([
      { id: 'c1', name: 'Fridge' },
    ]);
  });
});
