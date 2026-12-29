/* global jest */
// Renders real screens inside a real drawer, so focus, blur and back behave as in the app.
import { Text } from 'react-native';
import { act, renderRouter } from 'expo-router/testing-library';
import { router, type Href } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

type Routes = Record<string, () => React.ReactElement>;

const LIST_ROUTES = ['shopping-list', 'markets', 'pantry-items', 'categories'];

// Not faked by Jest's timers, which `renderRouter` turns on.
const { setImmediate: realSetImmediate } = jest.requireActual<{
  setImmediate: typeof setImmediate;
}>('timers');

/**
 * Resolves once the app of the previous test is unmounted; until then the exported `router` is
 * still its own. Testing Library 14 with fake timers resolves a `waitFor` that has an async
 * callback while its `act` is still running, and the unmount after that test waits for the `act`.
 */
async function previousAppGone() {
  for (let turn = 0; turn < 1000; turn++) {
    try {
      router.canGoBack();
    } catch {
      // Throws only while no app is mounted.
      return;
    }
    await new Promise<void>((resolve) => realSetImmediate(resolve));
  }
  throw new Error('The app of the previous render is still mounted');
}

/** Starts on a blank home screen; the list screens are blank unless `routes` replaces them. */
export async function renderApp(routes: Routes) {
  await previousAppGone();
  jest.spyOn(Toast, 'show');
  const blank = () => <Text>Blank screen</Text>;
  const stubs = Object.fromEntries(LIST_ROUTES.map((name) => [`${name}/index`, blank]));
  const screens: Routes = { index: blank, ...stubs, ...routes };
  // Expo Router shows only the screens its layout declares.
  const layout = () => (
    <Drawer>
      {Object.keys(screens).map((name) => (
        <Drawer.Screen key={name} name={name} />
      ))}
    </Drawer>
  );
  return renderRouter({ _layout: layout, ...screens });
}

export async function visit(href: string) {
  // The router's fake timers freeze Date.now(), which the app uses for keys and ids.
  jest.advanceTimersByTime(1);
  await act(async () => router.navigate(href as Href));
}

export async function seed(key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function stored(key: string) {
  return JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
}
