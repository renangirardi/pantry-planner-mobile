import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { exportDataToShare, importDataFromFile } from 'services/backup-service';
import { STORAGE_KEYS } from 'services/storage';

const mockFiles = new Map<string, string>();

jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  Directory: {},
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    write(content: string) {
      mockFiles.set(this.uri, content);
    }
    async text() {
      return mockFiles.get(this.uri);
    }
  },
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const market = { id: 'm1', name: 'Market', aisles: [{ id: 'a1', name: 'Dairy', number: '1' }] };
const item = {
  id: 'i1',
  name: 'Milk',
  brand: 'Farm',
  categoryId: 'c1',
  locations: [{ marketId: 'm1', aisleId: 'a1' }],
};
const list = {
  id: 'l1',
  name: 'Week',
  marketId: 'm1',
  itemsIds: ['i1'],
  checkedItemsIds: [],
  itemQuantities: { i1: '2' },
  createdAt: '2026-01-01T00:00:00.000Z',
};
const valid = { markets: [market], items: [item], shoppingLists: [list] };
const RECORD_KEYS = [STORAGE_KEYS.MARKETS, STORAGE_KEYS.ITEMS, STORAGE_KEYS.SHOPPINGLISTS];

function pickFile(content: string) {
  mockFiles.set('picked.json', content);
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'picked.json' }],
  } as DocumentPicker.DocumentPickerResult);
}

async function seed(data: typeof valid) {
  await AsyncStorage.setItem(STORAGE_KEYS.MARKETS, JSON.stringify(data.markets));
  await AsyncStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(data.items));
  await AsyncStorage.setItem(STORAGE_KEYS.SHOPPINGLISTS, JSON.stringify(data.shoppingLists));
}

async function stored() {
  const values = await Promise.all(RECORD_KEYS.map((key) => AsyncStorage.getItem(key)));
  return values.map((value) => JSON.parse(value ?? 'null'));
}

beforeEach(() => {
  mockFiles.clear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

describe('importDataFromFile with a good file', () => {
  it('restores a backup made by the current export', async () => {
    await seed(valid);
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    await exportDataToShare();
    const [exported] = [...mockFiles.values()];
    await AsyncStorage.clear();
    pickFile(exported);

    await expect(importDataFromFile()).resolves.toBe(true);
    expect(await stored()).toEqual([[market], [item], [list]]);
  });

  it('accepts empty collections', async () => {
    pickFile(JSON.stringify({ markets: [], items: [], shoppingLists: [] }));

    await expect(importDataFromFile()).resolves.toBe(true);
  });

  it('accepts records without their optional fields', async () => {
    const bare = {
      markets: [{ id: 'm', name: '', aisles: [{ id: 'a', name: 'No number' }] }],
      items: [{ id: 'i', name: 'Bread' }],
      shoppingLists: [{ id: 'l', name: 'Old list' }],
    };
    pickFile(JSON.stringify(bare));

    await expect(importDataFromFile()).resolves.toBe(true);
    expect(await stored()).toEqual([bare.markets, bare.items, bare.shoppingLists]);
  });

  it('accepts numbers where text is expected, nulls and unknown fields', async () => {
    const loose = {
      markets: [{ ...market, aisles: [{ id: 'a1', name: 'Dairy', number: 3 }], color: 'red' }],
      items: [{ ...item, brand: null, locations: null }],
      shoppingLists: [{ ...list, itemQuantities: { i1: 2 }, itemsIds: null }],
    };
    pickFile(JSON.stringify(loose));

    await expect(importDataFromFile()).resolves.toBe(true);
    expect(await stored()).toEqual([loose.markets, loose.items, loose.shoppingLists]);
  });

  it('returns false and changes nothing when the picker is cancelled', async () => {
    await seed(valid);
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: true,
      assets: null,
    });

    await expect(importDataFromFile()).resolves.toBe(false);
    expect(await stored()).toEqual([[market], [item], [list]]);
  });
});

const withMarket = (patch: object) => ({ ...valid, markets: [{ ...market, ...patch }] });
const withAisle = (patch: object) => withMarket({ aisles: [{ ...market.aisles[0], ...patch }] });
const withItem = (patch: object) => ({ ...valid, items: [{ ...item, ...patch }] });
const withList = (patch: object) => ({ ...valid, shoppingLists: [{ ...list, ...patch }] });

const BAD_FILES: [string, unknown][] = [
  ['text that is not JSON', '{ markets'],
  ['null', null],
  ['an array', [valid]],
  ['a missing collection', { markets: [], items: [] }],
  ['a collection that is text', { ...valid, items: 'abc' }],
  ['a collection that is an object', { ...valid, markets: {} }],
  ['a record that is null', { ...valid, items: [null] }],
  ['a record that is text', { ...valid, shoppingLists: ['l1'] }],
  ['an item without id', withItem({ id: undefined })],
  ['an item with a numeric id', withItem({ id: 7 })],
  ['an item without name', withItem({ name: undefined })],
  ['a list without name', withList({ name: null })],
  ['a market without aisles', withMarket({ aisles: undefined })],
  ['aisles that are not an array', withMarket({ aisles: 'a1' })],
  ['an aisle that is null', withMarket({ aisles: [null] })],
  ['an aisle without name', withAisle({ name: undefined })],
  ['an aisle number that is an object', withAisle({ number: {} })],
  ['an aisle number that is zero, not text', withAisle({ number: 0 })],
  ['a brand that is a number', withItem({ brand: 5 })],
  ['locations that are not an array', withItem({ locations: {} })],
  ['a location that is null', withItem({ locations: [null] })],
  ['itemsIds that is text', withList({ itemsIds: 'i1' })],
  ['an item id in a list that is an object', withList({ itemsIds: [{}] })],
  ['checkedItemsIds that is not an array', withList({ checkedItemsIds: {} })],
  ['itemQuantities that is an array', withList({ itemQuantities: ['2'] })],
  ['a quantity that is an object', withList({ itemQuantities: { i1: { n: 2 } } })],
];

describe('importDataFromFile with a bad file', () => {
  it.each(BAD_FILES)('rejects %s and keeps the stored data', async (_name, content) => {
    await seed(valid);
    pickFile(typeof content === 'string' ? content : JSON.stringify(content));

    await expect(importDataFromFile()).rejects.toThrow();
    expect(await stored()).toEqual([[market], [item], [list]]);
  });
});
