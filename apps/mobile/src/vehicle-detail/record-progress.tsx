import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Icon } from '@/ui/icon';
import { usePressed } from '@/ui/press';
import { Text } from '@/ui/text';
import { Track } from '@/ui/track';

/** «Tu ficha está al 60%»: a bar, and the way to fill in the rest. `hint` says why it is worth it. */
export function RecordProgress({ progress, onPress, hint, testID }: { progress: number; onPress: () => void; hint?: string; testID?: string }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  const title = t('record.progress', { percent: progress });
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={t('record.title')} onPress={onPress} style={styles.row} {...pressHandlers}>
      <View style={styles.title}>
        <Text step="headline" weight={600} style={styles.grow}>
          {title}
        </Text>
        <Icon name="forward" size="sm" tone="subtle" />
      </View>
      <Track value={progress / 100} />
      {hint ? (
        <Text step="subhead" tone="muted">
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    gap: theme.space[2],
    paddingVertical: theme.space[2.5],
    variants: {
      pressed: { true: { opacity: theme.opacity.pressed }, false: {} },
    },
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  grow: {
    flex: 1,
  },
}));
