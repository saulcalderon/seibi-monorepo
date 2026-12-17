import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { IconTile } from './card';
import { Icon, type IconName } from './icon';
import { PressScale, usePressed } from './press';
import { Text } from './text';

/** One choice on a white sheet: a soft rounded row with a white tile (or a picture), its words and a chevron. */
export function SheetRow({
  icon,
  leading,
  title,
  subtitle,
  children,
  trailing,
  onPress,
  accessibilityLabel,
  selected,
  testID,
}: {
  icon?: IconName;
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  /** Under the subtitle (a car's status). */
  children?: ReactNode;
  /** In place of the chevron. */
  trailing?: ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
  /** In a list where one is chosen. */
  selected?: boolean;
  testID?: string;
}) {
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')}
      onPress={onPress}
      {...pressHandlers}
    >
      <PressScale pressed={pressed}>
        <View style={styles.row}>
          {leading ?? (icon ? <IconTile icon={icon} tone="white" /> : null)}
          <View style={styles.words}>
            <Text step="headline" weight={600}>
              {title}
            </Text>
            {subtitle ? (
              <Text step="subhead" tone="muted">
                {subtitle}
              </Text>
            ) : null}
            {children}
          </View>
          {trailing === undefined ? <Icon name="forward" size="sm" tone="subtle" /> : trailing}
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    minHeight: theme.size.row,
    paddingLeft: theme.space[2.5],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[2],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface3,
  },
  words: {
    flex: 1,
  },
}));
