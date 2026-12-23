import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';
import { Directory } from 'expo-file-system';
import { Platform } from 'react-native';

import { exportDataToDevice, exportDataToShare } from 'services/backup-service';
import { STORAGE_KEYS } from 'services/storage';
import { files, pickedFolder } from 'testing/file-system';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

// Neither sorted nor complete, so the file must copy what is stored.
const collections = {
  markets: [
    { id: 'm2', name: 'Depot', aisles: [] },
    { id: 'm1', name: 'Corner', aisles: [{ id: 'a1', name: 'Dairy', number: '7' }] },
  ],
  items: [{ id: 'i1', name: 'Milk', categoryId: 'c1' }],
  shoppingLists: [{ id: 'l1', name: 'Week', checkedItemsIds: ['i1'] }],
  categories: [{ id: 'c1', name: 'Pet food' }],
};

const EXPORTS = [
  { name: 'share', platform: 'ios', run: exportDataToShare },
  { name: 'save to an Android folder', platform: 'android', run: exportDataToDevice },
  { name: 'save on iOS', platform: 'ios', run: exportDataToDevice },
] as const;

beforeEach(async () => {
  files.clear();
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Directory.pickDirectoryAsync).mockResolvedValue(pickedFolder as never);
  await AsyncStorage.setItem(STORAGE_KEYS.MARKETS, JSON.stringify(collections.markets));
  await AsyncStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(collections.items));
  await AsyncStorage.setItem(STORAGE_KEYS.SHOPPINGLISTS, JSON.stringify(collections.shoppingLists));
  await AsyncStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(collections.categories));
});

describe.each(EXPORTS)('export by $name', ({ platform, run }) => {
  it('writes the four collections as stored', async () => {
    jest.replaceProperty(Platform, 'OS', platform);

    await expect(run()).resolves.toBe(true);

    const [content] = [...files.values()];
    expect(files.size).toBe(1);
    expect(JSON.parse(content)).toEqual({
      schemaVersion: 1,
      ...collections,
      exportDate: expect.any(String),
    });
  });
});

describe('export with nowhere to go', () => {
  it('returns false and writes no file when no folder is chosen', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.mocked(Directory.pickDirectoryAsync).mockResolvedValue(null as never);

    await expect(exportDataToDevice()).resolves.toBe(false);
    expect(files.size).toBe(0);
  });

  it('returns false when sharing is not available', async () => {
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(false);

    await expect(exportDataToShare()).resolves.toBe(false);
  });
});
