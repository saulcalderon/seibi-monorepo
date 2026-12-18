import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Icon, type IconName } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

/**
 * One answer to a question: an icon, its words, and a mark that fills when
 * it is chosen, with the whole row turning black. `multiple` when several
 * can be on at once.
 */
export function Option({
  icon,
  title,
  body,
  selected,
  multiple = false,
  onPress,
  testID,
}: {
  icon: IconName;
  title: string;
  body?: string;
  selected: boolean;
  multiple?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ selected });
  return (
    <Pressable
      testID={testID}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={[title, body].filter(Boolean).join('. ')}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      {...pressHandlers}
    >
      <PressScale pressed={pressed}>
        <View style={styles.option}>
          <View style={styles.tile}>
            <Icon name={icon} size="nav" tone={selected ? 'onInverse' : 'ink'} fixed />
          </View>
          <View style={styles.words}>
            <Text step="headline" weight={600} tone={selected ? 'onInverse' : 'ink'}>
              {title}
            </Text>
            {body ? (
              <Text step="subhead" tone={selected ? 'onInverseMuted' : 'muted'}>
                {body}
              </Text>
            ) : null}
          </View>
          <View style={styles.mark}>{selected ? <Icon name="check" size="xs" tone="ink" fixed /> : null}</View>
        </View>
      </PressScale>
    </Pressable>
  );
}

/** The answers to one question, said as a group with its name. */
export function OptionGroup({ label, multiple = false, children, testID }: { label: string; multiple?: boolean; children: ReactNode; testID?: string }) {
  return (
    <View accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={label} style={styles.group} testID={testID}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  group: {
    gap: theme.space[2.5],
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
    minHeight: theme.size.row,
    paddingLeft: theme.space[2],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[2],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    boxShadow: theme.shadow.card,
    variants: {
      selected: {
        true: { backgroundColor: theme.colors.inverse },
        false: { backgroundColor: theme.colors.surface },
      },
    },
  },
  tile: {
    width: theme.size.tile.md,
    height: theme.size.tile.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.xl,
    borderCurve: 'continuous',
    variants: {
      selected: {
        true: { backgroundColor: theme.colors.onInverseSoft },
        false: { backgroundColor: theme.colors.surface3 },
      },
    },
  },
  words: {
    flex: 1,
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    width: theme.size.icon.xl,
    height: theme.size.icon.xl,
    borderRadius: theme.radius.pill,
    borderWidth: theme.size.border.focus,
    variants: {
      selected: {
        true: { backgroundColor: theme.colors.onInverse, borderColor: theme.colors.onInverse },
        false: { backgroundColor: theme.colors.surface, borderColor: theme.colors.unknown },
      },
    },
  },
}));
