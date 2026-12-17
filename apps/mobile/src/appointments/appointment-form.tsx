import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useCancelAppointment, useSaveAppointment } from '@/data/appointment/mutations';
import { errorMessage } from '@/data/errors';
import type { Appointment, VehicleView } from '@/data/garage/types';
import { useActiveVehicle } from '@/data/preferences/store';
import { useProfile } from '@/data/profile/queries';
import { taskMap, type MaintenanceTask } from '@/data/task/catalog';
import { dayToDate, formatDay, formatWeekday, isoDate } from '@/lib/format';
import { knowledgeProfile, taskLabel } from '@/lib/knowledge';
import { SheetError, SheetMessage, WithGarage } from '@/reminders/sheet-parts';
import { Button } from '@/ui/button';
import { Chip } from '@/ui/chip';
import { TextField } from '@/ui/fields';
import { FormLayout } from '@/ui/form';
import { Icon } from '@/ui/icon';
import { DateControl } from '@/ui/native-controls';
import { SheetHeader } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { confirm, notify } from '@/ui/toast';
import { useUnsavedGuard } from '@/ui/use-unsaved-guard';
import { CarChips } from '@/vehicle/car-chips';

import { dayChoices, knownShops, sameTasks, taskChoices } from './appointment-logic';

/** How many task chips show before «Ver más». */
const FIRST_TASKS = 5;

/**
 * «Agendar cita» (`/schedule-appointment?vehicleId=&tasks=`): the day the
 * car goes to the Shop, in one tap for the likely days, and the Shop if it
 * is known. Opened from a Reminder it already knows what for; from the [+]
 * it asks. `appointmentId` changes one, or cancels it.
 */
export function AppointmentSheet({ vehicleId, taskCodes, appointmentId }: { vehicleId?: string; taskCodes?: string[]; appointmentId?: string }) {
  const { t } = useTranslation();
  return (
    <WithGarage testID="appointment">
      {({ vehicles, tasks }) => {
        const owner = appointmentId ? vehicles.find((v) => v.appointments.some((a) => a.id === appointmentId)) : undefined;
        if (vehicles.length === 0 || (appointmentId && !owner)) {
          return (
            <SheetMessage testID="appointment-empty">
              <Text tone="muted">{t(vehicles.length === 0 ? 'reminders.empty.body' : 'appointments.gone')}</Text>
            </SheetMessage>
          );
        }
        return <AppointmentBody vehicles={vehicles} tasks={tasks} vehicleId={owner?.id ?? vehicleId} existing={owner?.appointments.find((a) => a.id === appointmentId)} openedWith={taskCodes ?? []} />;
      }}
    </WithGarage>
  );
}

