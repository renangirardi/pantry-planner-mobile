// Criteria 2, 5 and 6 of fix-false-save-success, through the four edit screens.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import { renderApp, seed, stored, visit } from 'testing/app-router';
import { EDIT_SCREENS, press, routeOf, seedAll } from 'testing/edit-screens';
import { holdRead, holdWrite, releaseStorage } from 'testing/held-storage';
import { getNearestIcon } from 'testing/lookups';
import { success, toasts } from 'testing/toasts';
import { raw, rejectReads, repairReads } from 'testing/unreadable';

const errorToast = (text1: string, text2: string) => ({ type: 'customError', text1, text2 });

const SPECS = [
  {
    screenName: 'list',
    title: 'Error saving list',
    deleted: 'List Deleted!',
    updated: 'List Updated!',
    leadsTo: '/shopping-list',
  },
  {
    screenName: 'market',
    title: 'Error saving market',
    deleted: 'Market Deleted',
    updated: 'Market Updated!',
    leadsTo: '/markets',
  },
  {
    screenName: 'item',
    title: 'Error saving item',
    deleted: 'Item Deleted!',
    updated: 'Item Updated!',
    leadsTo: '/pantry-items',
  },
  {
    screenName: 'category',
    title: 'Error',
    deleted: 'Category Deleted',
    updated: 'Category Updated!',
    // Categories call router.back(), which returns home.
    leadsTo: '/',
  },
].map((spec) => ({
  ...EDIT_SCREENS.find((s) => s.screenName === spec.screenName)!,
  ...spec,
  gone: errorToast(spec.title, `This ${spec.screenName} no longer exists.`),
}));

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  releaseStorage();
  repairReads();
  jest.restoreAllMocks();
});

describe.each(SPECS)('edit $screenName screen', (spec) => {
  const [first] = spec.earlier.values;
  const path = `/${spec.route}/${spec.record.id}`;
  let app: Awaited<ReturnType<typeof renderApp>>;

  const open = async () => {
    app = await renderApp({ [routeOf(spec)]: spec.Screen });
    await visit(`/${spec.route}`);
    await visit(path);
    await screen.findByDisplayValue(first);
    jest.mocked(Toast.show).mockClear();
  };

  const removeRecord = async () => {
    const records: { id: string }[] = await stored(spec.key);
    await seed(
      spec.key,
      records.filter(({ id }) => id !== spec.record.id)
    );
  };

  const rename = () => fireEvent.changeText(screen.getByDisplayValue(first), 'Renamed');

  it('criterion 2: says the record no longer exists and keeps what was typed', async () => {
    await open();
    await rename();
    await removeRecord();
    const before = await raw(spec.key);

    await press(spec.update);

    expect(toasts()).toEqual([spec.gone]);
    expect(await raw(spec.key)).toBe(before);
    expect(app.getPathname()).toBe(path);
    expect(screen.getByDisplayValue('Renamed')).toBeTruthy();

    await press(spec.update);

    expect(toasts()).toEqual([spec.gone, spec.gone]);
    expect(await raw(spec.key)).toBe(before);
  });

  it('criterion 5: an update pressed during a delete does not claim success', async () => {
    await open();
    const write = holdWrite(spec.key);
    await press('Delete');
    // A press resolves only when its handler does, so the held ones are not waited for.
    await act(async () => void fireEvent.press(screen.getAllByText('Delete').at(-1)!));
    await write.reached;
    await fireEvent.press(getNearestIcon(screen.getByText(spec.deleteTitle), 'x'));
    await act(async () => void fireEvent.press(screen.getByText(spec.update)));
    expect(toasts()).toEqual([]);

    await act(async () => write.finish());

    expect(toasts()).toEqual([
      expect.objectContaining({ type: 'customSuccess', text1: spec.deleted }),
      spec.gone,
    ]);
    const ids = (await stored(spec.key)).map((record: { id: string }) => record.id);
    expect(ids).not.toContain(spec.record.id);
    expect(app.getPathname()).toBe(spec.leadsTo);
  });

  it('criterion 6: an unreadable collection keeps the usual error', async () => {
    await open();
    await rename();
    rejectReads(spec.key);

    await press(spec.update);

    expect(toasts()).toEqual([errorToast(spec.title, 'Something went wrong.')]);
  });

  it('criterion 6: a record that exists is updated with the usual success toast', async () => {
    await open();
    await rename();

    await press(spec.update);

    expect(toasts()).toEqual(success(spec.updated));
  });

  it('stores the update when the same id was restored while the form was open', async () => {
    await open();
    await rename();
    await removeRecord();
    await seed(spec.key, [spec.record]);

    await press(spec.update);

    expect(toasts()).toEqual(success(spec.updated));
    expect(await stored(spec.key)).toEqual([expect.objectContaining({ name: 'Renamed' })]);
  });

  it('shows the error where the user is, when they left before it arrived', async () => {
    await open();
    await removeRecord();
    const read = holdRead(spec.key);
    await act(async () => void fireEvent.press(screen.getByText(spec.update)));
    await read.reached;
    await visit('/');

    await act(async () => read.finish());

    expect(toasts()).toEqual([spec.gone]);
    expect(app.getPathname()).toBe('/');
  });
});
