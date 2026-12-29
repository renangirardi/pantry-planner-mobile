// Brief fix-late-save-navigation, edge cases of the forms.
import { act, fireEvent, screen } from 'expo-router/testing-library';
import * as DocumentPicker from 'expo-document-picker';

import Settings from 'app/settings';
import { visit } from 'testing/app-router';
import { collections, currentBackup, pickFile } from 'testing/backup';
import { press, pressHeld, seedAll } from 'testing/edit-screens';
import { files } from 'testing/file-system';
import { holdMultiSet, holdWrite, releaseStorage } from 'testing/held-storage';
import {
  ACTIONS,
  AREAS,
  confirmDelete,
  editPath,
  fillNew,
  openForms,
  startHeld,
} from 'testing/late-saves';
import { storedRecords } from 'testing/record-collections';
import { success, toasts } from 'testing/toasts';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `created-${++mockIds}` }));
jest.mock('expo-file-system', () => jest.requireActual('testing/file-system').fileSystem);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const [create, update] = ACTIONS;

beforeEach(async () => {
  await seedAll();
});

afterEach(() => {
  releaseStorage();
  files.clear();
  jest.mocked(DocumentPicker.getDocumentAsync).mockReset();
  jest.restoreAllMocks();
});

// The market and category forms disable "Delete" while an update runs.
const TWO_ACTIONS = AREAS.filter(({ screenName }) => ['list', 'item'].includes(screenName));

describe.each(TWO_ACTIONS)('an update and then a delete in one visit to $route', (area) => {
  it('moves only once, when the update ends, and both are stored', async () => {
    const { app, write } = await startHeld(area, update);
    await confirmDelete();
    expect(toasts()).toEqual([]);

    await act(async () => write.finish());

    expect(app.getPathnameWithParams()).toBe(`/${area.route}?status=updated`);
    expect(toasts()).toEqual([...success(area.updated), ...success(area.deleted)]);
    expect((await storedRecords(area.key)).map(({ id }) => id)).not.toContain(area.record.id);
  });
});

// The list area has one seeded record, so it has no other edit screen.
describe.each(AREAS.slice(1))('another record of $route, opened after leaving', (area) => {
  it("stays on that record's form when the first one's update ends", async () => {
    const { app, write } = await startHeld(area, update);
    const otherPath = editPath(area).replace(/1$/, '2');
    await visit(`/${area.route}`);
    await visit(otherPath);

    await act(async () => write.finish());

    expect(app.getPathnameWithParams()).toBe(otherPath);
    const otherName = { market: 'Depot', item: 'Bread', category: 'Shelf' }[area.screenName]!;
    expect(await screen.findByDisplayValue(otherName)).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue(otherName), 'Typed');
    expect(screen.getByDisplayValue('Typed')).toBeTruthy();
  });
});

describe.each(AREAS)('the same record of $route created again while the first is held', (area) => {
  it('stores both', async () => {
    const { write } = await startHeld(area, create);
    await visit('/');
    await visit(create.path(area));
    // The item form's category picker reads after the held save.
    if (area.screenName !== 'item') {
      await fillNew(area, 'Fresh');
      await pressHeld(screen.getByText(area.button));
    }

    await act(async () => write.finish());

    if (area.screenName === 'item') {
      await fillNew(area, 'Fresh');
      await press(area.button);
    }
    const named = (await storedRecords(area.key)).filter(({ name }) => name === 'Fresh');
    expect(named).toHaveLength(2);
  });
});

describe('a backup restore that ends before a save', () => {
  it('ends the visit, so the save moves no one from Home', async () => {
    const category = AREAS[3];
    pickFile(JSON.stringify(currentBackup));
    const app = await openForms(category, { 'settings/index': Settings });
    await visit('/settings');
    await press('Import Data (Restore)');
    const restore = holdMultiSet();
    await pressHeld(screen.getByText('Yes, Replace'));
    await act(async () => restore.reached);
    await visit(create.path(category));
    await fillNew(category, 'Fresh');
    // Called after the restore, so it is also written after it.
    const write = holdWrite(category.key);
    await pressHeld(screen.getByText(category.button));

    await act(async () => restore.finish());
    await act(async () => write.reached);
    expect(app.getPathname()).toBe('/');
    await act(async () => write.finish());

    expect(app.getPathnameWithParams()).toBe('/');
    expect(toasts()).toContainEqual(success(category.created)[0]);
    expect((await storedRecords(category.key)).map(({ name }) => name).sort()).toEqual(
      [collections.categories[0].name, 'Fresh'].sort()
    );
  });
});