function AppointmentBody({ vehicles, tasks, vehicleId, existing, openedWith }: { vehicles: VehicleView[]; tasks: MaintenanceTask[]; vehicleId?: string; existing?: Appointment; openedWith: string[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { active } = useActiveVehicle(vehicles);
  const profile = useProfile().data;
  const save = useSaveAppointment();
  const cancel = useCancelAppointment();
  const k = knowledgeProfile(profile?.knowledgeLevel);
  const byCode = taskMap(tasks);
  const today = isoDate();
  const days = dayChoices(today);
  const [start] = useState(() => ({
    vehicleId: vehicles.find((v) => v.id === vehicleId)?.id ?? active?.id ?? vehicles[0].id,
    // One whose day went by is being moved: it starts on tomorrow.
    day: existing && existing.scheduledOn >= today ? existing.scheduledOn : days[0],
    codes: (existing?.taskCodes ?? openedWith).filter((code) => byCode.has(code)),
    shop: existing?.shop ?? '',
  }));
  const [chosen, setChosen] = useState(start.vehicleId);
  const [day, setDay] = useState(start.day);
  const [other, setOther] = useState(!days.includes(start.day));
  const [codes, setCodes] = useState(start.codes);
  const [allTasks, setAllTasks] = useState(false);
  const [shop, setShop] = useState(start.shop);
  const [error, setError] = useState<string | null>(null);
  const vehicle = vehicles.find((v) => v.id === chosen) ?? vehicles[0];
  // Opened for something: that is the subtitle, with no question.
  const asksWhat = start.codes.length === 0;
  const label = (code: string) => taskLabel(byCode.get(code), code, k);
  const choices = taskChoices({ reminders: vehicle.reminders, openedWith: [], tasks });
  const shown = allTasks ? choices : choices.filter((code, i) => i < FIRST_TASKS || codes.includes(code));
  const shops = knownShops(vehicles, vehicle.id);

  const dirty = chosen !== start.vehicleId || day !== start.day || !sameTasks(codes, start.codes) || shop.trim() !== start.shop;
  const { leave } = useUnsavedGuard(dirty, {
    title: t('appointments.form.discard.title'),
    message: t('appointments.form.discard.body'),
    confirmLabel: t('appointments.form.discard.confirm'),
    cancelLabel: t('appointments.form.discard.cancel'),
  });

  const pick = (next: string) => {
    setError(null);
    setOther(false);
    setDay(next);
  };
  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({ id: existing?.id, vehicleId: chosen, scheduledOn: day, shop, notes: existing?.notes ?? null, taskCodes: codes });
      notify.success(t(existing ? 'appointments.form.updated' : 'appointments.form.saved'), `${formatWeekday(day, 'long')} ${formatDay(day, 'long')}`);
      leave();
    } catch (e) {
      setError(errorMessage(e, t));
    }
  };
  const remove = async () => {
    if (!existing) return;
    const sure = await confirm({ title: t('appointments.cancel.ask'), message: t('appointments.cancel.body'), confirmLabel: t('appointments.cancel.action'), cancelLabel: t('appointments.cancel.keep'), destructive: true });
    if (!sure) return;
    try {
      await cancel.mutateAsync(existing.id);
      notify.success(t('appointments.cancel.done'));
      leave();
    } catch (e) {
      setError(errorMessage(e, t));
    }
  };

  const subtitle = asksWhat ? undefined : [start.codes.length > 2 ? `${label(start.codes[0])} +${start.codes.length - 1}` : forWhat(start.codes, label, t), vehicle.model].join(' · ');
  return (
    <FormLayout
      testID="appointment-sheet"
      divider={false}
      footer={
        <>
          {error ? <SheetError testID="appointment-error" message={error} /> : null}
          <Button testID="appointment-save" block size="lg" label={t(existing ? 'appointments.form.saveEdit' : 'appointments.form.save')} loading={save.isPending} onPress={() => void submit()} />
          {existing ? <Button testID="appointment-cancel" block size="lg" variant="ghostDanger" label={t('appointments.cancel.action')} loading={cancel.isPending} onPress={() => void remove()} /> : null}
        </>
      }
    >
      <SheetHeader testID="appointment" title={t(existing ? 'appointments.form.titleEdit' : 'appointments.form.title')} subtitle={subtitle} onClose={() => router.back()} />
      {asksWhat && !existing ? <CarChips testID="appointment-vehicle" vehicles={vehicles} value={chosen} onChange={setChosen} /> : null}

      <View style={styles.group}>
        <Text weight={600} heading>
          {t('appointments.form.date')}
        </Text>
        <View style={styles.days} accessibilityRole="radiogroup">
          {days.map((d, i) => (
            <Day key={d} testID={`appointment-day-${i}`} top={i === 0 ? t('appointments.form.tomorrow') : formatWeekday(d, 'long')} number={dayToDate(d).getDate()} selected={!other && d === day} onPress={() => pick(d)} />
          ))}
          <Day testID="appointment-day-other" top={t('appointments.form.other')} selected={other} onPress={() => setOther(true)} />
        </View>
        {other ? (
          <View style={styles.picker}>
            <DateControl
              testID="appointment-date"
              label={t('appointments.form.date')}
              value={dayToDate(day)}
              minimumDate={dayToDate(today)}
              onChange={(date) => {
                setError(null);
                setDay(isoDate(date));
              }}
            />
          </View>
        ) : null}
      </View>

      {asksWhat ? (
        <View style={styles.group}>
          <Text weight={600} heading>
            {t('appointments.form.what')}
          </Text>
          <View style={styles.chips}>
            {shown.map((code) => (
              <Chip key={code} onCard testID={`appointment-task-${code}`} label={label(code)} selected={codes.includes(code)} onPress={() => setCodes((list) => (list.includes(code) ? list.filter((c) => c !== code) : [...list, code]))} />
            ))}
            <Chip onCard testID="appointment-all-tasks" label={t(allTasks ? 'serviceForm.showFewerTasks' : 'serviceForm.showAllTasks')} onPress={() => setAllTasks((v) => !v)} />
          </View>
        </View>
      ) : null}

      <View style={styles.group}>
        <TextField testID="appointment-shop" label={t('appointments.form.shop')} optional value={shop} onChangeText={setShop} autoCapitalize="words" returnKeyType="done" />
        {shop.trim() === '' && shops.length > 0 ? (
          <View style={styles.chips}>
            {shops.map((name) => (
              <Chip key={name} onCard testID="appointment-known-shop" icon="shop" label={name} onPress={() => setShop(name)} />
            ))}
          </View>
        ) : null}
      </View>

      {profile?.notificationsEnabled && profile.notifyAppointments ? (
        <View style={styles.told}>
          <Icon name="reminders" size="sm" tone="muted" />
          <Text step="subhead" tone="muted" style={styles.shrink}>
            {t('appointments.form.told')}
          </Text>
        </View>
      ) : null}
    </FormLayout>
  );
}

/** «Cambio de aceite y filtro», or the two names. */
function forWhat(codes: readonly string[], label: (code: string) => string, t: TFunction) {
  if (codes.includes('engine_oil') && codes.includes('oil_filter')) return t('due.oilAndFilter');
  return codes.map(label).join(', ');
}

/** One day as a tile: its weekday over its number. The last one has a calendar and opens the date picker. */
function Day({ top, number, selected, onPress, testID }: { top: string; number?: number; selected: boolean; onPress: () => void; testID: string }) {
  styles.useVariants({ selected });
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={number ? `${top} ${number}` : top} onPress={onPress} style={styles.day}>
      {number ? null : <Icon name="calendar" size="lg" tone={selected ? 'onInverse' : 'ink'} />}
      <Text step="footnote" weight={500} tone={selected ? 'onInverseMuted' : 'muted'} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
        {top}
      </Text>
      {number ? (
        <Text step="title1" family="display" numeric tone={selected ? 'onInverse' : 'ink'} maxFontSizeMultiplier={1.3}>
          {number}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  group: {
    gap: theme.space[2.5],
  },
  shrink: {
    flexShrink: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
  days: {
    flexDirection: 'row',
    gap: theme.space[2],
  },
  day: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space[0.5],
    minHeight: theme.size.thumb.width,
    paddingHorizontal: theme.space[1],
    borderRadius: theme.radius['2xl'],
    borderCurve: 'continuous',
    variants: {
      selected: { true: { backgroundColor: theme.colors.inverse }, false: { backgroundColor: theme.colors.surface3 } },
    },
  },
  picker: {
    alignItems: process.env.EXPO_OS === 'ios' ? 'flex-start' : 'stretch',
  },
  told: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    paddingHorizontal: theme.space[1],
  },
}));
