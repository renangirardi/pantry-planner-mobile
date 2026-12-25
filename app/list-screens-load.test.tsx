// What one load of a list screen shows while it runs, as before fix-overlapping-list-loads.
import { ActivityIndicator } from 'react-native';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import ShoppingLists from 'app/shopping-list';
import Markets from 'app/markets';
import PantryItems from 'app/pantry-items';
import Categories from 'app/categories';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';
import { everywhere, holdReads } from 'testing/edit-screens';
import { rejectReads, repairReads } from 'testing/unreadable';

const shared = { aisles: [], categoryId: '', createdAt: '2026-01-02T00:00:00.000Z' };
const records = [
  { ...shared, id: 'r1', name: 'Alpha' },
  { ...shared, id: 'r2', name: 'Bravo' },
];

const SCREENS = [
  {
    route: 'shopping-list',
    Screen: ShoppingLists,
    key: STORAGE_KEYS.SHOPPINGLISTS,
    loading: 'Loading your lists...',
    failed: 'Could not load your shopping lists.',
    empty: 'No shopping lists found.',
    search: 'Search lists by name...',
  },
  {
    route: 'markets',
    Screen: Markets,
    key: STORAGE_KEYS.MARKETS,
    loading: 'Loading markets...',
    failed: 'Could not load your markets.',
    empty: 'No markets found.',
    search: 'Search by market name...',
  },
  {
    route: 'pantry-items',
    Screen: PantryItems,
    key: STORAGE_KEYS.ITEMS,
    loading: 'Loading items...',
    failed: 'Could not load your items.',
    empty: 'No items found.',
    search: 'Search by item name or brand...',
  },
  {
    route: 'categories',
    Screen: Categories,
    key: STORAGE_KEYS.CATEGORIES,
    loading: 'Loading categories...',
    failed: 'Could not load your categories.',
    empty: 'No categories found.',
    search: 'Search categories...',
  },
];

type Spec = (typeof SCREENS)[number];

let restoreReads: (() => void) | undefined;

afterEach(() => {
  restoreReads?.();
  restoreReads = undefined;
  repairReads();
  jest.restoreAllMocks();
});

function hold(key: string) {
  const reads = holdReads(key);
  restoreReads = reads.restore;
  return reads.held;
}

async function loaded({ route }: Spec) {
  await visit(`/${route}`);
  await screen.findByText('Alpha');
}

async function failedToLoad({ route, key, failed }: Spec) {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  rejectReads(key);
  await visit(`/${route}`);
  await screen.findByText(failed);
  repairReads();
}

async function leaveAndReturn({ route, key }: Spec) {
  await visit('/');
  const held = hold(key);
  await visit(`/${route}`);
  return held;
}

async function searchFor({ key, search }: Spec) {
  const held = hold(key);
  fireEvent.changeText(screen.getByPlaceholderText(search), 'brav');
  // The search waits before it is applied.
  await act(async () => jest.advanceTimersByTime(300));
  return held;
}

const LOADS = [
  {
    loadKind: 'the first visit',
    start: async ({ route, key }: Spec) => {
      const held = hold(key);
      await visit(`/${route}`);
      return held;
    },
    shown: ['Alpha', 'Bravo'],
  },
  {
    loadKind: 'a return after a loaded visit',
    start: async (spec: Spec) => {
      await loaded(spec);
      return leaveAndReturn(spec);
    },
    shown: ['Alpha', 'Bravo'],
  },
  {
    loadKind: 'a return after a failed visit',
    start: async (spec: Spec) => {
      await failedToLoad(spec);
      return leaveAndReturn(spec);
    },
    shown: ['Alpha', 'Bravo'],
  },
  {
    loadKind: 'a search after a loaded visit',
    start: async (spec: Spec) => {
      await loaded(spec);
      return searchFor(spec);
    },
    shown: ['Bravo'],
  },
  {
    loadKind: 'a search after a failed visit',
    start: async (spec: Spec) => {
      await failedToLoad(spec);
      return searchFor(spec);
    },
    shown: ['Bravo'],
  },
];

describe.each(SCREENS)('$route list screen while its only load is held', (spec) => {
  it.each(LOADS)(
    'shows only the loading indicator and its text on $loadKind',
    async ({ start, shown }) => {
      await seed(spec.key, records);
      renderApp({ [`${spec.route}/index`]: spec.Screen });

      const held = await start(spec);
      await waitFor(() => expect(held).toHaveLength(1));

      expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeTruthy();
      expect(screen.getByText(spec.loading)).toBeTruthy();
      expect(screen.queryByText('Alpha', everywhere)).toBeNull();
      expect(screen.queryByText('Bravo', everywhere)).toBeNull();
      expect(screen.queryByText(spec.failed, everywhere)).toBeNull();
      expect(screen.queryByText(spec.empty, everywhere)).toBeNull();

      await held[0].finish();

      for (const name of shown) expect(screen.getByText(name)).toBeTruthy();
      expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
      expect(screen.queryByText(spec.loading)).toBeNull();
    }
  );
});
