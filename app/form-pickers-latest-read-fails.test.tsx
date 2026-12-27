// Criteria 4 to 6 of fix-overlapping-picker-loads. With the reads of the markets held, they are,
// in order: first load, create, second load.
import { fireEvent, screen } from 'expo-router/testing-library';

import { STORAGE_KEYS } from 'services/storage';
import { holdReads, press, seedAll } from 'testing/edit-screens';
import { FAILED, FORMS, createHeldMarket, open, openMarketPicker } from 'testing/form-pickers';
import { createMarket } from 'testing/shortcut-windows';
import { repairReads, toastTitles } from 'testing/unreadable';

const { MARKETS, CATEGORIES } = STORAGE_KEYS;
const EACH_FORM = [
  {
    form: FORMS.list,
    name: 'Ex: Sunday BBQ (Optional)',
    trigger: 'Select a market (or leave blank)',
  },
  { form: FORMS.item, name: 'Ex: Tomato Sauce', trigger: 'Select a market...' },
];

beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await seedAll();
});

afterEach(() => {
  repairReads();
  jest.restoreAllMocks();
});

/** The open market picker offers exactly the seeded markets, and Newmart if `newmart`. */
function expectMarkets({ newmart }: { newmart: boolean }) {
  expect(screen.getByText('Corner')).toBeTruthy();
  expect(screen.getByText('Depot')).toBeTruthy();
  expect(screen.queryAllByText('Newmart')).toHaveLength(newmart ? 1 : 0);
}

/** Creates Newmart while the reads of the markets of both loads stay held. */
async function twoHeldLoads(spec: (typeof EACH_FORM)[number]) {
  const reads = holdReads(MARKETS);
  await open(spec.form);
  await fireEvent.changeText(screen.getByPlaceholderText(spec.name), 'Typed name');
  await openMarketPicker(spec.form);
  await createHeldMarket(reads);
  expect(reads.held).toHaveLength(3);
  const [first, , second] = reads.held;
  return { first, second };
}

describe('criterion 4: the latest read fails and an earlier one fills the picker', () => {
  describe.each(EACH_FORM)('$form.route form', (spec) => {
    it.each(['after', 'before'])('when the first load succeeds %s it', async (when) => {
      const { first, second } = await twoHeldLoads(spec);

      if (when === 'before') await first.finish();
      await second.fail();
      if (when === 'after') await first.finish();

      expect(toastTitles()).toEqual(['Market Created!', FAILED]);
      expect(screen.getByDisplayValue('Typed name')).toBeTruthy();
      await press(spec.trigger);
      expectMarkets({ newmart: false });
    });
  });
});

describe('criterion 5: an earlier load that ends first does not decide the result', () => {
  describe.each(EACH_FORM)('$form.route form', (spec) => {
    it('offers its records at once when it succeeds, then the newer ones', async () => {
      const { first, second } = await twoHeldLoads(spec);
      await press(spec.trigger);

      await first.finish();
      expectMarkets({ newmart: false });
      await second.finish();

      expectMarkets({ newmart: true });
      expect(toastTitles()).toEqual(['Market Created!']);
    });

    it('leaves the picker empty when it fails, then offers the newer ones', async () => {
      const { first, second } = await twoHeldLoads(spec);
      await press(spec.trigger);

      await first.fail();
      expect(screen.getByText('No options available.')).toBeTruthy();
      expect(toastTitles()).toEqual(['Market Created!']);
      await second.finish();

      expectMarkets({ newmart: true });
      expect(toastTitles()).toEqual(['Market Created!']);
    });
  });
});

describe('criterion 6: each picker is judged on its own', () => {
  it('earlier categories fill their picker while the newer markets stay', async () => {
    const reads = holdReads(CATEGORIES);
    await open(FORMS.item);
    await openMarketPicker(FORMS.item);
    await createMarket();
    expect(reads.held).toHaveLength(2);
    const [first, second] = reads.held;
    await press('Select a market...');
    await press('Newmart');

    await first.finish();
    await press('Select a category...');
    expect(screen.getByText('Fridge')).toBeTruthy();
    expect(screen.getByText('Shelf')).toBeTruthy();
    await second.fail();

    expect(toastTitles()).toEqual(['Market Created!', FAILED]);
    expect(screen.getByText('Fridge')).toBeTruthy();
    await press('Shelf');
    // The selected market and the option of its picker.
    await press('Newmart');
    expect(screen.getAllByText('Newmart')).toHaveLength(2);
  });
});
