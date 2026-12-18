import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { formatDistance } from '@/lib/format';
import { SheetBody, SheetHeader } from '@/ui/sheet';
import { SheetRow } from '@/ui/sheet-row';
import { Text } from '@/ui/text';

/**
 * The sheet the [+] opens: what can be recorded or planned for the active
 * Vehicle, which its title names, and «Agregar carro» apart. Before there is
 * a Vehicle only that one shows.
 *
 * Picking one swaps this sheet for its own (`router.replace`): on iOS
 * react-native-screens presents the next one once this one has left.
 */
export default function ActionsSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const { active } = useActiveVehicle(useGarage().vehicles);
  const go = (href: Href) => () => router.replace(href);
  const params = active ? { vehicleId: active.id } : undefined;
  return (
    <SheetBody testID="actions-sheet">
      <SheetHeader title={active?.model ?? t('actions.title')} onClose={() => router.back()} testID="actions" />
      {active ? (
        <View style={styles.rows}>
          <SheetRow testID="action-record-service" icon="service" title={t('actions.service.title')} subtitle={t('actions.service.body')} onPress={go({ pathname: '/record-service', params })} />
          <SheetRow
            testID="action-update-mileage"
            icon="mileage"
            title={t('actions.mileage.title')}
            subtitle={active.odometer == null ? t('actions.mileage.none') : t('actions.mileage.now', { reading: formatDistance(active.odometer, active.measure) })}
            onPress={go({ pathname: '/update-mileage', params })}
          />
          <SheetRow testID="action-schedule-appointment" icon="calendar" title={t('actions.appointment.title')} onPress={go({ pathname: '/schedule-appointment', params })} />
          <SheetRow testID="action-new-reminder" icon="reminders" title={t('actions.reminder.title')} onPress={go({ pathname: '/new-reminder', params })} />
        </View>
      ) : null}
      <View style={styles.rows}>
        {active ? (
          <Text step="subhead" weight={500} tone="muted" style={styles.general}>
            {t('actions.general')}
          </Text>
        ) : null}
        <SheetRow testID="action-add-vehicle" icon="vehicle" title={t('actions.vehicle.title')} onPress={go('/vehicle/new')} />
      </View>
    </SheetBody>
  );
}

const styles = StyleSheet.create((theme) => ({
  rows: {
    gap: theme.space[2],
  },
  general: {
    paddingHorizontal: theme.space[1],
  },
}));
