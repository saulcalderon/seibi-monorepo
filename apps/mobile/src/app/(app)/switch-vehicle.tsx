import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { formatDistance, vehicleName } from '@/lib/format';
import { Icon } from '@/ui/icon';
import { SheetBody, SheetHeader } from '@/ui/sheet';
import { SheetRow } from '@/ui/sheet-row';
import { CarImage } from '@/vehicle/car-image';
import { CarStatus } from '@/vehicle/car-status';

const CAR = 88;

/** «Tus autos», from Inicio's «Cambiar auto»: the one picked becomes the active Vehicle everywhere. */
export default function SwitchVehicleSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const { vehicles } = useGarage();
  const { active, select } = useActiveVehicle(vehicles);
  return (
    <SheetBody testID="switch-sheet">
      <SheetHeader title={t('home.switch.sheet')} onClose={() => router.back()} testID="switch" />
      <View style={styles.rows} accessibilityRole="radiogroup">
        {vehicles.map((vehicle, i) => {
          const on = vehicle.id === active?.id;
          return (
            <SheetRow
              key={vehicle.id}
              testID={`switch-vehicle-${i}`}
              selected={on}
              leading={<CarImage vehicle={vehicle} width={CAR} decorative />}
              title={vehicleName(vehicle)}
              subtitle={[vehicle.year, vehicle.odometer == null ? null : formatDistance(vehicle.odometer, vehicle.measure)].filter(Boolean).join(' · ')}
              trailing={
                on ? (
                  <View style={styles.check}>
                    <Icon name="check" size="sm" tone="onInverse" fixed />
                  </View>
                ) : null
              }
              onPress={() => {
                select(vehicle.id);
                router.back();
              }}
            >
              <CarStatus vehicle={vehicle} />
            </SheetRow>
          );
        })}
      </View>
    </SheetBody>
  );
}

const styles = StyleSheet.create((theme) => ({
  rows: {
    gap: theme.space[2],
  },
  check: {
    width: theme.size.badge,
    height: theme.size.badge,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.inverse,
  },
}));
