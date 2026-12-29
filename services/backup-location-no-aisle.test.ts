// Brief fix-dropped-rows, edge case: export and import keep a location without an aisle.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';

import { exportDataToShare, importDataFromFile } from 'services/backup-service';
import { STORAGE_KEYS } from 'services/storage';
import { pickFile } from 'testing/backup';
import { files } from 'testing/file-system';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const items = [
  { id: 'i1', name: 'Milk', categoryId: 'c1', locations: [{ marketId: 'm1', aisleId: '' }] },
];

it('edge: export and import keep a location with an empty aisle id', async () => {
  jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
  await AsyncStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(items));
  await exportDataToShare();
  const [exported] = [...files.values()];
  await AsyncStorage.clear();
  pickFile(exported);

  await expect(importDataFromFile()).resolves.toBe(true);

  expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.ITEMS))!)).toEqual(items);
});
