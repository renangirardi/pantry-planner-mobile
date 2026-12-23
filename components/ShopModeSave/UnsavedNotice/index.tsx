import React from 'react';
import { View, Text } from 'react-native';

interface UnsavedNoticeProps {
  visible: boolean;
}

export default function UnsavedNotice({ visible }: UnsavedNoticeProps) {
  // The live region stays mounted: Android announces what changes inside it. `collapsable` keeps
  // it a native view: a live region alone does not, and a flattened view announces nothing.
  return (
    <View accessibilityLiveRegion="polite" collapsable={false}>
      {visible && (
        <View className="border-t border-zinc-800 bg-zinc-900 px-4 py-2">
          <Text accessibilityRole="alert" className="text-center text-sm text-amber-400">
            Not saved yet. Your next change will try again.
          </Text>
        </View>
      )}
    </View>
  );
}
