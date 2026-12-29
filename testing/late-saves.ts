/* global jest */
// The four forms and their actions with the write held, for the tests of fix-late-save-navigation.
// A test file that creates declares its own `expo-crypto` mock.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import CreateNewShoppingList from 'app/shopping-list/create-new';
import CreateNewMarket from 'app/markets/create-new';
import CreateNewItem from 'app/pantry-items/create-new';
import CreateNewCategory from 'app/categories/create-new';
import { renderApp, visit } from 'testing/app-router';
import { EDIT_SCREENS, press, pressHeld, routeOf, type EditScreen } from 'testing/edit-screens';
import { holdWrite } from 'testing/held-storage';
import { newNameIn } from 'testing/shortcut-windows';

const failure = (text1: string, text2 = 'Something went wrong.') => ({
  type: 'customError',
  text1,
  text2,
});

// In the order of `EDIT_SCREENS`.
const FORMS = [
  {
    CreateScreen: CreateNewShoppingList,
    placeholder: 'Ex: Sunday BBQ (Optional)',
    button: 'Save List',
    created: 'List Created!',
    updated: 'List Updated!',
    deleted: 'List Deleted!',
    saveFailed: failure('Error saving list'),
    deleteFailed: failure('Deletion failed', 'Could not delete the shopping list.'),
  },
  {
    CreateScreen: CreateNewMarket,
    placeholder: 'Ex: Supermarket Zaffari',
    button: 'Create Market',
    created: 'Market Created!',
    updated: 'Market Updated!',
    deleted: 'Market Deleted',
    saveFailed: failure('Error saving market'),
    deleteFailed: failure('Deletion failed', 'Could not delete.'),
  },
  {
    CreateScreen: CreateNewItem,
    placeholder: 'Ex: Tomato Sauce',
    button: 'Create Item',
    created: 'Item Created!',
    updated: 'Item Updated!',
    deleted: 'Item Deleted!',
    saveFailed: failure('Error saving item'),
    deleteFailed: failure('Deletion failed', 'Could not delete.'),
  },
  {
    CreateScreen: CreateNewCategory,
    placeholder: 'Ex: Dairy & Eggs',
    button: 'Create Category',
    created: 'Category Created!',
    updated: 'Category Updated!',
    deleted: 'Category Deleted',
    saveFailed: failure('Error'),
    deleteFailed: failure('Error', 'Could not delete.'),
  },
];

export const AREAS = EDIT_SCREENS.map((edit, index) => ({ ...edit, ...FORMS[index] }));
export type Area = (typeof AREAS)[number];

export const createPath = ({ route }: Area) => `/${route}/create-new`;
export const editPath = ({ route, record }: Area) => `/${route}/${record.id}`;

/** The area's create and edit screens; `others` adds or replaces routes. */
export async function openForms(area: Area, others: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({
    [`${area.route}/create-new/index`]: area.CreateScreen,
    [routeOf(area as EditScreen)]: area.Screen,
    ...others,
  });
  jest.mocked(Toast.show).mockClear();
  return app;
}

/** Fills what the create form requires, with `name`. */
export async function fillNew(area: Area, name: string) {
  await newNameIn(area.placeholder, name);
  // Only the item form requires a second field.
  if (area.screenName === 'item') {
    await press('Select a category...');
    await press('Fridge');
  }
}

/** Presses the confirmation button of the delete dialog, opening it first. */
export async function confirmDelete() {
  await press('Delete');
  await pressHeld(screen.getAllByText('Delete').at(-1)!);
}

export const rename = (area: Area, name = 'Renamed') =>
  fireEvent.changeText(screen.getByDisplayValue(area.earlier.values[0]), name);

async function held(area: Area, start: () => Promise<unknown>) {
  const write = holdWrite(area.key);
  await start();
  await act(async () => write.reached);
  return write;
}

/** Each opens the form on its screen, presses its button and holds the write. */
export const ACTIONS = [
  {
    action: 'create',
    path: createPath,
    start: async (area: Area) => {
      await fillNew(area, 'Fresh');
      return held(area, () => pressHeld(screen.getByText(area.button)));
    },
    toast: (area: Area) => area.created,
    failed: (area: Area) => area.saveFailed,
  },
  {
    action: 'update',
    path: editPath,
    start: async (area: Area) => {
      await screen.findByDisplayValue(area.earlier.values[0]);
      await rename(area);
      return held(area, () => pressHeld(screen.getByText(area.update)));
    },
    toast: (area: Area) => area.updated,
    failed: (area: Area) => area.saveFailed,
  },
  {
    action: 'delete',
    path: editPath,
    start: async (area: Area) => {
      await screen.findByDisplayValue(area.earlier.values[0]);
      return held(area, confirmDelete);
    },
    toast: (area: Area) => area.deleted,
    failed: (area: Area) => area.deleteFailed,
  },
];

/** Renders, visits the action's screen and leaves its write held. */
export async function startHeld(
  area: Area,
  spec: (typeof ACTIONS)[number],
  others: Parameters<typeof renderApp>[0] = {}
) {
  const app = await openForms(area, others);
  await visit(spec.path(area));
  const write = await spec.start(area);
  return { app, write };
}
