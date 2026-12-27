// Finds what has no text, role or label. Only the native elements are read, because Testing
// Library 14 does not show React components or take lookups by their type or props.
import { screen, within } from 'expo-router/testing-library';
import { Feather } from '@expo/vector-icons';

/** What both versions of the library give for a native element. */
interface Element {
  type: unknown;
  parent: Element | null;
  children: (Element | string)[];
}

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

function nativeElements(element: Element, type: string): Element[] {
  const own = element.type === type ? [element] : [];
  const inside = element.children.flatMap((child) =>
    typeof child === 'string' ? [] : nativeElements(child, type)
  );
  return [...own, ...inside];
}

/** The loading indicator on any mounted screen, or `null`. Throws if there are several. */
export function queryLoadingIndicator() {
  let top: Element = screen.root;
  while (top.parent) top = top.parent;
  const found = nativeElements(top, 'ActivityIndicator');
  if (found.length > 1) throw new Error(`Found ${found.length} loading indicators`);
  return found[0] ?? null;
}

/** As `queryLoadingIndicator`, but throws if there is none. */
export function getLoadingIndicator() {
  const found = queryLoadingIndicator();
  if (!found) throw new Error('Found no loading indicator');
  return found;
}
