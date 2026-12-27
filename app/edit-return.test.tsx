// Brief fix-stale-edit-forms, criterion 2 and the "leave and return" edge cases.
import { fireEvent, screen } from 'expo-router/testing-library';

import { renderApp, seed, stored, visit } from 'testing/app-router';
import { EDIT_SCREENS, press, routeOf, seedAll } from 'testing/edit-screens';

describe.each(EDIT_SCREENS)('edit $screenName screen on return', (spec) => {
  const { route, key, record, changed, earlier, later } = spec;
  const path = `/${route}/${record.id}`;

  beforeEach(async () => {
    await seedAll();
    await renderApp({ [routeOf(spec)]: spec.Screen });
    await visit(path);
    await screen.findByDisplayValue(earlier.values[0]);
  });

  const leaveAndReturn = async () => {
    await visit(`/${route}`);
    await visit(path);
  };

  it('criterion 2: returning shows the stored record and updating leaves it as it is', async () => {
    await fireEvent.changeText(screen.getByDisplayValue(earlier.values[0]), 'Typed, not saved');
    await visit(`/${route}`);
    await seed(key, [changed]);

    await visit(path);

    for (const value of later.values) expect(screen.getByDisplayValue(value)).toBeTruthy();
    for (const text of later.texts) expect(await screen.findByText(text)).toBeTruthy();
    for (const value of ['Typed, not saved', ...earlier.values]) {
      expect(screen.queryByDisplayValue(value)).toBeNull();
    }
    for (const text of earlier.texts) expect(screen.queryByText(text)).toBeNull();
    await press(spec.update);
    expect(await stored(key)).toEqual([changed]);
  });

  it('shows the same stored values when nothing changed', async () => {
    await leaveAndReturn();

    for (const value of earlier.values) expect(screen.getByDisplayValue(value)).toBeTruthy();
    for (const text of earlier.texts) expect(await screen.findByText(text)).toBeTruthy();
  });

  it('shows the saved record when returning right after a save', async () => {
    await fireEvent.changeText(screen.getByDisplayValue(earlier.values[0]), 'Saved name');
    await press(spec.update);

    await visit(path);

    expect(screen.getByDisplayValue('Saved name')).toBeTruthy();
    expect(screen.queryByDisplayValue(earlier.values[0])).toBeNull();
  });

  it('has the delete dialog closed after leaving and returning', async () => {
    await press('Delete');
    expect(screen.getByText(spec.deleteTitle)).toBeTruthy();

    await leaveAndReturn();

    expect(screen.queryByText(spec.deleteTitle)).toBeNull();
  });
});

describe('edit screens on return, screen specifics', () => {
  const [list, market, item] = EDIT_SCREENS;

  it.each([
    { spec: list, open: 'Add Items', title: /Search items/ },
    { spec: item, open: /Fridge/, title: /Register New Category/ },
  ])('has the $spec.screenName picker closed after returning', async ({ spec, open, title }) => {
    await seedAll();
    await renderApp({ [routeOf(spec)]: spec.Screen });
    const path = `/${spec.route}/${spec.record.id}`;
    await visit(path);
    await screen.findByDisplayValue(spec.earlier.values[0]);
    await press(open);
    const inPicker = () => screen.queryByText(title) ?? screen.queryByPlaceholderText(title);
    expect(inPicker()).toBeTruthy();

    await visit(`/${spec.route}`);
    await visit(path);

    expect(inPicker()).toBeNull();
  });

  it('shows a market without the blank aisle rows its save dropped', async () => {
    await seedAll();
    await renderApp({ [routeOf(market)]: market.Screen });
    await visit('/markets/m1');
    await screen.findByDisplayValue('Corner');
    await press('Add aisle');
    await press('Update Market');

    await visit('/markets/m1');

    const rows = screen.getAllByPlaceholderText('Ex: Beverages, Cleaning...');
    expect(rows.map((row) => row.props.value)).toEqual(['Dairy']);
  });
});
