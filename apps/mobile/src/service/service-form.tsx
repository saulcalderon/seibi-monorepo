import { useRouter } from 'expo-router';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View, type ScrollViewInstance } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { errorMessage, InputError } from '@/data/errors';
import { useEstimateHistory } from '@/data/estimate/queries';
import type { ServiceRecord, VehicleView } from '@/data/garage/types';
import { useActiveVehicle } from '@/data/preferences/store';
import { useProfile } from '@/data/profile/queries';
import {
  customItem,
  initialDraft,
  isDirty,
  itemField,
  itemsTotal,
  serviceInputFromDraft,
  taskItem,
  type ItemDraft,
  type ServiceDraft,
} from '@/data/service/form';
import { useSaveService } from '@/data/service/mutations';
import { dealershipPrice } from '@/data/service/year';
import { orderedTaskCodes, taskMap, type MaintenanceTask } from '@/data/task/catalog';
import { dayToDate, formatDistance, formatNumber, formatUsd, isoDate } from '@/lib/format';
import { knowledgeProfile, taskLabel, type KnowledgeProfile } from '@/lib/knowledge';
import { parseWholeNumber } from '@/lib/number';
import { taskIcon } from '@/lib/task-icon';
import { SheetError, SheetMessage, WithGarage } from '@/reminders/sheet-parts';
import { Button } from '@/ui/button';
import { Card, RowDivider } from '@/ui/card';
import { Chip } from '@/ui/chip';
import { DateControl } from '@/ui/native-controls';
import { Toggle } from '@/ui/controls';
import { NumberField, TextAreaField, TextField } from '@/ui/fields';
import { FormLayout } from '@/ui/form';
import { Icon, type IconName } from '@/ui/icon';
import { ModalHeader } from '@/ui/modal-header';
import { Text } from '@/ui/text';
import { notify } from '@/ui/toast';
import { useUnsavedGuard } from '@/ui/use-unsaved-guard';
import { CarChips } from '@/vehicle/car-chips';

import { InvoiceField } from './invoice-field';

/** How many task chips show before «Ver más». */
const FIRST_TASKS = 6;

export interface ServiceFormProps {
  /** The Vehicle to record on; else the active one. */
  vehicleId?: string;
  /** A Service to edit; its Vehicle comes with it. */
  serviceId?: string;
  /** Maintenance tasks to start with (a Reminder's «Ya lo hice», «¿Ya fuiste al taller?»). */
  taskCodes?: string[];
  /** The Appointment this Service completes. */
  appointmentId?: string;
}

/**
 * «Registrar servicio»: what was done, what it cost, when and at what
 * odometer, where, and the receipt. Everything else (a repair, a cost per
 * line, part numbers, notes) waits under «Más detalles». From an
 * Appointment its tasks, day and Shop come filled in. Closing with unsaved
 * changes asks first.
 */
export function ServiceForm({ vehicleId, serviceId, taskCodes, appointmentId }: ServiceFormProps) {
  const { t } = useTranslation();
  const profile = useProfile();
  return (
    <WithGarage testID="service-form">
      {({ vehicles, tasks }) => {
        const found = serviceId ? findService(vehicles, serviceId) : null;
        if (serviceId && !found) {
          return (
            <SheetMessage testID="service-form-missing">
              <Text tone="muted">{t('serviceForm.missing.body')}</Text>
            </SheetMessage>
          );
        }
        return (
          <PickVehicle vehicles={vehicles} vehicleId={found?.vehicle.id ?? vehicleId}>
            {(vehicle) => (
              <ServiceFormBody
                vehicles={vehicles}
                vehicle={vehicle}
                service={found?.service}
                taskCodes={taskCodes}
                appointmentId={appointmentId}
                tasks={tasks}
                k={knowledgeProfile(profile.data?.knowledgeLevel)}
              />
            )}
          </PickVehicle>
        );
      }}
    </WithGarage>
  );
}

