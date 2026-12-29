// Brief fix-stale-edit-forms, criteria 4 and 5 and the edge cases about reads in flight.
import { fireEvent, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import Toast from 'react-native-toast-message';

import { renderApp, seed, stored, visit } from 'testing/app-router';
import {
  EDIT_SCREENS,
  everywhere,
  expectNoForm,
  holdReads,
  press,
  routeOf,
  seedAll,
} from 'testing/edit-screens';
import { getLoadingIndicator } from 'testing/lookups';

// Lets the spy on `router.back` see the calls of the app.
jest.mock('expo-router', () => jest.requireActual('testing/router-back').expoRouter);

describe.each(EDIT_SCREENS)('reading on the edit $screenName screen', (spec) => {
  const { route, key, record, changed, earlier, later } = spec;
  const path = `/${route}/${record.id}`;
  const second = { ...record, id: 'second', name: 'Second record' };
  let reads: ReturnType<typeof holdReads> | undefined;
  let app: Awaited<ReturnType<typeof renderApp>>;

  beforeEach(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await seedAll();
    await seed(key, [record, second]);
    app = await renderApp({ [routeOf(spec)]: spec.Screen });
  });

  afterEach(() => {
    reads?.restore();
    reads = undefined;
    jest.restoreAllMocks();
  });

  const openAndLeave = async () => {
    await visit(path);
    await fireEvent.changeText(await screen.findByDisplayValue(earlier.values[0]), 'Typed name');
    await visit(`/${route}`);
  };

  const expectForm = (name: string) => {
    expect(screen.getByDisplayValue(name)).toBeTruthy();
    expect(screen.getByText(spec.update)).toBeTruthy();
  };

  const expectFailureToast = () =>
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'customError', text2: spec.loadError })
    );

  it('criterion 4: offers no update or delete until the read on return ends', async () => {
    await openAndLeave();
    reads = holdReads(key);

    await visit(path);

    expectNoForm(spec);
    expect(screen.queryByDisplayValue('Typed name', everywhere)).toBeNull();
    expect(getLoadingIndicator()).toBeTruthy();
    await reads.held[0].finish();
    expectForm(earlier.values[0]);
  });

  it('criterion 4: shows "not found" and no form when the record was deleted', async () => {
    await openAndLeave();
    await seed(key, [second]);
    reads = holdReads(key);
    await visit(path);
    expectNoForm(spec);

    await reads.held[0].finish();

    expect(screen.getByText(spec.notFound)).toBeTruthy();
    expectNoForm(spec);
  });

  it('criterion 5: a failed reload shows the toast, goes back and leaves no copy', async () => {
    await openAndLeave();
    await seed(key, {});

    await visit(path);

    expectFailureToast();
    expect(app.getPathname()).toBe('/');
    expectNoForm(spec);
    expect(screen.queryByDisplayValue('Typed name', everywhere)).toBeNull();
  });

  it('criterion 5: offers nothing to save even while still on the failed screen', async () => {
    await openAndLeave();
    await seed(key, {});
    const back = jest.spyOn(router, 'back').mockImplementation(() => {});

    await visit(path);

    expect(back).toHaveBeenCalledTimes(1);
    expectNoForm(spec);
  });

  it('shows no toast and does not navigate when a read fails after leaving', async () => {
    reads = holdReads(key);
    await visit(path);
    await visit(`/${route}`);

    await reads.held[0].fail();

    expect(Toast.show).not.toHaveBeenCalled();
    expect(app.getPathname()).toBe(`/${route}`);
  });

  it('builds no form when a read succeeds after leaving', async () => {
    reads = holdReads(key);
    await visit(path);
    await visit(`/${route}`);

    await reads.held[0].finish();

    expectNoForm(spec);
  });

  it("never shows the first record's form under the second id", async () => {
    await openAndLeave();
    reads = holdReads(key);

    await visit(`/${route}/second`);

    expectNoForm(spec);
    await reads.held[0].finish();
    expectForm('Second record');
  });

  it('keeps the second record when the first read ends last', async () => {
    reads = holdReads(key);
    await visit(path);
    await visit(`/${route}/second`);

    await reads.held[1].finish();
    await reads.held[0].finish();

    expectForm('Second record');
    expect(screen.queryByDisplayValue(earlier.values[0])).toBeNull();
  });

  it('waits for the second read when the first ends first', async () => {
    reads = holdReads(key);
    await visit(path);
    await visit(`/${route}/second`);

    await reads.held[0].finish();

    expectNoForm(spec);
    await reads.held[1].finish();
    expectForm('Second record');
  });

  it('shows no form from an earlier visit while the latest read is pending', async () => {
    reads = holdReads(key);
    await visit(path);
    await visit(`/${route}`);
    await visit(path);

    await reads.held[0].finish();

    expectNoForm(spec);
  });

  it('uses only the latest visit after a quick leave and return', async () => {
    reads = holdReads(key);
    await visit(path);
    await visit(`/${route}`);
    await seed(key, [changed]);
    await visit(path);

    await reads.held[1].finish();
    await reads.held[0].finish();

    expectForm(later.values[0]);
    expect(screen.queryByDisplayValue(earlier.values[0])).toBeNull();
    // A late old record would not change a form already built, only what it saves.
    reads.restore();
    await press(spec.update);
    expect(await stored(key)).toEqual([changed]);
  });

  it('ignores a read of an earlier visit that fails late', async () => {
    reads = holdReads(key);
    await visit(path);
    await visit(`/${route}`);
    await visit(path);
    await reads.held[1].finish();

    await reads.held[0].fail();

    expectForm(earlier.values[0]);
    expect(Toast.show).not.toHaveBeenCalled();
    expect(app.getPathname()).toBe(path);
  });
});
