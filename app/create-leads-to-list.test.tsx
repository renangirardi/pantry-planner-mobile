// Brief fix-late-save-navigation, characterization: a create that ends while the user is still on
// the form. Written before the fix, against what the code already did.
import { act, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import { renderApp, visit } from 'testing/app-router';
import { CREATE_FORMS } from 'testing/create-forms';
import { press, pressHeld, seedAll } from 'testing/edit-screens';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { storedRecords } from 'testing/record-collections';
import { newNameIn } from 'testing/shortcut-windows';
import { success, toasts } from 'testing/toasts';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'created' }));

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

describe.each(CREATE_FORMS)('create-new form of $route, with the user staying on it', (form) => {
  const path = `/${form.route}/create-new`;

  /** Fills the form and presses its button, with the write held. */
  async function createHeld() {
    const app = await renderApp({ [`${form.route}/create-new/index`]: form.CreateScreen });
    jest.mocked(Toast.show).mockClear();
    await visit(path);
    await newNameIn(form.placeholder, 'Fresh');
    // Only the item form requires a second field.
    if (form.route === 'pantry-items') {
      await press('Select a category...');
      await press('Fridge');
    }
    const write = holdWrite(form.key);
    await pressHeld(screen.getByText(form.button));
    await write.reached;
    return { app, write };
  }

  it('goes to its list screen, with the usual toast, when the write ends', async () => {
    const { app, write } = await createHeld();
    expect(app.getPathname()).toBe(path);
    expect(toasts()).toEqual([]);

    await act(async () => write.finish());

    expect(app.getPathname()).toBe(`/${form.route}`);
    expect(toasts()).toEqual(success(form.created));
    expect(await storedRecords(form.key)).toContainEqual(
      expect.objectContaining({ name: 'Fresh' })
    );
  });

  it('stays on the form with what was typed, when the write fails', async () => {
    const { app, write } = await createHeld();

    await act(async () => write.fail());

    expect(app.getPathname()).toBe(path);
    expect(screen.getByDisplayValue('Fresh')).toBeTruthy();
    expect(toasts()).toEqual([
      { type: 'customError', text1: form.failed, text2: 'Something went wrong.' },
    ]);
  });
});
