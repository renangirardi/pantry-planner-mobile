// The edge cases of fix-overlapping-list-loads, on the four list screens.
import { ActivityIndicator } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';

import { visit } from 'testing/app-router';
import { everywhere, press } from 'testing/edit-screens';
import { SCREENS, holdLoads, openApp, typeSearch, type Spec } from 'testing/list-screens';

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

const indicator = () => screen.UNSAFE_queryByType(ActivityIndicator);
const shown = (name: string) => Boolean(screen.queryByText(name, everywhere));

async function loaded(spec: Spec) {
  await openApp(spec);
  await visit(`/${spec.route}`);
  await screen.findByText('Alpha');
}

/** An earlier load still running behind a latest one that showed its records. */
async function earlierStillRunning(spec: Spec) {
  await openApp(spec);
  const open = () => visit(`/${spec.route}`);
  const [earlier, latest] = await holdLoads(spec.key, open, async () => {
    await visit('/');
    await open();
  });
  await latest.finish();
  return earlier;
}

/** The list menu of the first shopping list, found by its icon because it has no text. */
const openMenu = () =>
  act(async () => fireEvent.press(screen.UNSAFE_getAllByProps({ name: 'more-vertical' })[0]));

const openDeleteWindow = () => act(async () => fireEvent.press(screen.getAllByText('Delete')[0]));

const WINDOWS = [
  { route: 'shopping-list', opened: 'menu', title: 'Duplicate List', open: openMenu },
  {
    route: 'shopping-list',
    opened: 'delete window',
    title: 'Delete Shopping List',
    open: async () => {
      await openMenu();
      await press('Delete List');
      // The window opens after the menu has closed.
      await act(async () => jest.advanceTimersByTime(300));
    },
  },
  { route: 'markets', opened: 'delete window', title: 'Delete Market', open: openDeleteWindow },
  { route: 'pantry-items', opened: 'delete window', title: 'Delete Item', open: openDeleteWindow },
  {
    route: 'categories',
    opened: 'delete window',
    title: 'Delete Category',
    open: openDeleteWindow,
  },
].map((window) => ({ ...window, spec: SCREENS.find(({ route }) => route === window.route)! }));

describe.each(WINDOWS)('an open $opened on the $route screen', ({ spec, title, open }) => {
  it('stays open when an earlier load then fails', async () => {
    const earlier = await earlierStillRunning(spec);
    await open();
    expect(screen.getByText(title)).toBeTruthy();

    await earlier.fail();

    expect(screen.getByText(title)).toBeTruthy();
  });
});

describe.each(SCREENS)('$route list screen', (spec) => {
  it.each([
    { order: 'in the order of the searches', ends: [0, 1, 2, 3] },
    { order: 'in reverse order', ends: [3, 2, 1, 0] },
    { order: 'with the last search in the middle', ends: [1, 3, 0, 2] },
  ])('shows only the last of several quick searches ending $order', async ({ ends }) => {
    await loaded(spec);
    const reads = await holdLoads(
      spec.key,
      ...['a', 'al', 'alp', 'brav'].map((term) => () => typeSearch(spec, term))
    );
    let isLastEnded = false;

    for (const searchNumber of ends) {
      await reads[searchNumber].finish();
      isLastEnded ||= searchNumber === 3;

      expect(shown('Alpha')).toBe(false);
      expect(shown('Bravo')).toBe(isLastEnded);
      expect(Boolean(indicator())).toBe(!isLastEnded);
    }
  });

  it('keeps the whole list after a search is cleared while its load runs', async () => {
    await loaded(spec);
    const [searched, cleared] = await holdLoads(
      spec.key,
      () => typeSearch(spec, 'alp'),
      () => typeSearch(spec, '')
    );

    await cleared.finish();
    await searched.finish();

    expect(shown('Alpha')).toBe(true);
    expect(shown('Bravo')).toBe(true);
  });

  it('ignores a load the user left, and waits for a new one on return', async () => {
    await openApp(spec);
    const open = () => visit(`/${spec.route}`);
    const [left] = await holdLoads(spec.key, open);
    await visit('/');

    await left.finish();

    expect(shown('Alpha')).toBe(false);
    const [next] = await holdLoads(spec.key, open);
    expect(indicator()).toBeTruthy();
    expect(shown('Alpha')).toBe(false);
    await next.finish();
    expect(shown('Alpha')).toBe(true);
  });

  // A guard: the code before the fix passed it too.
  it('is not affected by an earlier load that never ends', async () => {
    await earlierStillRunning(spec);

    expect(indicator()).toBeNull();
    expect(shown('Alpha')).toBe(true);
    expect(screen.queryByText(spec.failed, everywhere)).toBeNull();
  });

  // A guard: the code before the fix passed it too.
  it('still logs the failure of an earlier load', async () => {
    const earlier = await earlierStillRunning(spec);
    jest.mocked(console.error).mockClear();

    await earlier.fail();

    // The log of the screen itself, beside the one of services/storage.ts.
    expect(console.error).toHaveBeenCalledWith(
      expect.stringMatching(/^Error when loading /),
      expect.any(Error)
    );
  });
});
