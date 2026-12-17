import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { IconButton } from './button';
import { Text } from './text';

/** A sheet's title, marked as a heading. It grows with the system text size. */
export function SheetTitle({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <Text testID={testID} step="title2" family="display" heading style={styles.title}>
      {children}
    </Text>
  );
}

/**
 * The top of every sheet: its title, a line under it, and a round ✕. The
 * grabber and the swipe close it too, but a visible way out is clearer, and
 * it is the one VoiceOver finds.
 */
export function SheetHeader({ title, subtitle, onClose, testID }: { title: string; subtitle?: string; onClose: () => void; testID?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <View style={styles.words}>
        <SheetTitle testID={testID}>{title}</SheetTitle>
        {subtitle ? (
          <Text step="subhead" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <IconButton testID={testID ? `${testID}-close` : undefined} icon="close" label={t('common.close')} variant="tonal" onPress={onClose} />
    </View>
  );
}

/**
 * The content of a sheet that is as tall as what it holds
 * (`sheetAllowedDetents: 'fitToContents'`), with the room it needs at its
 * edges. A longer one scrolls with `FormLayout` instead.
 */
export function SheetBody({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={styles.body}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  body: {
    gap: theme.space[4],
    paddingHorizontal: theme.space[5],
    paddingTop: theme.space[5],
    // iOS sizes a fitted sheet above the home indicator already; Android's reaches the screen's edge.
    paddingBottom: (process.env.EXPO_OS === 'ios' ? 0 : rt.insets.bottom) + theme.space[6],
    backgroundColor: theme.colors.surface,
  },
  title: {
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.space[3],
  },
  words: {
    flexShrink: 1,
    gap: theme.space[0.5],
    // The title's first line sits level with the ✕.
    paddingTop: theme.space[2],
  },
}));
