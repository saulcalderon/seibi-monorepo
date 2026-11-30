import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useProfile, useUpdateProfile } from '@/data/profile/queries';
import { usePushControls, usePushPermission } from '@/push/hooks';
import { showPushCard } from '@/push/push-logic';
import { Button } from '@/ui/button';
import { Card, IconTile } from '@/ui/card';
import { Text } from '@/ui/text';
import { notify } from '@/ui/toast';

/**
 * «Recibe los avisos en tu teléfono», the PWA's PushBanner. «Activar» shows
 * the system prompt (the only place besides Perfil's switch that does) and
 * registers this phone (SEI-47). As in the PWA it shows only while the
 * prompt can still appear, and never once the person turned notifications
 * off (`profiles.notifications_enabled`).
 */
export function PushCard() {
  const { t } = useTranslation();
  const profile = useProfile();
  const permission = usePushPermission();
  const controls = usePushControls();
  const update = useUpdateProfile();
  const [busy, setBusy] = useState(false);
  if (!showPushCard(permission.data, profile.data?.notificationsEnabled)) return null;

  async function enable() {
    setBusy(true);
    try {
      if (await controls.enable()) {
        update.mutate({ notificationsEnabled: true });
        notify.success(t('push.enabled'));
      }
    } catch {
      notify.error(t('push.enableFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card} testID="avisos-push">
      <IconTile icon="remindersOn" />
      <View style={styles.text}>
        <Text step="subhead" weight={700}>
          {t('reminders.push.title')}
        </Text>
        <Text step="footnote" tone="muted">
          {t('reminders.push.body')}
        </Text>
      </View>
      <Button
        testID="avisos-push-enable"
        size="sm"
        variant="secondary"
        label={t('reminders.push.action')}
        loading={busy}
        onPress={enable}
      />
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    padding: theme.space[4],
  },
  text: {
    flex: 1,
    gap: theme.space[0.5],
  },
}));
