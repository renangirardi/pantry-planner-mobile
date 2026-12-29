// Brief fix-late-save-navigation, characterization: a create held in a shortcut window that stays
// open. Written before the fix, against what the code already did.
import { act, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import { pressHeld, seedAll } from 'testing/edit-screens';
import { open } from 'testing/form-pickers';
import { holdWrite, releaseStorage } from 'testing/held-storage';
import { WINDOWS } from 'testing/shortcut-window-specs';
import { openShortcut } from 'testing/shortcut-windows';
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

describe.each(WINDOWS)('$title window of the $where form, left open', (spec) => {
  /** Fills the window and presses its button, with the write held. */
  async function createHeld() {
    await open(spec.form);
    await spec.openPicker();
    await openShortcut(spec.register);
    await spec.fill();
    const write = holdWrite(spec.key);
    await pressHeld(screen.getByText(spec.button));
    await write.reached;
    return write;
  }

  it('closes when the held create ends, and the picker offers the record', async () => {
    const write = await createHeld();
    expect(screen.getByText(spec.title)).toBeTruthy();
    expect(toasts()).toEqual([]);

    await act(async () => write.finish());

    expect(screen.queryByText(spec.title)).toBeNull();
    expect(toasts()).toEqual(success(spec.created));

    await spec.reopenPicker();
    expect(await screen.findByText(/Newrecord/)).toBeTruthy();
  });

  it('stays open with what was typed, when the held create fails', async () => {
    const write = await createHeld();
    jest.mocked(Toast.show).mockClear();

    await act(async () => write.fail());

    expect(screen.getByText(spec.title)).toBeTruthy();
    expect(screen.getByDisplayValue('Newrecord')).toBeTruthy();
    expect(toasts()).toEqual([
      { type: 'customError', text1: spec.failed, text2: 'Something went wrong.' },
    ]);
  });
});
