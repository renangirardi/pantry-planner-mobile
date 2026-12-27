/* global jest */
// The create-new item and list forms, their pickers, and what they save. A test that compares
// stored ids declares its own counting `expo-crypto` mock.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { Feather } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';

import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, visit } from 'testing/app-router';
import { holdReads, list as seeded, press } from 'testing/edit-screens';
import { storedRecords } from 'testing/record-collections';
import { newNameIn, openShortcut } from 'testing/shortcut-windows';

export const FAILED = 'Could not load some options.';
export const MARKET_SELECT = 'Select a market (or leave blank)';
export const FORMS = {
  list: { route: 'shopping-list', Screen: CreateNewShoppingList },
  item: { route: 'pantry-items', Screen: CreateNewItem },
};

export async function open({ route, Screen }: (typeof FORMS)['list']) {
  renderApp({ [`${route}/create-new/index`]: Screen });
  jest.mocked(Toast.show).mockClear();
  await visit(`/${route}/create-new`);
}

/** Opens the form's market picker; the item form gets its first location for it. */
export async function openMarketPicker(form: (typeof FORMS)['list']) {
  if (form === FORMS.list) return press(MARKET_SELECT);
  await press('Add location');
  await press('Select a market...');
}

export async function idOf(key: string, name: string) {
  const records: { id: string; name: string }[] = await storedRecords(key);
  const found = records.find((record) => record.name === name);
  expect(found?.id).toBeTruthy();
  return found!.id;
}

/** The list the form saved, next to the seeded one. */
export async function savedList() {
  await press('Save List');
  const lists: { id: string }[] = await storedRecords(STORAGE_KEYS.SHOPPINGLISTS);
  expect(lists).toHaveLength(2);
  return lists.find(({ id }) => id !== seeded.id) as typeof seeded;
}

export async function savedItem(name: string) {
  await newNameIn('Ex: Tomato Sauce', name);
  await press('Create Item');
  const records: { name: string }[] = await storedRecords(STORAGE_KEYS.ITEMS);
  return records.find((record) => record.name === name);
}

/** In a shortcut window of the list form; the item is Newitem, of the category Fridge. */
export async function createItemFromList() {
  await press('Add Items');
  await openShortcut('Register New Item');
  await newNameIn('Ex: Tomato Sauce', 'Newitem');
  await press('Select a category...');
  await press('Fridge');
  await press('Create Item');
}

/** Presses the "x" next to the title of a shortcut window. */
export function closeWindow(title: string) {
  let header = screen.getByText(title).parent!;
  while (header.findAllByType(Feather).length === 0) header = header.parent!;
  fireEvent.press(header.findByType(Feather));
}

/**
 * Creates a market from the open market picker while every read of the markets is held. Ends the
 * read the create makes, so the next held read is that of the load it starts.
 */
export async function createHeldMarket(reads: ReturnType<typeof holdReads>, name = 'Newmart') {
  await openShortcut('Register New Market');
  await newNameIn('Ex: Supermarket Zaffari', name);
  // Not `press`: it would wait for the handler, which waits for the held read.
  await act(async () => {
    fireEvent.press(screen.getByText('Create Market'));
  });
  await reads.held[reads.held.length - 1].finish();
}
