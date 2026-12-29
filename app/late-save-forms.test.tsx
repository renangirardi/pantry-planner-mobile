// Brief fix-late-save-navigation, criteria 1 to 3: a save of a form that ends after the user left.
import { act, screen } from 'expo-router/testing-library';

import { visit } from 'testing/app-router';
import { seedAll } from 'testing/edit-screens';
import { releaseStorage } from 'testing/held-storage';
import { ACTIONS, AREAS, startHeld } from 'testing/late-saves';
import { SCREENS } from 'testing/list-screens';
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

const CASES = AREAS.flatMap((area, index) =>
  ACTIONS.map((spec) => ({
    ...spec,
    area,
    index,
    route: area.route,
    // The next area's list screen, never Home.
    other: `/${AREAS[(index + 1) % AREAS.length].route}`,
  }))
);

const names = async (key: string) => (await storedRecords(key)).map(({ name }) => name);

// Seeded records of each collection that no test here changes.
const UNCHANGED = { list: [], market: ['Depot'], item: ['Bread'], category: ['Shelf'] };

/** The names stored once the action has ended, sorted. */
function namesAfter({ action, area }: (typeof CASES)[number]) {
  const kept: string[] = UNCHANGED[area.screenName as keyof typeof UNCHANGED];
  const changed = { create: [area.record.name, 'Fresh'], update: ['Renamed'], delete: [] };
  return [...kept, ...changed[action as keyof typeof changed]].sort();
}

describe.each(CASES)('criterion 1: $action of $route, after the user left', (spec) => {
  it('keeps the screen and its address, shows the toast once and stores the change', async () => {
    const { app, write } = await startHeld(spec.area, spec);
    await visit(spec.other);
    const address = app.getPathnameWithParams();

    await act(async () => write.finish());

    expect(app.getPathnameWithParams()).toBe(address);
    expect(toasts()).toEqual(success(spec.toast(spec.area)));
    expect((await names(spec.area.key)).sort()).toEqual(namesAfter(spec));
  });
});

describe.each(CASES)('criterion 2: $action of $route, then back to its list', (spec) => {
  it('shows the loading indicator, then the stored records, with no status', async () => {
    const list = SCREENS[spec.index];
    const { app, write } = await startHeld(spec.area, spec, {
      [`${spec.route}/index`]: list.Screen,
    });
    await visit(`/${spec.route}`);
    expect(screen.getByText(list.loading)).toBeTruthy();

    await act(async () => write.finish());

    const { record } = spec.area;
    if (spec.action === 'delete') {
      expect(screen.queryByText(list.loading)).toBeNull();
      expect(screen.queryByText(record.name)).toBeNull();
    } else {
      const shown = spec.action === 'create' ? 'Fresh' : 'Renamed';
      expect(await screen.findByText(shown)).toBeTruthy();
    }
    expect(app.getPathnameWithParams()).toBe(`/${spec.route}`);
  });
});

/** Leaves for Home and comes back to the same screen, with the write still held. */
async function leaveAndReturn(spec: (typeof CASES)[number]) {
  const started = await startHeld(spec.area, spec);
  await visit('/');
  await visit(spec.path(spec.area));
  return started;
}

describe.each(AREAS)('criterion 3: coming back to the form of $route', (area) => {
  const of = (action: string) => CASES.find((c) => c.area === area && c.action === action)!;

  it('keeps the new form and what was typed in it, when a create ends', async () => {
    const spec = of('create');
    const { app, write } = await leaveAndReturn(spec);
    // Only the name: the item form's pickers read after the held save.
    await newNameIn(area.placeholder, 'Second');

    await act(async () => write.finish());

    expect(app.getPathnameWithParams()).toBe(spec.path(area));
    expect(screen.getByDisplayValue('Second')).toBeTruthy();
    expect(toasts()).toEqual(success(area.created));
    expect(await names(area.key)).toContain('Fresh');
    expect(await names(area.key)).not.toContain('Second');
  });

  it('shows the form with the new name on the same edit screen, when an update ends', async () => {
    const spec = of('update');
    const { app, write } = await leaveAndReturn(spec);

    await act(async () => write.finish());

    expect(await screen.findByDisplayValue('Renamed')).toBeTruthy();
    expect(app.getPathnameWithParams()).toBe(spec.path(area));
    expect(toasts()).toEqual(success(area.updated));
  });

  it('says "not found" on the same edit screen, when a delete ends', async () => {
    const spec = of('delete');
    const { app, write } = await leaveAndReturn(spec);

    await act(async () => write.finish());

    expect(await screen.findByText(area.notFound)).toBeTruthy();
    expect(app.getPathnameWithParams()).toBe(spec.path(area));
    expect(toasts()).toEqual(success(area.deleted));
  });
});

describe.each(CASES)('a $action of $route that fails after the user left', (spec) => {
  it('shows only its error toast, moves no one and changes nothing stored', async () => {
    const { app, write } = await startHeld(spec.area, spec);
    const before = await storedRecords(spec.area.key);
    await visit(spec.other);

    await act(async () => write.fail());

    expect(app.getPathnameWithParams()).toBe(spec.other);
    expect(toasts()).toEqual([spec.failed(spec.area)]);
    expect(await storedRecords(spec.area.key)).toEqual(before);
  });
});
