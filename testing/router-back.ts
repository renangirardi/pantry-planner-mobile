/* global jest */
// For tests that count the app's calls to `router.back`. `useRouter()` of Expo Router 58 gives
// each component a router of its own, so a spy on the exported `router` no longer sees them. A
// test file uses this with
// `jest.mock('expo-router', () => jest.requireActual('testing/router-back').expoRouter);`
import { useMemo } from 'react';

const actual = jest.requireActual<typeof import('expo-router')>('expo-router');

/** The real router of the component, with `back` sent through the exported `router.back`. */
function useRouter() {
  const own = actual.useRouter();
  // Keeps the identity of the real one, which loads depend on.
  return useMemo(() => ({ ...own, back: () => actual.router.back() }), [own]);
}

export const expoRouter = { ...actual, useRouter };
