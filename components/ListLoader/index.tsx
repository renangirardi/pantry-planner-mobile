import { ReactNode, useCallback, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

interface Props<T extends object> {
  /** Must keep its identity between renders, or the list is read again on each one. */
  read: (query: string) => Promise<T>;
  noun: 'shopping lists' | 'markets' | 'items' | 'categories';
  loadingText: string;
  color: string;
  children: (records: T) => ReactNode;
}

/**
 * `undefined` while reading; without `records` when the read failed. Only the latest load has
 * any effect, so a late one cannot bring back an old list that could then be saved again.
 */
function useListOnFocus<T extends object>(read: Props<T>['read'], noun: Props<T>['noun']) {
  // A duplicate or delete sets `status`, to have the list read again.
  const { query, status } = useLocalSearchParams();
  const [result, setResult] = useState<{ records?: T }>();

  useFocusEffect(
    useCallback(() => {
      // Cleared on blur, and before a changed search or `status` starts the next load.
      let isLatestVisit = true;

      async function load() {
        setResult(undefined);
        try {
          const records = await read(query ? query.toString() : '');
          if (isLatestVisit) setResult({ records });
        } catch (error) {
          console.error(`Error when loading ${noun}:`, error);
          if (isLatestVisit) setResult({});
        }
      }

      void status;
      load();

      return () => {
        isLatestVisit = false;
      };
    }, [read, noun, query, status])
  );

  return result;
}

/**
 * Shows a loading indicator, `children` for the records, or that they could not be read. The
 * list is read again on each focus and when the search changes.
 */
export default function ListLoader<T extends object>({
  read,
  noun,
  loadingText,
  color,
  children,
}: Props<T>) {
  const result = useListOnFocus(read, noun);

  if (!result) {
    return (
      <View className="items-center justify-center py-10">
        <ActivityIndicator size="large" color={color} />
        <Text className="mt-4 text-zinc-500">{loadingText}</Text>
      </View>
    );
  }

  if (!result.records) {
    return (
      <View className="items-center justify-center py-10">
        <Text className="text-center text-zinc-400">{`Could not load your ${noun}.`}</Text>
        <Text className="mt-2 text-center text-zinc-500">
          Your saved data was not changed. Please try again later.
        </Text>
      </View>
    );
  }

  return <>{children(result.records)}</>;
}
