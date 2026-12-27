import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import Toast from 'react-native-toast-message';

/**
 * One picker's options. A load fills them unless a newer load already has, so an earlier one
 * still counts until then. Resolves to whether the read succeeded.
 */
function useOptions<T>(read: () => Promise<T[]>) {
  const [options, setOptions] = useState<T[]>([]);
  const filledBy = useRef(0);

  const readFor = useCallback(
    (load: number) =>
      // The services log what failed.
      read().then(
        (found) => {
          if (load > filledBy.current) {
            filledBy.current = load;
            setOptions(found);
          }
          return true;
        },
        () => false
      ),
    [read]
  );

  return [options, readFor] as const;
}

/**
 * The options of a form's two pickers, read on each focus and by `reload`. Each is read on its
 * own: one that fails keeps the options it had. Only the latest load shows the error toast, and
 * only while the form is focused. Both reads must keep their identity between renders.
 */
export default function usePickerOptions<A, B>(
  readFirst: () => Promise<A[]>,
  readSecond: () => Promise<B[]>
) {
  const [first, readFirstFor] = useOptions(readFirst);
  const [second, readSecondFor] = useOptions(readSecond);
  const latestLoad = useRef(0);
  const isFocused = useRef(false);

  const reload = useCallback(async () => {
    const load = ++latestLoad.current;
    const loaded = await Promise.all([readFirstFor(load), readSecondFor(load)]);

    if (loaded.includes(false) && load === latestLoad.current && isFocused.current) {
      Toast.show({ type: 'customError', text1: 'Could not load some options.' });
    }
  }, [readFirstFor, readSecondFor]);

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
