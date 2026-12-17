import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { EmptyState, ErrorState, ListRowSkeleton, SkeletonGroup } from '@/ui/feedback';
import { VehicleForm } from '@/vehicle/vehicle-form';

/** «Editar carro»: the form with the car's values. `?field=plate` opens it on the plate. */
export default function EditVehicleScreen() {
  const { t } = useTranslation();
  const { id, field } = useLocalSearchParams<{ id: string; field?: string }>();
  const garage = useGarage();
  const found = garage.vehicles.find((v) => v.id === id) ?? null;
  // Withdrawing refetches the garage before the form closes: keep showing the car as it was until then.
  const [last, setLast] = useState(found);
  if (found && found !== last) setLast(found);
  const vehicle = found ?? (garage.withdrawn.some((v) => v.id === id) ? last : null);

  if (vehicle) return <VehicleForm vehicle={vehicle} askPlate={field === 'plate'} />;
  return (
    <View style={styles.screen}>
      {garage.isLoading ? (
        <SkeletonGroup>
          <ListRowSkeleton tile={false} />
          <ListRowSkeleton tile={false} />
        </SkeletonGroup>
      ) : garage.isError ? (
        <ErrorState onRetry={garage.refetch} />
      ) : (
        <EmptyState testID="vehicle-form-missing" icon="vehicle" title={t('vehicleDetail.missing.title')} body={t('vehicleDetail.missing.body')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    justifyContent: 'center',
    padding: theme.space[5],
    backgroundColor: theme.colors.bg,
  },
}));
