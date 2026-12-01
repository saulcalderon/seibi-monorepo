import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native-unistyles';

import { Text } from './text';

/**
 * A garage sheet's title (the PWA's Sheet `look="v3"`, PR #54): 26/28 in
 * Archivo 300, tracked `-0.025em`, marked as a heading. It grows with the
 * system text size. The [+] sheet and a Reminder's detail use it.
 */
export function SheetTitle({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <Text testID={testID} weight={300} heading style={styles.title}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create((theme) => ({
  title: {
    flexShrink: 1,
    fontSize: theme.garageType.sheetTitle.fontSize,
    lineHeight: theme.garageType.sheetTitle.lineHeight,
    letterSpacing: theme.garageType.sheetTitle.fontSize * theme.garageType.sheetTitle.tracking,
  },
}));
