// Brief fix-stale-edit-forms, criterion 3: a focused edit screen neither reloads nor loses input.
import { AppState, type AppStateStatus } from 'react-native';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { renderApp, seed, visit } from 'testing/app-router';
import {
  EDIT_SCREENS,
  everywhere,
  press,
  routeOf,
  seedAll,
  type EditScreen,
} from 'testing/edit-screens';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'created-id' }));

// React Native's Jest mock of AppState never calls a listener, so keep them and call them here.
const listeners: [string, (state: AppStateStatus) => void][] = [];
jest.mocked(AppState.addEventListener).mockImplementation((type, listener) => {
  const entry: (typeof listeners)[number] = [type, listener];
  listeners.push(entry);
  return { remove: () => void listeners.splice(listeners.indexOf(entry), 1) };
});

async function emit(type: string, state: AppStateStatus) {
  await act(async () => {
    AppState.currentState = state;
    for (const [listened, listener] of [...listeners]) if (listened === type) listener(state);
  });
}

/** Opens the record, types a name, and returns a check that it stayed and was not read again. */
async function typeOn(spec: EditScreen) {
  await seedAll();
  await renderApp({ [routeOf(spec)]: spec.Screen });
  await visit(`/${spec.route}/${spec.record.id}`);
  await fireEvent.changeText(await screen.findByDisplayValue(spec.earlier.values[0]), 'Typed name');
  // A read from here on would bring this value in.
  await seed(spec.key, [spec.changed]);
  jest.mocked(AsyncStorage.getItem).mockClear();

  return () => {
    // The open drawer marks the screen behind it as hidden.
    expect(screen.getByDisplayValue('Typed name', everywhere)).toBeTruthy();
    expect(AsyncStorage.getItem).not.toHaveBeenCalledWith(spec.key);
  };
}

describe.each(EDIT_SCREENS)('focused edit $screenName screen', (spec) => {
  it('criterion 3: keeps the typed name through background and return', async () => {
    const expectUntouched = await typeOn(spec);
    const heard = jest.fn();
    AppState.addEventListener('change', heard);

    await emit('blur', 'active');
    await emit('change', 'inactive');
    await emit('change', 'background');
    await emit('change', 'active');
    await emit('focus', 'active');

    expect(heard.mock.calls.flat()).toEqual(['inactive', 'background', 'active']);
    expectUntouched();
  });

  it('keeps the typed name while the delete dialog opens and closes', async () => {
    const expectUntouched = await typeOn(spec);

    await press('Delete');
    await press('Cancel');

    expectUntouched();
  });

  it('keeps the typed name while the drawer menu is open', async () => {
    const expectUntouched = await typeOn(spec);

    await act(async () => fireEvent.press(screen.getByLabelText('Show navigation menu')));
    // Proves the menu opened: the screen is now behind it.
    expect(screen.queryByDisplayValue('Typed name')).toBeNull();

    expectUntouched();
  });
});

const [list, , item] = EDIT_SCREENS;

describe('criterion 3: a market created in the shortcut window', () => {
  const createMarket = async () => {
    await press('Register New Market');
    await fireEvent.changeText(
      await screen.findByPlaceholderText('Ex: Supermarket Zaffari'),
      'New shop'
    );
    await press('Create Market');
  };

  it('can be selected on the list screen, with the typed name kept', async () => {
    const expectUntouched = await typeOn(list);

    await press('Corner');
    await createMarket();
    await press('Corner');
    await press('New shop');

    expect(screen.getByText('New shop')).toBeTruthy();
    expect(screen.queryByText('Corner')).toBeNull();
    expectUntouched();
  });

  it('can be selected on the item screen, with the typed name kept', async () => {
    const expectUntouched = await typeOn(item);

    await press('Corner');
    await createMarket();
    await press('Corner');
    await press('New shop');

    expect(screen.getByText('New shop')).toBeTruthy();
    expect(screen.queryByText('Corner')).toBeNull();
    expectUntouched();
  });
});
