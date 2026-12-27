// The acceptance criteria 1, 3, 4 and 5 of fix-overlapping-list-loads, on the four list screens.
import { ActivityIndicator } from 'react-native';
import { screen } from 'expo-router/testing-library';

import { seed, visit } from 'testing/app-router';
import { everywhere } from 'testing/edit-screens';
import { SCREENS, holdLoads, openApp, records, typeSearch, type Spec } from 'testing/list-screens';

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

const indicator = () => screen.UNSAFE_queryByType(ActivityIndicator);

function expectRecords(...shown: string[]) {
  for (const { name } of records) {
    expect(Boolean(screen.queryByText(name, everywhere))).toBe(shown.includes(name));
  }
}

/** Two loads of the same screen: the user visits it, leaves, and comes back. */
async function twoVisits(spec: Spec) {
  await openApp(spec);
  const open = () => visit(`/${spec.route}`);
  return holdLoads(spec.key, open, async () => {
    await visit('/');
    await open();
  });
}

const NEWER_LOADS = [
  {
    newer: 'the user leaves and comes back',
    start: async ({ route }: Spec) => {
      await visit('/');
      await visit(`/${route}`);
    },
  },
  {
    newer: '`status` changes while the screen stays open',
    start: ({ route }: Spec) => visit(`/${route}?status=again`),
  },
];

describe.each(SCREENS)('$route list screen with overlapping loads', (spec) => {
  it('criterion 1: an older search never replaces a newer one', async () => {
    await openApp(spec);
    await visit(`/${spec.route}`);
    await screen.findByText('Alpha');
    const [older, newer] = await holdLoads(
      spec.key,
      () => typeSearch(spec, 'alp'),
      () => typeSearch(spec, 'brav')
    );

    await newer.finish();
    expectRecords('Bravo');
    await older.finish();

    expectRecords('Bravo');
  });

  it.each(NEWER_LOADS)(
    'criterion 3: old records do not come back when $newer',
    async ({ start }) => {
      await openApp(spec);
      const [first, second] = await holdLoads(
        spec.key,
        () => visit(`/${spec.route}`),
        async () => {
          await seed(spec.key, [{ ...records[0], name: 'Charlie' }, records[1]]);
          await start(spec);
        }
      );

      await second.finish();
      expect(screen.getByText('Charlie')).toBeTruthy();
      await first.finish();

      expect(screen.getByText('Charlie')).toBeTruthy();
      expect(screen.queryByText('Alpha', everywhere)).toBeNull();
    }
  );

  it.each([
    { outcome: 'success', end: 'finish' },
    { outcome: 'failure', end: 'fail' },
  ] as const)(
    'criterion 4: an earlier load that ends first, by $outcome, does not end the wait',
    async ({ end }) => {
      const [earlier, latest] = await twoVisits(spec);

      await earlier[end]();

      expect(indicator()).toBeTruthy();
      expect(screen.getByText(spec.loading)).toBeTruthy();
      expectRecords();
      expect(screen.queryByText(spec.empty, everywhere)).toBeNull();
      expect(screen.queryByText(spec.failed, everywhere)).toBeNull();

      await latest.finish();
      expectRecords('Alpha', 'Bravo');
      expect(indicator()).toBeNull();
    }
  );

  it('criterion 5: a late failure leaves the records of the latest load', async () => {
    const [earlier, latest] = await twoVisits(spec);
    await latest.finish();

    await earlier.fail();

    expectRecords('Alpha', 'Bravo');
    expect(screen.queryByText(spec.failed, everywhere)).toBeNull();
  });

  it('criterion 5: a late success leaves the failure of the latest load', async () => {
    const [earlier, latest] = await twoVisits(spec);
    await latest.fail();

    await earlier.finish();

    expect(screen.getByText(spec.failed)).toBeTruthy();
    expectRecords();
  });
});
