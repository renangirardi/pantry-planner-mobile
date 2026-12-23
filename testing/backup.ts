/* global jest */
// A backup with all four collections, and the file picker that hands it to the import.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';

import { STORAGE_KEYS } from 'services/storage';
import { files } from 'testing/file-system';

const { MARKETS, ITEMS, SHOPPINGLISTS, CATEGORIES } = STORAGE_KEYS;
export const BACKUP_KEYS = [MARKETS, ITEMS, SHOPPINGLISTS, CATEGORIES];

export const collections = {
  markets: [{ id: 'm1', name: 'Restored market', aisles: [], floor: 2 }],
  items: [{ id: 'i1', name: 'Restored item', categoryId: 'c1', note: 'dry' }],
  shoppingLists: [{ id: 'l1', name: 'Restored list', itemsIds: ['i1'], shared: false }],
  categories: [{ id: 'c1', name: 'Pet food', number: '7', color: 'red' }],
};
export const currentBackup = { schemaVersion: 1, ...collections };

/** The next import reads `content`; the test must mock `expo-document-picker`. */
export function pickFile(content: string) {
  files.set('picked.json', content);
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'picked.json' }],
  } as DocumentPicker.DocumentPickerResult);
}

/** Stores other records in all four, spaced by hand so that saving them again shows. */
export async function storeOtherData() {
  for (const key of BACKUP_KEYS) {
    await AsyncStorage.setItem(key, '[ {"id": "old", "name": "Old", "aisles": []} ]');
  }
}

export const storedTexts = () => Promise.all(BACKUP_KEYS.map((key) => AsyncStorage.getItem(key)));

const multiSet = jest.mocked(AsyncStorage.multiSet);
const realMultiSet = multiSet.getMockImplementation()!;

/** Rejects the nth storage write from now on; the fake `setItem` writes through `multiSet` too. */
export function failWrite(nth: number) {
  let writes = 0;
  multiSet.mockImplementation((pairs, callback) =>
    ++writes === nth ? Promise.reject(new Error('disk full')) : realMultiSet(pairs, callback)
  );
}

export const repairWrites = () => void multiSet.mockImplementation(realMultiSet);