/** The Vehicle a form starts on: the one asked for, else the active one; a message when there is none. */
export function PickVehicle({ vehicles, vehicleId, children }: { vehicles: VehicleView[]; vehicleId?: string; children: (vehicle: VehicleView) => ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { active } = useActiveVehicle(vehicles);
  const vehicle = vehicles.find((v) => v.id === vehicleId) ?? active;
  if (vehicle) return children(vehicle);
  return (
    <SheetMessage testID="forms-no-vehicles">
      <Text tone="muted">{t('forms.noVehicles.body')}</Text>
      <Button testID="forms-add-vehicle" size="lg" block label={t('actions.vehicle.title')} onPress={() => router.replace('/vehicle/new')} />
    </SheetMessage>
  );
}

/** A Service and its Vehicle, from the garage. */
export function findService(vehicles: readonly VehicleView[], id: string) {
  for (const vehicle of vehicles) {
    const service = vehicle.services.find((s) => s.id === id);
    if (service) return { vehicle, service };
  }
  return null;
}

type FormError = { field: string; message: string };

function ServiceFormBody({
  vehicles,
  vehicle: startVehicle,
  service,
  taskCodes,
  appointmentId,
  tasks,
  k,
}: {
  vehicles: VehicleView[];
  vehicle: VehicleView;
  service?: ServiceRecord;
  taskCodes?: string[];
  appointmentId?: string;
  tasks: MaintenanceTask[];
  k: KnowledgeProfile;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const save = useSaveService();
  const estimates = useEstimateHistory();
  const byCode = useMemo(() => taskMap(tasks), [tasks]);
  const today = isoDate();
  const appointment = appointmentId ? startVehicle.appointments.find((a) => a.id === appointmentId) : undefined;

  const [initial] = useState<ServiceDraft>(() => {
    const draft = initialDraft({
      vehicle: startVehicle,
      service,
      taskCodes: taskCodes ?? appointment?.taskCodes,
      shop: appointment?.shop ?? '',
      tasks: byCode,
      detailed: false,
      today,
    });
    // The work was done on the Appointment's day, unless that is still to come.
    return appointment && appointment.scheduledOn < today ? { ...draft, performedOn: appointment.scheduledOn } : draft;
  });
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<FormError | null>(null);
  const [allTasks, setAllTasks] = useState(false);
  const [details, setDetails] = useState(() => Boolean(service && (service.type === 'repair' || service.notes || initial.perItemCost || service.items.some((i) => i.partBrand || i.partNumber))));
  const scroll = useRef<ScrollViewInstance>(null);

  const vehicle = vehicles.find((v) => v.id === draft.vehicleId) ?? startVehicle;
  const patch = (next: Partial<ServiceDraft>) => {
    setError(null);
    setDraft((d) => ({ ...d, ...next }));
  };
  const patchItem = (key: string, next: Partial<ItemDraft>) => {
    setError(null);
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.key === key ? { ...i, ...next } : i)) }));
  };

  const { leave } = useUnsavedGuard(isDirty(draft, initial), {
    title: t('serviceForm.discard.title'),
    message: t('serviceForm.discard.body'),
    confirmLabel: t('serviceForm.discard.confirm'),
    cancelLabel: t('serviceForm.discard.cancel'),
  });

  // The order is set when the form opens, so a chip never moves under the finger.
  const [suggested] = useState(() => {
    const due = startVehicle.reminders.filter((r) => r.status === 'overdue' || r.status === 'soon').map((r) => r.taskCode);
    const chosen = initial.items.flatMap((i) => (i.taskCode ? [i.taskCode] : []));
    return orderedTaskCodes([...chosen, ...due], tasks);
  });
  const selected = new Set(draft.items.map((i) => i.taskCode).filter(Boolean));
  const shown = allTasks ? suggested : suggested.filter((code, i) => i < FIRST_TASKS || selected.has(code));
  const others = draft.items.filter((i) => i.taskCode === null);
  const label = (code: string) => taskLabel(byCode.get(code), code, k);

  const toggleTask = (code: string) => patch({ items: selected.has(code) ? draft.items.filter((i) => i.taskCode !== code) : [...draft.items, taskItem(code, byCode)] });
  const pickVehicle = (id: string) => {
    const next = vehicles.find((v) => v.id === id);
    // The reading follows the Vehicle until the person types one of their own.
    if (next) patch({ vehicleId: id, reading: draft.reading === vehicle.odometer ? next.odometer : draft.reading });
  };

  const submit = async () => {
    setError(null);
    try {
      const input = serviceInputFromDraft(draft, {
        serviceId: service?.id,
        readingId: service?.readingId,
        appointmentId,
        invoicePath: service?.invoicePath,
        today: isoDate(),
      });
      await save.mutateAsync(input);
      const dealer = input.totalCost == null ? null : dealershipPrice({ items: input.items.map((i, n) => ({ ...i, id: String(n), partBrand: null, partNumber: null })) }, input.vehicleId, estimates.data ?? []);
      const saved = dealer !== null && input.totalCost != null ? Math.round(dealer - input.totalCost) : 0;
      notify.success(t(service ? 'serviceForm.updated' : 'serviceForm.saved'), saved > 0 ? t('serviceForm.savedMoney', { amount: formatUsd(saved) }) : undefined);
      leave();
    } catch (e) {
      const field = e instanceof InputError ? e.field : 'form';
      setError({ field, message: errorMessage(e, t) });
      if (field !== 'form') scroll.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const fieldError = (field: string) => (error?.field === field ? error.message : null);
  const sum = itemsTotal(draft.items);
  return (
    <FormLayout
      testID="service-form"
      scrollRef={scroll}
      divider={false}
      header={<ModalHeader testID="service" title={t(service ? 'serviceForm.titleEdit' : 'actions.service.title')} onClose={() => router.back()} />}
      footer={
        <>
          {error?.field === 'form' ? <SheetError testID="service-form-error" message={error.message} /> : null}
          <Button testID="service-save" block size="lg" label={t(service ? 'serviceForm.saveEdit' : 'serviceForm.saveNew')} loading={save.isPending} onPress={() => void submit()} />
        </>
      }
    >
      {!service && !appointment ? (
        <CarChips testID="service-vehicle" vehicles={vehicles} value={draft.vehicleId} onChange={pickVehicle} />
      ) : null}

      <View style={styles.what}>
        <Text step="title1" family="display" heading>
          {t('serviceForm.whatWasDone')}
        </Text>
        {fieldError('items') ? <SheetError testID="service-items-error" message={fieldError('items') ?? ''} /> : null}
        <View style={styles.chips}>
          {shown.map((code) => (
            <Chip key={code} testID={`service-task-${code}`} label={label(code)} icon={taskIcon(code)} selected={selected.has(code)} onPress={() => toggleTask(code)} />
          ))}
          <Chip testID="service-add-item" label={t('serviceForm.other')} icon="service" selected={others.length > 0} onPress={() => patch({ items: others.length > 0 ? draft.items.filter((i) => i.taskCode !== null) : [...draft.items, customItem()] })} />
          {suggested.length > FIRST_TASKS ? (
            <Chip testID="service-all-tasks" label={t(allTasks ? 'serviceForm.showFewerTasks' : 'serviceForm.showAllTasks')} onPress={() => setAllTasks((v) => !v)} />
          ) : null}
        </View>
        {others.map((item, i) => (
          <TextField
            key={item.key}
            testID={`service-item-${i}-name`}
            label={t('serviceForm.item.name')}
            placeholder={t('serviceForm.item.namePlaceholder')}
            value={item.name}
            onChangeText={(name) => patchItem(item.key, { name })}
          />
        ))}
        {others.length > 0 && others.every((i) => i.name.trim()) ? (
          <Button testID="service-add-another" variant="ghost" icon="add" label={t('serviceForm.addItem')} onPress={() => patch({ items: [...draft.items, customItem()] })} />
        ) : null}
      </View>

      <Card style={styles.facts}>
        <View style={styles.cost}>
          <Text step="subhead" weight={500} tone="muted">
            {t('serviceForm.totalCost')}
          </Text>
          {draft.perItemCost ? (
            <Text testID="service-items-total" step="figure" family="display" numeric>
              {formatUsd(sum, sum % 1 !== 0)}
            </Text>
          ) : (
            <CostInput value={draft.totalCost} onChange={(totalCost) => patch({ totalCost })} />
          )}
          {fieldError('totalCost') ? <SheetError testID="service-cost-error" message={fieldError('totalCost') ?? ''} /> : null}
        </View>
        <View style={styles.tear} />
        <FactRow icon="calendar" label={t('serviceForm.date')} error={fieldError('performedOn')}>
          <DateControl testID="service-date" label={t('serviceForm.date')} value={dayToDate(draft.performedOn)} maximumDate={new Date()} onChange={(date) => patch({ performedOn: isoDate(date) })} />
        </FactRow>
        <RowDivider />
        <FactRow icon="mileage" label={t('serviceForm.mileage')} error={fieldError('reading')}>
          <FactInput
            testID="service-mileage"
            label={t('serviceForm.mileage')}
            value={draft.reading === null ? '' : formatNumber(draft.reading)}
            placeholder={vehicle.odometer == null ? '0' : formatNumber(vehicle.odometer)}
            keyboardType="number-pad"
            onChangeText={(text) => patch({ reading: parseWholeNumber(text) })}
          />
        </FactRow>
        <RowDivider />
        <FactRow icon="location" label={t('serviceForm.shop')}>
          <FactInput testID="service-shop" label={t('serviceForm.shop')} value={draft.shop} placeholder={t('serviceForm.optional')} autoCapitalize="words" onChangeText={(next) => patch({ shop: next })} />
        </FactRow>
      </Card>

      {/* An earlier day has an earlier number: the one filled in is today's. */}
      {draft.performedOn < today && draft.reading === vehicle.odometer && vehicle.odometer != null ? (
        <Text testID="service-mileage-hint" step="subhead" tone="muted">
          {t('serviceForm.mileageHintToday', { current: formatDistance(vehicle.odometer, vehicle.measure) })}
        </Text>
      ) : null}

      <InvoiceField value={draft.invoice} error={fieldError('invoice')} onChange={(invoice) => patch({ invoice })} />

      <View style={styles.more}>
        <Button
          testID="service-details"
          variant="ghost"
          label={t(details ? 'serviceForm.lessDetails' : 'serviceForm.moreDetails')}
          trailingIcon={details ? 'expand' : 'forward'}
          onPress={() => setDetails((d) => !d)}
        />
      </View>
      {details ? (
        <View style={styles.details}>
          <Card>
            <Toggle testID="service-repair" label={t('serviceForm.repair')} value={draft.type === 'repair'} onChange={(on) => patch({ type: on ? 'repair' : 'maintenance' })} />
            <RowDivider />
            <Toggle testID="service-per-item-cost" label={t('serviceForm.perItemCost')} value={draft.perItemCost} onChange={(perItemCost) => patch({ perItemCost })} />
          </Card>
          {draft.items.map((item, i) => (
            <Card key={item.key} style={styles.item} testID={`service-item-${i}`}>
              <Text step="headline" weight={600}>
                {item.taskCode ? label(item.taskCode) : item.name.trim() || t('serviceForm.other')}
              </Text>
              {draft.perItemCost ? (
                <NumberField testID={`service-item-${i}-cost`} kind="decimal" label={t('serviceForm.item.cost')} suffix={t('serviceForm.item.costSuffix')} value={item.cost} error={fieldError(itemField(item.key, 'cost'))} onChangeText={(cost) => patchItem(item.key, { cost })} />
              ) : null}
              <TextField testID={`service-item-${i}-brand`} label={t('serviceForm.item.partBrand')} optional value={item.partBrand} onChangeText={(partBrand) => patchItem(item.key, { partBrand })} />
              <TextField testID={`service-item-${i}-number`} label={t('serviceForm.item.partNumber')} optional autoCapitalize="characters" value={item.partNumber} onChangeText={(partNumber) => patchItem(item.key, { partNumber })} />
            </Card>
          ))}
          <TextAreaField testID="service-notes" label={t('serviceForm.notes')} optional placeholder={t('serviceForm.notesPlaceholder')} value={draft.notes} onChangeText={(notes) => patch({ notes })} />
        </View>
      ) : null}
      {appointment ? (
        <Text step="subhead" tone="muted">
          {t('serviceForm.fromAppointment')}
        </Text>
      ) : null}
    </FormLayout>
  );
}

/** The total, as the large number the sheet is about. Empty is fine: the cost is optional. */
function CostInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  return (
    <View style={styles.costRow}>
      <Text step="figure" family="display" tone={value ? 'ink' : 'subtle'} importantForAccessibility="no" accessibilityElementsHidden>
        $
      </Text>
      <TextInput
        testID="service-total-cost"
        accessibilityLabel={t('serviceForm.totalCostSpoken')}
        value={value}
        onChangeText={(text) => onChange(text.replace(/[^\d.,]/g, ''))}
        placeholder="0"
        placeholderTextColor={theme.colors.subtle}
        selectionColor={theme.colors.accent}
        cursorColor={theme.colors.accent}
        keyboardType="decimal-pad"
        maxLength={9}
        maxFontSizeMultiplier={1.2}
        style={styles.costInput}
      />
    </View>
  );
}

