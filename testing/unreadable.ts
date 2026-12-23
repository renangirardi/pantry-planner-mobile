/* global jest */
// The ways a collection can be unreadable, as the brief of fix-storage-read-failure defines them.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

const getItem = jest.mocked(AsyncStorage.getItem);
const setItem = jest.mocked(AsyncStorage.setItem);
const realGet = getItem.getMockImplementation()!;
const realSet = setItem.getMockImplementation()!;

/** Rejects every read of `key` until the returned function is called. */
export function rejectReads(key: string) {
  getItem.mockImplementation((readKey, callback) =>
    readKey === key ? Promise.reject(new Error('read failed')) : realGet(readKey, callback)
  );
  return () => void getItem.mockImplementation(realGet);
}

/** Reads of `key` work until the next write to it, and are rejected afterwards. */
export function rejectReadsAfterWrite(key: string) {
  setItem.mockImplementation(async (writtenKey, value, callback) => {
    await realSet(writtenKey, value, callback);
    if (writtenKey === key) rejectReads(key);
  });
}

/** The stored text, read even while reads are being rejected. */
export const raw = (key: string) => realGet(key);

async function storeText(key: string, text: string) {
  const before = await realGet(key);
  await realSet(key, text);
  return () => (before === null ? AsyncStorage.removeItem(key) : realSet(key, before));
}

/** Each makes `key` unreadable and resolves to the function that repairs it. */
export const UNREADABLE = [
  { how: 'a rejected read', damage: async (key: string) => rejectReads(key) },
  { how: 'text that is not JSON', damage: (key: string) => storeText(key, '[{"id":') },
  { how: 'text that is not an array', damage: (key: string) => storeText(key, '{}') },
];

/** Restores the storage mock; for `afterEach`, whatever a test left broken. */
export function repairReads() {
  getItem.mockImplementation(realGet);
  setItem.mockImplementation(realSet);
}

/** Every toast shown since the spy was last cleared. */
export const toastTitles = () =>
  jest.mocked(Toast.show).mock.calls.map(([options]) => options?.text1);
