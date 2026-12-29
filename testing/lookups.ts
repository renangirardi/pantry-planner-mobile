// Finds what has no text, role or label. Only the native elements are read, because Testing
// Library does not show React components or take lookups by their type or props.
import { screen, within } from 'expo-router/testing-library';
import { Feather } from '@expo/vector-icons';

type Element = NonNullable<typeof screen.root>;

// Blurred screens stay mounted, and a lookup by type or props saw them too.
const EVERYWHERE = { includeHiddenElements: true };

/** A Feather icon is a native text holding its glyph, which shows once its font has loaded. */
const glyphOf = (name: keyof typeof Feather.glyphMap) =>
  String.fromCodePoint(Number(Feather.glyphMap[name]));

/** The only icon of that name on any mounted screen. */
export const getIcon = (name: keyof typeof Feather.glyphMap) =>
  screen.getByText(glyphOf(name), EVERYWHERE);

/** Every icon of that name on any mounted screen, in the order they are rendered. */
export const getAllIcons = (name: keyof typeof Feather.glyphMap) =>
  screen.getAllByText(glyphOf(name), EVERYWHERE);

/** The only icon of that name in the closest ancestor of `element` that has one. */
export function getNearestIcon(element: Element, name: keyof typeof Feather.glyphMap) {
  let around = element.parent!;
  while (within(around).queryAllByText(glyphOf(name), EVERYWHERE).length === 0) {
    around = around.parent!;
  }
  return within(around).getByText(glyphOf(name), EVERYWHERE);
}

/** The loading indicator on any mounted screen, or `null`. Throws if there are several. */
export function queryLoadingIndicator() {
  const found = screen.container.queryAll((element) => element.type === 'ActivityIndicator');
  if (found.length > 1) throw new Error(`Found ${found.length} loading indicators`);
  return found[0] ?? null;
}

/** As `queryLoadingIndicator`, but throws if there is none. */
export function getLoadingIndicator() {
  const found = queryLoadingIndicator();
  if (!found) throw new Error('Found no loading indicator');
  return found;
}

/**
 * Whether the drawer menu is open, as told to its overlay. Jest cannot see the screen behind it
 * being hidden, which Expo Router 58 does with animated props.
 */
export const isMenuOpen = () =>
  screen.container.queryAll((element) => element.props.open === true).length > 0;
