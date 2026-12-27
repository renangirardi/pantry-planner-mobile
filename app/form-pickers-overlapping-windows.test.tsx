// Edge cases of fix-overlapping-picker-loads about what is on screen when a load ends: an open
// picker, a form inside a form, another visit, or a load that never ends.
import { screen } from 'expo-router/testing-library';
import Toast from 'react-native-toast-message';

import EditShoppingList from 'app/shopping-list/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { holdReads, markets, press, seedAll } from 'testing/edit-screens';
import {
  FAILED,
  FORMS,
  MARKET_SELECT,
  closeWindow,
  createItemFromList,
  open,
} from 'testing/form-pickers';
import { createCategory, createMarket, openShortcut } from 'testing/shortcut-windows';
import { rejectReadsAfterWrite, repairReads, toastTitles } from 'testing/unreadable';

const { MARKETS, ITEMS, CATEGORIES } = STORAGE_KEYS;
const withLater = [...markets, { id: 'm3', name: 'Later', aisles: [] }];

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

describe('a picker that is open when an earlier load ends', () => {
  it.each([
    {
      picker: 'markets',
      form: FORMS.list,
      key: MARKETS,
      createAndReopen: async () => {
        await press(MARKET_SELECT);
        await createMarket();
        await press(MARKET_SELECT);
      },
      title: 'Select Market',
      offered: 'Newmart',
    },
    {
      picker: 'items',
      form: FORMS.list,
      key: ITEMS,
      createAndReopen: async () => {
        await createItemFromList();
        await press('Add Items');
      },
      title: 'Done',
      offered: /Newitem/,
    },
    {
      picker: 'categories',
      form: FORMS.item,
      key: CATEGORIES,
      createAndReopen: async () => {
        await press('Select a category...');
        await createCategory();
        await press('Select a category...');
      },
      title: 'Select Category',
      offered: 'Newcat',
    },
  ])('stays open with the newer $picker', async (spec) => {
    const reads = holdReads(spec.key);
    await open(spec.form);
    reads.restore();
    await spec.createAndReopen();

    await reads.held[0].finish();

    expect(screen.getByText(spec.title)).toBeTruthy();
    expect(screen.getByText(spec.offered)).toBeTruthy();
  });
});

describe('the item window inside the list form, whose loads are its own', () => {
  /** The list's load is held, then the window's, which reads one market more. */
  async function openWindowOverHeldList() {
    const reads = holdReads(MARKETS);
    await open(FORMS.list);
    await seed(MARKETS, withLater);
    await press('Add Items');
    await openShortcut('Register New Item');
    expect(reads.held).toHaveLength(2);
    const [list, window] = reads.held;
    return { list, window };
  }

  it("does not make the list's load earlier: its records are offered", async () => {
    const { list, window } = await openWindowOverHeldList();

    await window.finish();
    await list.finish();

    await closeWindow('New Item');
    await press(MARKET_SELECT);
    expect(screen.getByText('Corner')).toBeTruthy();
    expect(screen.queryByText('Later')).toBeNull();
  });

  it("does not make the list's load earlier: its failure is told", async () => {
    const { list, window } = await openWindowOverHeldList();

    await window.finish();
    await list.fail();

    expect(toastTitles()).toEqual([FAILED]);
  });
});

describe('leaving a form with a load running, and returning', () => {
  const FORM_VISITS = [
    {
      form: 'create-new',
      route: 'shopping-list/create-new/index',
      Screen: FORMS.list.Screen,
      href: '/shopping-list/create-new',
      trigger: MARKET_SELECT,
    },
    {
      form: 'edit',
      route: 'shopping-list/[id]/index',
      Screen: EditShoppingList,
      href: '/shopping-list/l1',
      trigger: 'Corner',
    },
  ];

  describe.each(FORM_VISITS)('the $form list form', ({ route, Screen, href, trigger }) => {
    it.each(['finish', 'fail'] as const)(
      'is not reached when the old load ends by %s',
      async (end) => {
        const reads = holdReads(MARKETS);
        await renderApp({ [route]: Screen });
        jest.mocked(Toast.show).mockClear();
        await visit(href);
        await visit('/');
        reads.restore();
        await seed(MARKETS, withLater);
        await visit(href);

        await reads.held[0][end]();

        expect(toastTitles()).toEqual([]);
        await press(trigger);
        expect(screen.getByText('Later')).toBeTruthy();
      }
    );
  });
});

describe('an earlier load that never ends', () => {
  async function createOverHeldLoad(damage: () => void) {
    const reads = holdReads(MARKETS);
    await open(FORMS.list);
    reads.restore();
    damage();
    await press(MARKET_SELECT);
    await createMarket();
    expect(reads.held).toHaveLength(1);
  }

  it('has no effect on the newer options', async () => {
    await createOverHeldLoad(() => {});

    expect(toastTitles()).toEqual(['Market Created!']);
    await press(MARKET_SELECT);
    expect(screen.getByText('Newmart')).toBeTruthy();
  });

  it("does not delay the latest load's toast", async () => {
    await createOverHeldLoad(() => rejectReadsAfterWrite(MARKETS));

    expect(toastTitles()).toEqual(['Market Created!', FAILED]);
  });
});
