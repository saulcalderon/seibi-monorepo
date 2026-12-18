import { addMonths } from '@seibi/maintenance-engine/days';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { errorMessage, InputError } from '@/data/errors';
import type { ManualReminder, VehicleView } from '@/data/garage/types';
import { useActiveVehicle } from '@/data/preferences/store';
import { useSaveManualReminder } from '@/data/reminder/mutations';
import { dayToDate, formatDay, isoDate } from '@/lib/format';
import { Button } from '@/ui/button';
import { Chip } from '@/ui/chip';
import { Toggle } from '@/ui/controls';
import { DateTile } from '@/ui/date-tile';
import { FormLayout } from '@/ui/form';
import { DateControl } from '@/ui/native-controls';
import { SheetHeader } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { notify } from '@/ui/toast';
import { useUnsavedGuard } from '@/ui/use-unsaved-guard';
import { CarChips } from '@/vehicle/car-chips';

import { SheetError, SheetMessage, WithGarage } from './sheet-parts';

/** What people most often write here: the papers that expire once a year. */
const IDEAS = ['insurance', 'card', 'warranty'] as const;

/**
 * «Nuevo aviso» (`/new-reminder?vehicleId=`): something with a date that is
 * not maintenance (the insurance, the circulation card), once or every year.
 * `reminderId` edits one.
 */
export function ManualReminderSheet({ vehicleId, reminderId }: { vehicleId?: string; reminderId?: string }) {
  const { t } = useTranslation();
  return (
    <WithGarage testID="new-reminder">
      {({ vehicles }) => {
        const existing = reminderId ? vehicles.flatMap((v) => v.openManualReminders.map((reminder) => ({ reminder, vehicle: v }))).find((r) => r.reminder.id === reminderId) : undefined;
        if (vehicles.length === 0 || (reminderId && !existing)) {
          return (
            <SheetMessage testID="new-reminder-empty">
              <Text tone="muted">{t(vehicles.length === 0 ? 'reminders.empty.body' : 'reminders.detail.gone')}</Text>
            </SheetMessage>
          );
        }
        return <ManualReminderBody vehicles={vehicles} vehicleId={existing?.vehicle.id ?? vehicleId} existing={existing?.reminder} />;
      }}
    </WithGarage>
  );
}

function ManualReminderBody({ vehicles, vehicleId, existing }: { vehicles: VehicleView[]; vehicleId?: string; existing?: ManualReminder }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const { active } = useActiveVehicle(vehicles);
  const save = useSaveManualReminder();
  const [start] = useState(() => ({
    vehicleId: vehicles.find((v) => v.id === vehicleId)?.id ?? active?.id ?? vehicles[0].id,
    title: existing?.title ?? '',
    dueOn: existing?.dueOn ?? addMonths(isoDate(), 1),
    yearly: existing?.repeatsYearly ?? true,
  }));
  const [chosen, setChosen] = useState(start.vehicleId);
  const [title, setTitle] = useState(start.title);
  const [dueOn, setDueOn] = useState(start.dueOn);
  const [yearly, setYearly] = useState(start.yearly);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const { leave } = useUnsavedGuard(title.trim() !== start.title || dueOn !== start.dueOn || yearly !== start.yearly || chosen !== start.vehicleId, {
    title: t('reminders.form.discard.title'),
    message: t('reminders.form.discard.body'),
    confirmLabel: t('reminders.form.discard.confirm'),
    cancelLabel: t('reminders.form.discard.cancel'),
  });

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({ id: existing?.id, vehicleId: chosen, title, dueOn, notes: existing?.notes ?? null, repeatsYearly: yearly });
      notify.success(t('reminders.form.saved'), t('reminders.form.savedFor', { day: formatDay(dueOn, 'long') }));
      leave();
    } catch (e) {
      setError({ field: e instanceof InputError ? e.field : 'form', message: errorMessage(e, t) });
    }
  };

  return (
    <FormLayout
      testID="new-reminder-sheet"
      divider={false}
      footer={
        <>
          {error && error.field !== 'title' ? <SheetError testID="new-reminder-error" message={error.message} /> : null}
          <Button testID="new-reminder-save" block size="lg" label={t('reminders.form.save')} loading={save.isPending} onPress={() => void submit()} />
        </>
      }
    >
      <SheetHeader testID="new-reminder" title={t(existing ? 'reminders.form.titleEdit' : 'reminders.form.title')} onClose={() => router.back()} />
      <View style={styles.what}>
        <Text step="subhead" weight={500} tone="muted">
          {t('reminders.form.what')}
        </Text>
        <TextInput
          testID="new-reminder-what"
          accessibilityLabel={t('reminders.form.what')}
          placeholder={t('reminders.form.placeholder')}
          placeholderTextColor={theme.colors.subtle}
          selectionColor={theme.colors.accent}
          cursorColor={theme.colors.accent}
          value={title}
          onChangeText={(text) => {
            setTitle(text);
            setError(null);
          }}
          autoCapitalize="sentences"
          returnKeyType="done"
          submitBehavior="blurAndSubmit"
          multiline
          style={styles.title}
        />
        <View style={styles.line} />
        {error?.field === 'title' ? <SheetError testID="new-reminder-what-error" message={error.message} /> : null}
        {title === '' ? (
          <View style={styles.chips}>
            {IDEAS.map((idea) => (
              <Chip key={idea} onCard testID={`new-reminder-idea-${idea}`} label={t(`reminders.form.ideas.${idea}`)} onPress={() => setTitle(t(`reminders.form.ideas.${idea}`))} />
            ))}
          </View>
        ) : null}
      </View>
      <CarChips testID="new-reminder-vehicle" vehicles={vehicles} value={chosen} onChange={setChosen} />
      <View style={styles.row}>
        <DateTile day={dueOn} top="month" />
        <View style={styles.when}>
          <Text step="subhead" weight={500} tone="muted">
            {t('reminders.form.date')}
          </Text>
          <DateControl testID="new-reminder-date" label={t('reminders.form.date')} value={dayToDate(dueOn)} onChange={(date) => setDueOn(isoDate(date))} />
        </View>
      </View>
      <View style={styles.toggle}>
        <Toggle testID="new-reminder-yearly" label={t('reminders.form.yearly')} value={yearly} onChange={setYearly} />
      </View>
    </FormLayout>
  );
}

const styles = StyleSheet.create((theme) => ({
  what: {
    gap: theme.space[1],
  },
  title: {
    padding: 0,
    minHeight: theme.size.target,
    fontFamily: theme.fonts.display,
    fontSize: theme.type.title1.fontSize,
    letterSpacing: theme.type.title1.letterSpacing,
    color: theme.colors.ink,
  },
  line: {
    height: theme.size.border.thin,
    backgroundColor: theme.colors.line,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
    paddingTop: theme.space[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
    padding: theme.space[2.5],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface3,
  },
  when: {
    flex: 1,
    gap: theme.space[1],
    alignItems: process.env.EXPO_OS === 'ios' ? 'flex-start' : 'stretch',
  },
  toggle: {
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface3,
  },
}));
