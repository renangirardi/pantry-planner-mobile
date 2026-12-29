import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  MARKETS: '@app_markets',
  ITEMS: '@app_items',
  SHOPPINGLISTS: '@app_lists',
  CATEGORIES: '@app_categories',
};

/** An update of a record that is not stored, as opposed to a failed write or read. */
export class MissingRecordError extends Error {
  constructor() {
    super('The record to update is not stored.');
  }
}

export async function getStorageData<T>(key: string): Promise<T[]> {
  return (await readStorageData<T>(key)) ?? [];
}

// `null` means the key was never written. A rejected read, or text that is not a JSON array, is
// an error, so that no caller writes over data it could not read.
export async function readStorageData<T>(key: string): Promise<T[] | null> {
  try {
    const jsonValue = await AsyncStorage.getItem(key);

    return jsonValue != null ? parseList<T>(jsonValue) : null;
  } catch (error) {
    console.error(`Error when reading data from key ${key}:`, error);
    throw error;
  }
}

// The parser's message quotes the stored text, which is user data and must not reach the log.
function parseList<T>(jsonValue: string): T[] {
  let value: unknown;
  try {
    value = JSON.parse(jsonValue);
  } catch {
    value = undefined;
  }

  if (!Array.isArray(value)) throw new Error('Stored data is not a JSON array');
  return value as T[];
}

export async function setStorageData<T>(key: string, value: T[]): Promise<void> {
  try {
    const jsonValue = JSON.stringify(value);
    await AsyncStorage.setItem(key, jsonValue);
  } catch (error) {
    console.error(`Error when saving data to key ${key}:`, error);
    throw new Error('Error saving data to device storage.');
  }
}
