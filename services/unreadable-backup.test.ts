import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Directory } from 'expo-file-system';
import { Platform } from 'react-native';

import { exportDataToDevice, exportDataToShare, importDataFromFile } from 'services/backup-service';
import { STORAGE_KEYS } from 'services/storage';
import { files, pickedFolder } from 'testing/file-system';
import { UNREADABLE, raw, repairReads } from 'testing/unreadable';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const backup = {
  markets: [{ id: 'm1', name: 'Corner', aisles: [] }],
  items: [{ id: 'i1', name: 'Milk', categoryId: 'c1' }],
  shoppingLists: [{ id: 'l1', name: 'Week', itemsIds: ['i1'], createdAt: '2026-01-02' }],
};

const COLLECTIONS = [
  { kind: 'markets', key: STORAGE_KEYS.MARKETS, value: backup.markets },
  { kind: 'items', key: STORAGE_KEYS.ITEMS, value: backup.items },
  { kind: 'lists', key: STORAGE_KEYS.SHOPPINGLISTS, value: backup.shoppingLists },
];

const EXPORTS = [
  { name: 'share', platform: 'ios', run: exportDataToShare },
  { name: 'save to an Android folder', platform: 'android', run: exportDataToDevice },
  { name: 'save on iOS', platform: 'ios', run: exportDataToDevice },
] as const;

beforeEach(() => {
  files.clear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  jest.mocked(Sharing.shareAsync).mockClear();
  jest.mocked(Directory.pickDirectoryAsync).mockResolvedValue(pickedFolder as never);
});

afterEach(repairReads);

describe.each(COLLECTIONS)('with unreadable $kind', ({ key }) => {
  describe.each(UNREADABLE)('after $how', ({ damage }) => {
    it.each(EXPORTS)('export by $name rejects and creates no file', async ({ platform, run }) => {
      jest.replaceProperty(Platform, 'OS', platform);
      for (const collection of COLLECTIONS) {
        await AsyncStorage.setItem(collection.key, JSON.stringify(collection.value));
      }
      await damage(key);

      await expect(run()).rejects.toThrow();

      expect(files.size).toBe(0);
      expect(Sharing.shareAsync).not.toHaveBeenCalled();
    });
  });
});

describe.each(['{}', '[{"id":'])('import over three collections stored as %j', (damaged) => {
  it('stores the three collections of the backup', async () => {
    for (const { key } of COLLECTIONS) await AsyncStorage.setItem(key, damaged);
    files.set('picked.json', JSON.stringify(backup));
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'picked.json' }],
    } as DocumentPicker.DocumentPickerResult);

    await expect(importDataFromFile()).resolves.toBe(true);

    for (const { key, value } of COLLECTIONS) {
      expect(JSON.parse((await raw(key))!)).toEqual(value);
    }
  });
});