function FactRow({ icon, label, error, children }: { icon: IconName; label: string; error?: string | null; children: ReactNode }) {
  return (
    <View>
      <View style={styles.factRow}>
        <Icon name={icon} size="md" tone="muted" />
        <Text tone="muted">{label}</Text>
        <View style={styles.factValue}>{children}</View>
      </View>
      {error ? (
        <View style={styles.factError}>
          <SheetError testID={`service-${icon}-error`} message={error} />
        </View>
      ) : null}
    </View>
  );
}

function FactInput({ label, testID, ...input }: { label: string; testID: string; value: string; placeholder: string; onChangeText: (text: string) => void; keyboardType?: 'number-pad'; autoCapitalize?: 'words' }) {
  const { theme } = useUnistyles();
  return (
    <TextInput
      testID={testID}
      accessibilityLabel={label}
      placeholderTextColor={theme.colors.subtle}
      selectionColor={theme.colors.accent}
      cursorColor={theme.colors.accent}
      textAlign="right"
      returnKeyType="done"
      {...input}
      style={styles.factInput}
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  what: {
    gap: theme.space[3],
    alignItems: 'flex-start',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
  facts: {
    paddingVertical: theme.space[4],
  },
  cost: {
    alignItems: 'center',
    paddingHorizontal: theme.space[4],
  },
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  costInput: {
    minWidth: theme.space[10],
    padding: 0,
    fontFamily: theme.fonts.display,
    fontSize: theme.type.figure.fontSize,
    letterSpacing: theme.type.figure.letterSpacing,
    fontVariant: ['tabular-nums'],
    color: theme.colors.ink,
  },
  tear: {
    marginHorizontal: theme.space[4],
    marginVertical: theme.space[2],
    borderTopWidth: theme.size.border.focus,
    borderStyle: 'dotted',
    borderColor: theme.colors.line,
  },
  factRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
    minHeight: theme.size.control.lg,
    paddingHorizontal: theme.space[4],
  },
  factValue: {
    flex: 1,
    alignItems: 'flex-end',
  },
  factInput: {
    alignSelf: 'stretch',
    minHeight: theme.size.target,
    fontFamily: theme.fonts.sans[600],
    fontSize: theme.type.body.fontSize,
    color: theme.colors.ink,
  },
  factError: {
    paddingHorizontal: theme.space[4],
    paddingBottom: theme.space[2],
  },
  // Its words start where the cards do.
  more: {
    marginLeft: -theme.space[4],
  },
  details: {
    gap: theme.space[3],
  },
  item: {
    gap: theme.space[3],
    padding: theme.space[4],
  },
}));
