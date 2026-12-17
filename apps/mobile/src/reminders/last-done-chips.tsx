import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import type { VehicleView } from '@/data/garage/types';
import { useGarageMutation } from '@/data/garage/use-garage';
import { rememberTasks } from '@/data/reminder/mutations';
import { isoDate } from '@/lib/format';
import { Chip } from '@/ui/chip';
import { notify } from '@/ui/toast';

import { LAST_DONE, rememberedTask, type LastDoneId } from './last-done-logic';

/** «¿Cuándo fue la última vez?» in four taps. Each answer is saved as it is picked, and can be changed. */
export function LastDoneChips({ vehicle, codes, dontKnow = false, onAnswer }: { vehicle: VehicleView; codes: readonly string[]; dontKnow?: boolean; onAnswer?: () => void }) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<LastDoneId | null>(dontKnow ? 'unknown' : null);
  const remember = useGarageMutation((id: LastDoneId) => rememberTasks(vehicle.id, codes.map((code) => rememberedTask(code, id, vehicle, isoDate()))));
  const answer = async (id: LastDoneId) => {
    const before = chosen;
    setChosen(id);
    try {
      await remember.mutateAsync(id);
      onAnswer?.();
    } catch (e) {
      setChosen(before);
      notify.error(errorMessage(e, t));
    }
  };
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {LAST_DONE.map(({ id }) => (
        <Chip key={id} testID={`last-done-${codes[0]}-${id}`} radio onCard label={t(`lastDone.${id}`)} selected={chosen === id} disabled={remember.isPending && chosen !== id} onPress={() => void answer(id)} />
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
