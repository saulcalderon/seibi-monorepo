import { addDays } from '@seibi/maintenance-engine/days';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { Appointment } from '@/data/garage/types';
import { useProfile } from '@/data/profile/queries';
import { dayToDate, formatWeekday, isoDate } from '@/lib/format';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { DateTile } from '@/ui/date-tile';
import { Text } from '@/ui/text';

/** A coming Appointment: its day, its Shop, when the notification goes out, and «Cambiar». */
export function AppointmentCard({ appointment, title, onChange, testID }: { appointment: Appointment; title?: string; onChange: () => void; testID?: string }) {
  const { t } = useTranslation();
  const profile = useProfile().data;
  const day = `${formatWeekday(appointment.scheduledOn, 'long')} ${dayToDate(appointment.scheduledOn).getDate()}`;
  const before = addDays(appointment.scheduledOn, -1);
  const told = profile?.notificationsEnabled && profile.notifyAppointments && before >= isoDate();
  return (
    <Card style={styles.card} testID={testID}>
      <DateTile day={appointment.scheduledOn} />
      <View style={styles.words}>
        <Text step="subhead" weight={600} tone="accent">
          {title ?? t('appointments.one')}
        </Text>
        <Text step="headline" weight={600}>
          {[day, appointment.shop].filter(Boolean).join(' · ')}
        </Text>
        {told ? (
          <Text step="subhead" tone="muted">
            {t('appointments.told', { day: formatWeekday(before, 'long').toLowerCase() })}
          </Text>
        ) : null}
      </View>
      <Button testID={testID ? `${testID}-change` : undefined} variant="tonal" label={t('appointments.change')} onPress={onChange} />
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    padding: theme.space[3],
  },
  words: {
    flex: 1,
  },
}));
