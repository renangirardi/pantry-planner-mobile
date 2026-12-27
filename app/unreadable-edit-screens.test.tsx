import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditItem from 'app/pantry-items/[id]';
import EditShoppingList from 'app/shopping-list/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, stored, visit } from 'testing/app-router';
import { EDIT_SCREENS, expectNoForm, items, press, routeOf, seedAll } from 'testing/edit-screens';
import { raw, rejectReads, repairReads, toastTitles } from 'testing/unreadable';

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(repairReads);

describe.each(EDIT_SCREENS)('edit $screenName screen with a rejected read', (spec) => {
  const path = `/${spec.route}/${spec.record.id}`;

  const open = async () => {
    const app = await renderApp({ [routeOf(spec)]: spec.Screen });
    jest.mocked(Toast.show).mockClear();
    return app;
  };

  it('shows its error toast and goes back, not "not found"', async () => {
    const app = await open();
    rejectReads(spec.key);

    await visit(path);

    expect(jest.mocked(Toast.show).mock.calls).toEqual([
      [{ type: 'customError', text1: 'Error', text2: spec.loadError }],
    ]);
    expect(app.getPathname()).toBe('/');
    expectNoForm(spec);
  });

  const openThenBreak = async () => {
    const app = await open();
    await visit(path);
    await screen.findByDisplayValue(spec.earlier.values[0]);
    await fireEvent.changeText(screen.getByDisplayValue(spec.earlier.values[0]), 'Typed name');
    rejectReads(spec.key);
    jest.mocked(Toast.show).mockClear();
    return app;
  };

  const expectRefused = async (app: Awaited<ReturnType<typeof open>>, before: string | null) => {
    expect(toastTitles()).toHaveLength(1);
    expect(jest.mocked(Toast.show).mock.calls[0][0]).toMatchObject({ type: 'customError' });
    expect(app.getPathname()).toBe(path);
    expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
    expect(await raw(spec.key)).toBe(before);
  };

  it('refuses an update and keeps the form', async () => {
    const before = await raw(spec.key);
    const app = await openThenBreak();

    await press(spec.update);

    await expectRefused(app, before);
  });

  it('refuses a delete and keeps the form', async () => {
    const before = await raw(spec.key);
    const app = await openThenBreak();

    await press('Delete');
    const confirm = screen.getAllByText('Delete');
    await act(async () => fireEvent.press(confirm[confirm.length - 1]));

    await expectRefused(app, before);
  });
});

describe('saving an edit while a picker cannot be read', () => {
  it('keeps the category and locations of an item', async () => {
    rejectReads(STORAGE_KEYS.CATEGORIES);
    rejectReads(STORAGE_KEYS.MARKETS);
    await renderApp({ 'pantry-items/[id]/index': EditItem });
    await visit('/pantry-items/i1');
    await screen.findByDisplayValue('Milk');

    await press('Update Item');

    expect(
      (await stored(STORAGE_KEYS.ITEMS)).find((item: { id: string }) => item.id === 'i1')
    ).toMatchObject({ categoryId: items[0].categoryId, locations: items[0].locations });
  });

  it('keeps the market and items of a list', async () => {
    rejectReads(STORAGE_KEYS.MARKETS);
    await renderApp({ 'shopping-list/[id]/index': EditShoppingList });
    await visit('/shopping-list/l1');
    await screen.findByDisplayValue('Week');

    await press('Update List');

    expect((await stored(STORAGE_KEYS.SHOPPINGLISTS))[0]).toMatchObject({
      marketId: 'm1',
      itemsIds: ['i1'],
    });
  });
});
