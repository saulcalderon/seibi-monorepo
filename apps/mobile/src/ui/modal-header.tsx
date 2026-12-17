import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Text } from './text';

/** The bar of a full modal form: «Cancelar» on the left, its name in the middle. */
export function ModalHeader({ title, onClose, testID }: { title: string; onClose: () => void; testID?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        <Pressable testID={testID ? `${testID}-close` : undefined} accessibilityRole="button" onPress={onClose} style={styles.close}>
          <Text numberOfLines={1}>{t('common.cancel')}</Text>
        </Pressable>
      </View>
      <Text testID={testID ? `${testID}-title` : undefined} weight={600} heading align="center" style={styles.title}>
        {title}
      </Text>
      <View style={styles.side} />
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: theme.size.target,
    // iOS presents a modal as a card under the status bar; Android's fills the screen.
    paddingTop: process.env.EXPO_OS === 'ios' ? theme.space[3] : rt.insets.top + theme.space[1],
    paddingHorizontal: theme.space[5],
  },
  side: {
    flex: 1,
  },
  close: {
    alignSelf: 'flex-start',
    minHeight: theme.size.target,
    justifyContent: 'center',
  },
  title: {
    flexShrink: 1,
  },
}));
