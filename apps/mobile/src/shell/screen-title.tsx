import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Text } from '@/ui/text';

/** A tab's title, in its content, with one action on the right. */
export function ScreenTitle({ title, action, testID }: { title: string; action?: ReactNode; testID?: string }) {
  return (
    <View style={styles.row}>
      <Text testID={testID} step="largeTitle" family="display" heading style={styles.title}>
        {title}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space[3],
    minHeight: theme.size.target,
    paddingLeft: theme.space[5],
    paddingRight: theme.space[4],
  },
  title: {
    flexShrink: 1,
  },
}));
