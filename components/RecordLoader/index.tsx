import { ReactNode, useCallback, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';

type Props<T> = {
  read: (id: string) => Promise<T | undefined>;
  loadingText?: string;
  notFoundText: string;
  errorText: string;
  children: (record: T) => ReactNode;
};

/** The route's record, read again on each focus. `undefined` until this visit's read ends. */
function useRecordOnFocus<T>(read: Props<T>['read'], errorText: string) {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  // `undefined` while this visit's read has not finished.
  const [result, setResult] = useState<{ record?: T }>();

  useFocusEffect(
    useCallback(() => {
      let isLatestVisit = true;

      async function load() {
        if (!id) return;

        try {
          const record = await read(Array.isArray(id) ? id[0] : id);
          if (isLatestVisit) setResult({ record });
        } catch (error) {
          console.error(error);
          if (!isLatestVisit) return;
          setResult({});
          Toast.show({ type: 'customError', text1: 'Error', text2: errorText });
          router.back();
        }
      }

      load();

      return () => {
        isLatestVisit = false;
        setResult(undefined);
      };
    }, [id, read, errorText, router])
  );

  return result;
}

/**
 * Shows a loading indicator, "not found" or `children` for the route's record. `children` is
 * unmounted when the screen loses focus, so a form never keeps an old copy of the record.
 */
export default function RecordLoader<T>({
  read,
  loadingText,
  notFoundText,
  errorText,
  children,
}: Props<T>) {
  const result = useRecordOnFocus(read, errorText);

  if (!result) {
    return (
      <View className="h-60 items-center justify-center">
        <ActivityIndicator size="large" color="#16a34a" />
        {loadingText && <Text className="mt-4 text-zinc-500">{loadingText}</Text>}
      </View>
    );
  }

  if (!result.record) {
    return (
      <View className="h-40 items-center justify-center">
        <Text className="text-red-500">{notFoundText}</Text>
      </View>
    );
  }

  return children(result.record);
}
