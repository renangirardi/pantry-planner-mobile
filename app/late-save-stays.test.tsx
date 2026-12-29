// Brief fix-late-save-navigation, criterion 6, what the characterization tests leave out: an update
// and a delete of each form, held and ended while the user stays.
import { act } from 'expo-router/testing-library';

import { visit } from 'testing/app-router';
import { seedAll } from 'testing/edit-screens';
import { releaseStorage } from 'testing/held-storage';
import { ACTIONS, AREAS, startHeld } from 'testing/late-saves';
import { success, toasts } from 'testing/toasts';

beforeEach(async () => {
  await seedAll();
});

afterEach(() => {
  releaseStorage();
  jest.restoreAllMocks();
});

const [, update, remove] = ACTIONS;

describe.each(AREAS)('the edit form of $route, with the user staying on it', (area) => {
  it('goes to its list screen with "updated" when a held update ends', async () => {
    const { app, write } = await startHeld(area, update);
    expect(app.getPathname()).toBe(update.path(area));

    await act(async () => write.finish());

    expect(app.getPathnameWithParams()).toBe(`/${area.route}?status=updated`);
    expect(toasts()).toEqual(success(area.updated));
  });

  it('leads where it does today when a held delete ends, with the dialog open', async () => {
    const { app, write } = await startHeld(area, {
      ...remove,
      // Through the list screen, which the category form goes back to.
      start: async (spec) => {
        await visit(`/${spec.route}`);
        await visit(remove.path(spec));
        return remove.start(spec);
      },
    });

    await act(async () => write.finish());

    // Categories call router.back(), which returns home; the others go to their list.
    expect(app.getPathnameWithParams()).toBe(
      area.route === 'categories' ? '/' : `/${area.route}?status=deleted`
    );
    expect(toasts()).toEqual(success(area.deleted));
  });
});
