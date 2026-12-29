// Brief upgrade-expo-sdk: Expo Router 58 shows only the screens a layout declares, so a route of
// app/ that the real layout forgets cannot be opened. The menu icons keep their colors.
import { StyleSheet, Text } from 'react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Feather } from '@expo/vector-icons';

import Layout from 'app/_layout';
import { visit } from 'testing/app-router';
import { getIcon } from 'testing/lookups';
import { AREA_THEMES } from 'utils/area-themes';

// The project has no Node types, so only what is used of `fs` is declared.
const { readdirSync } = jest.requireActual<{
  readdirSync: (folder: string, options: { recursive: true; encoding: 'utf8' }) => string[];
}>('fs');

/** Every file of app/ that Expo Router turns into a screen, by its route name. */
const ROUTES = readdirSync('app', { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx$/.test(file) && !/(_layout|\.test|\.spec)\.tsx$/.test(file))
  // Windows separates folders with a backslash, and route names use a slash.
  .map((file) => file.replace(/\\/g, '/').replace(/\.tsx$/, ''));

// Jest does not read CSS.
jest.mock('../global.css', () => ({}));

const stubs = Object.fromEntries(
  ROUTES.map((name) => [name, () => <Text>{`Screen ${name}`}</Text>])
);
const hrefOf = (name: string) => `/${name.replace(/(^|\/)index$/, '').replace('[id]', 'x')}`;

// The real layout fills an empty database, and logs it.
beforeEach(() => jest.spyOn(console, 'log').mockImplementation(() => {}));

const open = () => renderRouter({ _layout: Layout, ...stubs });

it.each(ROUTES)('the layout declares %s, so it can be opened', async (name) => {
  await open();

  await visit(hrefOf(name));

  expect(screen.getByText(`Screen ${name}`)).toBeTruthy();
});

it('draws the active menu icon in its area color and the others in white', async () => {
  await open();
  await act(async () => fireEvent.press(screen.getByLabelText('Show navigation menu')));

  const colorOf = (name: keyof typeof Feather.glyphMap) =>
    StyleSheet.flatten(getIcon(name).props.style).color;

  expect(colorOf('home')).toBe(AREA_THEMES.default.hexColor);
  const others = ['shopping-cart', 'shopping-bag', 'map-pin', 'package', 'settings'] as const;
  expect(others.map(colorOf)).toEqual(others.map(() => '#ffffff'));
});
