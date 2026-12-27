// Edge cases of fix-overlapping-picker-loads that end reads in a chosen order.
import { screen } from 'expo-router/testing-library';

import { STORAGE_KEYS } from 'services/storage';
import { holdReads, press, seedAll } from 'testing/edit-screens';
import { FAILED, FORMS, MARKET_SELECT, createHeldMarket, open } from 'testing/form-pickers';
import { repairReads, toastTitles } from 'testing/unreadable';

const { MARKETS, ITEMS } = STORAGE_KEYS;

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

/** Three loads of the list form, each started by a create, with their market reads held. */
async function threeHeldLoads() {
  const reads = holdReads(MARKETS);
  await open(FORMS.list);
  for (const name of ['Newmart', 'Othermart']) {
    await press(MARKET_SELECT);
    await createHeldMarket(reads, name);
  }
  expect(reads.held).toHaveLength(5);
  return [reads.held[0], reads.held[2], reads.held[4]];
}

/** What the open picker shows of what each load read: nothing, or load 1, 2 or 3. */
function expectOptionsOfLoad(load: number) {
  expect(screen.queryAllByText('Corner')).toHaveLength(load >= 1 ? 1 : 0);
  expect(screen.queryAllByText('Newmart')).toHaveLength(load >= 2 ? 1 : 0);
  expect(screen.queryAllByText('Othermart')).toHaveLength(load >= 3 ? 1 : 0);
}

describe('several creates in a row', () => {
  it.each([
    [1, 2, 3],
    [1, 3, 2],
    [2, 1, 3],
    [2, 3, 1],
    [3, 1, 2],
    [3, 2, 1],
  ])('the newest load wins when they end as %i, %i, %i', async (...order) => {
    const loads = await threeHeldLoads();
    await press(MARKET_SELECT);

    let newest = 0;
    for (const load of order) {
      await loads[load - 1].finish();
      newest = Math.max(newest, load);
      expectOptionsOfLoad(newest);
    }

    expect(toastTitles()).toEqual(['Market Created!', 'Market Created!']);
  });

  it.each([
    [1, 2, 3],
    [2, 3, 1],
    [3, 1, 2],
    [3, 2, 1],
  ])('when the third fails, the second wins: %i, %i, %i', async (...order) => {
    const loads = await threeHeldLoads();
    await press(MARKET_SELECT);

    for (const load of order) await loads[load - 1][load === 3 ? 'fail' : 'finish']();

    expectOptionsOfLoad(2);
    expect(toastTitles()).toEqual(['Market Created!', 'Market Created!', FAILED]);
  });
});

describe('one read of a load fails and a newer load starts before the other ends', () => {
  async function failThenCreate() {
    const items = holdReads(ITEMS);
    const markets = holdReads(MARKETS);
    await open(FORMS.list);
    await markets.held[0].fail();
    await press(MARKET_SELECT);
    await createHeldMarket(markets);
    expect([items.held.length, markets.held.length]).toEqual([2, 3]);
    return { items: items.held, markets: markets.held[2] };
  }

  it.each([
    { order: [0, 1], name: 'first' },
    { order: [1, 0], name: 'last' },
  ])('shows no toast when the problem is gone, its read ending $name', async ({ order }) => {
    const { items, markets } = await failThenCreate();

    await markets.finish();
    for (const load of order) await items[load].finish();

    expect(toastTitles()).toEqual(['Market Created!']);
  });

  it.each([
    { order: [0, 1], name: 'first' },
    { order: [1, 0], name: 'last' },
  ])('leaves the toast to the newer load, its read ending $name', async ({ order }) => {
    const { items, markets } = await failThenCreate();

    await markets.fail();
    for (const load of order) await items[load].finish();

    expect(toastTitles()).toEqual(['Market Created!', FAILED]);
  });
});

describe('the reads of both loads fail, the newer one first', () => {
  it('leaves the picker as it was and shows one toast', async () => {
    const reads = holdReads(MARKETS);
    await open(FORMS.list);
    await press(MARKET_SELECT);
    await createHeldMarket(reads);

    await reads.held[2].fail();
    await reads.held[0].fail();

    expect(toastTitles()).toEqual(['Market Created!', FAILED]);
    await press(MARKET_SELECT);
    expect(screen.getByText('No options available.')).toBeTruthy();
  });
});
