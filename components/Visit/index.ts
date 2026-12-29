import { useEffect, useRef } from 'react';
import { useNavigation, useRouter } from 'expo-router';

type Router = ReturnType<typeof useRouter>;

/** What an action may still do when it ends. */
type Visit = Pick<Router, 'replace' | 'back' | 'push' | 'setParams'> & {
  /** False once the component is gone: for a form in a shortcut window, that window was closed. */
  isOpen: () => boolean;
};

/**
 * An action belongs to the visit in which its button was pressed. `inVisit` wraps the handler of
 * that button: once the screen has stopped being the one in view, even if the user came back, the
 * handler's `visit` no longer navigates. A button pressed when the screen is already out of view, in
 * a menu still open over another screen, gives a `visit` that never navigates. `router` is for what
 * happens at the press itself.
 */
export default function useVisit() {
  const router = useRouter();
  // The screen's own, so it outlives a list that a search replaces.
  const navigation = useNavigation();
  const isMounted = useRef(false);
  // How many times an action of this component has left the screen.
  const departures = useRef(0);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const inVisit =
    <A extends unknown[]>(action: (visit: Visit, ...args: A) => Promise<void>) =>
    async (...args: A) => {
      const departuresBefore = departures.current;
      let isBlurred = !navigation.isFocused();
      const stopListening = navigation.addListener('blur', () => {
        isBlurred = true;
      });
      const isSameVisit = () => !isBlurred && departures.current === departuresBefore;
      // Counted at once: `blur` only comes with the next render, after another save may end.
      const leave = (move: () => void) => {
        if (!isSameVisit()) return;
        departures.current += 1;
        move();
      };
      const visit: Visit = {
        replace: (...params) => leave(() => router.replace(...params)),
        back: () => leave(() => router.back()),
        push: (...params) => leave(() => router.push(...params)),
        setParams: (...params) => {
          if (isSameVisit()) router.setParams(...params);
        },
        isOpen: () => isMounted.current,
      };

      try {
        await action(visit, ...args);
      } finally {
        stopListening();
      }
    };

  return { router, inVisit };
}
