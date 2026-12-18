import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, type ButtonProps } from './button';
import { Card } from './card';
import { Icon, type IconName } from './icon';
import { Text } from './text';

type Action = Pick<ButtonProps, 'label' | 'onPress' | 'testID' | 'loading'>;

/**
 * A card that says what goes here, or what went wrong, and what to do about
 * it: one main action and, at most, one quiet one. `secondary` alone is for
 * a place that can wait.
 */
export function EmptyCard({
  icon,
  title,
  body,
  action,
  secondary,
  alert = false,
  testID,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: Action;
  secondary?: Action;
  /** Something failed: it is read out when it appears. */
  alert?: boolean;
  testID?: string;
}) {
  return (
    <Card testID={testID} style={styles.card} accessibilityRole={alert ? 'alert' : undefined} accessibilityLiveRegion={alert ? 'polite' : undefined}>
      <View style={styles.tile}>
        <Icon name={icon} size="xl" tone="accent" fixed />
      </View>
      <View style={styles.words}>
        <Text testID={testID ? `${testID}-title` : undefined} step="title2" family="display" align="center" heading>
          {title}
        </Text>
        <Text tone="muted" align="center">
          {body}
        </Text>
      </View>
      {action || secondary ? (
        <View style={styles.actions}>
          {action ? <Button size="lg" block {...action} /> : null}
          {secondary ? <Button size="lg" variant="tonal" block {...secondary} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    alignItems: 'center',
    gap: theme.space[4],
    paddingHorizontal: theme.space[5],
    paddingTop: theme.space[6],
    paddingBottom: theme.space[5],
  },
  tile: {
    width: theme.size.tile.lg,
    height: theme.size.tile.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['2xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.accentSoft,
  },
  words: {
    alignItems: 'center',
    gap: theme.space[1],
  },
  actions: {
    alignSelf: 'stretch',
    gap: theme.space[2],
  },
}));
