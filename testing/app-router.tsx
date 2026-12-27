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

/** Starts on a blank home screen; the list screens are blank unless `routes` replaces them. */
export async function renderApp(routes: Routes) {
  jest.spyOn(Toast, 'show');
  const blank = () => <Text>Blank screen</Text>;
  const stubs = Object.fromEntries(LIST_ROUTES.map((name) => [`${name}/index`, blank]));
  return renderRouter({ _layout: () => <Drawer />, index: blank, ...stubs, ...routes });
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
