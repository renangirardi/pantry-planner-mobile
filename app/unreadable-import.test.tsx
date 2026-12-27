import { screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';

import ShoppingLists from 'app/shopping-list';
import Markets from 'app/markets';
import PantryItems from 'app/pantry-items';
import { importDataFromFile } from 'services/backup-service';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, visit } from 'testing/app-router';
import { files } from 'testing/file-system';

jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const backup = {
  markets: [{ id: 'm1', name: 'Restored market', aisles: [] }],
  items: [{ id: 'i1', name: 'Restored item', categoryId: 'c1' }],
  shoppingLists: [{ id: 'l1', name: 'Restored list', itemsIds: [], createdAt: '2026-01-02' }],
};

describe.each(['{}', '[{"id":'])('after importing over data stored as %j', (damaged) => {
  it('shows the restored records on the list screens', async () => {
    for (const key of [STORAGE_KEYS.MARKETS, STORAGE_KEYS.ITEMS, STORAGE_KEYS.SHOPPINGLISTS]) {
      await AsyncStorage.setItem(key, damaged);
    }
    files.set('picked.json', JSON.stringify(backup));
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'picked.json' }],
    } as DocumentPicker.DocumentPickerResult);

    await expect(importDataFromFile()).resolves.toBe(true);
    await renderApp({
      'shopping-list/index': ShoppingLists,
      'markets/index': Markets,
      'pantry-items/index': PantryItems,
    });

    for (const [route, name] of [
      ['/shopping-list', 'Restored list'],
      ['/markets', 'Restored market'],
      ['/pantry-items', 'Restored item'],
    ]) {
      await visit(route);
      expect(await screen.findByText(name)).toBeTruthy();
    }
  });
});
