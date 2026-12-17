import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { VehicleView } from '@/data/garage/types';
import { Chip } from '@/ui/chip';
import { useInSheet } from '@/ui/form';

/** Which car a form is for, one tap each. Draws nothing with a single car. */
export function CarChips({ vehicles, value, onChange, testID }: { vehicles: readonly VehicleView[]; value: string; onChange: (id: string) => void; testID: string }) {
  const { t } = useTranslation();
  const inSheet = useInSheet();
  if (vehicles.length < 2) return null;
  // Two cars of the same model are told apart by their year.
  const label = (v: VehicleView) => (vehicles.filter((o) => o.model === v.model).length > 1 ? `${v.model} ${v.year}` : v.model);
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={t('serviceForm.vehicle')} style={styles.chips}>
      {vehicles.map((v) => (
        <Chip key={v.id} testID={`${testID}-${v.id}`} radio onCard={inSheet} label={label(v)} selected={v.id === value} onPress={() => onChange(v.id)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
