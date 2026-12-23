import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import Toast from 'react-native-toast-message';

/**
 * The options of a form's two pickers, read on each focus and by `reload`. Each is read on its
 * own: one that fails keeps the options it had, and an error toast is shown while the form is
 * focused. Both reads must keep their identity between renders.
 */
export default function usePickerOptions<A, B>(
  readFirst: () => Promise<A[]>,
  readSecond: () => Promise<B[]>
) {
  const [first, setFirst] = useState<A[]>([]);
  const [second, setSecond] = useState<B[]>([]);
  const isFocused = useRef(false);

  const reload = useCallback(async () => {
    // The services log what failed.
    const loaded = await Promise.all([
      readFirst().then(
        (options) => (setFirst(options), true),
        () => false
      ),
      readSecond().then(
        (options) => (setSecond(options), true),
        () => false
      ),
    ]);

    if (loaded.includes(false) && isFocused.current) {
      Toast.show({ type: 'customError', text1: 'Could not load some options.' });
    }
  }, [readFirst, readSecond]);

  useFocusEffect(
    useCallback(() => {
      isFocused.current = true;
      reload();

      return () => {
        isFocused.current = false;
      };
    }, [reload])
  );

  return { first, second, reload };
}
