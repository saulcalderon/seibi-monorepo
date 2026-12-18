import { Host, Switch } from '@expo/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { IconTile } from './card';
import { Icon, type IconName } from './icon';
import { switchModifiers } from './native-controls';
import { usePressed } from './press';
import { Text } from './text';

/** A line of Perfil: a small tile, what it is, its value on the right, and a chevron when it opens something. */
export function SettingRow({ icon, title, value, onPress, testID }: { icon: IconName; title: string; value?: string; onPress?: () => void; testID?: string }) {
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  const content = (
    <Body icon={icon} title={title}>
      {value ? (
        <Text step="subhead" tone="muted" style={styles.value}>
          {value}
        </Text>
      ) : null}
      {onPress ? <Icon name="forward" size="xs" tone="subtle" /> : null}
    </Body>
  );
  const label = [title, value].filter(Boolean).join(', ');
  return onPress ? (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.row} {...pressHandlers}>
      {content}
    </Pressable>
  ) : (
    <View testID={testID} accessible accessibilityLabel={label} style={styles.row}>
      {content}
    </View>
  );
}

/** The same line with the system's switch. `note` says why it can't be changed. */
export function SettingSwitch({ icon, title, note, value, onChange, disabled = false, testID }: { icon: IconName; title: string; note?: string; value: boolean; onChange: (on: boolean) => void; disabled?: boolean; testID?: string }) {
  const { theme } = useUnistyles();
  styles.useVariants({ pressed: false });
  return (
    <View style={styles.row}>
      <Body icon={icon} title={title} note={note}>
        <Host matchContents ignoreSafeArea="all" seedColor={theme.colors.ok}>
          <Switch value={value} onValueChange={onChange} disabled={disabled} testID={testID} modifiers={switchModifiers(note ? `${title}, ${note}` : title)} />
        </Host>
      </Body>
    </View>
  );
}

function Body({ icon, title, note, children }: { icon: IconName; title: string; note?: string; children: ReactNode }) {
  return (
    <>
      <IconTile icon={icon} size="sm" />
      <View style={styles.words}>
        <Text weight={600}>{title}</Text>
        {note ? (
          <Text step="footnote" tone="muted">
            {note}
          </Text>
        ) : null}
      </View>
      {children}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    minHeight: theme.size.control.lg,
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[2],
    variants: {
      pressed: { true: { backgroundColor: theme.colors.surface2 }, false: {} },
    },
  },
  words: {
    flexGrow: 1,
    flexShrink: 1,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
}));
