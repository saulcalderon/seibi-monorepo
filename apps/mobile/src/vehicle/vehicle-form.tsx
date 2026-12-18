import { useNavigation, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { errorMessage, InputError } from '@/data/errors';
import type { VehicleView } from '@/data/garage/types';
import { useActiveVehicle } from '@/data/preferences/store';
import { defaultMeasure } from '@/data/profile/countries';
import { useProfile } from '@/data/profile/queries';
import { useCreateVehicle, useUpdateVehicle } from '@/data/vehicle/mutations';
import { sanitizePlate } from '@/data/vehicle/rules';
import { Button } from '@/ui/button';
import { Field, MileageField, Segmented, TextField } from '@/ui/fields';
import { FormLayout } from '@/ui/form';
import { ModalHeader } from '@/ui/modal-header';
import { Text } from '@/ui/text';
import { confirm, notify } from '@/ui/toast';

import { CarNameFields } from './car-name-fields';
import { CarStage } from './car-stage';
import { draftChanged, draftFrom, emptyDraft, FREE_TEXT_MAX, parseDraft, type VehicleDraft } from './form-schema';
import { PaintPicker } from './paint-picker';
import { EMPTY_SEGMENTS } from './platform';
import { useWithdrawWithConfirm } from './use-withdraw';
import { YearRuler } from './year-ruler';
import { startYear } from './year-ruler-logic';

/**
 * Adding or correcting a car, with the first run's own questions on one
 * screen: make and model, year, paint and, for a new one, what its odometer
 * says today. The plate and the engine wait under «Más detalles». A new car
 * becomes the one on Inicio. Leaving with unsaved changes asks first.
 */
export function VehicleForm({
  vehicle,
  askPlate = false,
}: {
  /** The car to correct, or `null` to add one. */
  vehicle: VehicleView | null;
  /** Opened to write the plate: the keyboard is on it. */
  askPlate?: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const profile = useProfile();
  const { select } = useActiveVehicle([]);
  const create = useCreateVehicle();
  const update = useUpdateVehicle();
  const withdraw = useWithdrawWithConfirm();

  // A new car starts in the measure of the person's country.
  const [start] = useState<VehicleDraft>(() => (vehicle ? draftFrom(vehicle) : { ...emptyDraft(defaultMeasure(profile.data?.country)), year: startYear() }));
  const [draft, setDraft] = useState<VehicleDraft>(start);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [details, setDetails] = useState(Boolean(vehicle));
  /** Saved or withdrawn: leaving no longer asks. */
  const [done, setDone] = useState(false);

  usePreventRemove(draftChanged(start, draft) && !done, ({ data }) => {
    void confirm({
      title: t('vehicleForm.discard.title'),
      message: t('vehicleForm.discard.message'),
      confirmLabel: t('vehicleForm.discard.confirm'),
      cancelLabel: t('vehicleForm.discard.keep'),
      destructive: true,
    }).then((discard) => {
      if (discard) navigation.dispatch(data.action);
    });
  });
  // Leave only once the guard above has seen `done`. Inside the modal's own stack this
  // screen is the first one, so going back closes the modal.
  useEffect(() => {
    if (done) router.back();
  }, [done, router]);

  const change = (patch: Partial<VehicleDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setError(null);
  };

  const busy = create.isPending || update.isPending;
  const save = async () => {
    if (busy) return;
    setError(null);
    try {
      const { input, odometer } = parseDraft(draft);
      if (vehicle) {
        await update.mutateAsync({ vehicle, input });
        notify.success(t('vehicleForm.updated'));
      } else {
        select(await create.mutateAsync({ ...input, odometer }));
        notify.success(t('vehicleForm.added', { model: input.model }));
      }
      setDone(true);
    } catch (e) {
      setError({ field: e instanceof InputError ? e.field : 'form', message: errorMessage(e, t) });
    }
  };

  const hasReadings = (vehicle?.readings.length ?? 0) > 0;
  const year = draft.year ?? startYear();
  const named = draft.brand !== '' && draft.model !== '';
  const sameCar = vehicle && vehicle.brand === draft.brand && vehicle.model === draft.model;

  return (
    <FormLayout
      testID="vehicle-form"
      divider={false}
      sky={0.8}
      paint={draft.color}
      header={<ModalHeader testID="vehicle-form" title={t(vehicle ? 'vehicleForm.editTitle' : 'vehicleForm.addTitle')} onClose={() => router.back()} />}
      footer={
        <>
          {error ? (
            <Text testID="vehicle-form-error" step="subhead" weight={500} tone="overdue" align="center" accessibilityRole="alert" accessibilityLiveRegion="polite">
              {error.message}
            </Text>
          ) : null}
          <Button testID="vehicle-form-save" block size="lg" loading={busy} label={t(vehicle ? 'vehicleForm.submitEdit' : 'vehicleForm.submitAdd')} onPress={() => void save()} />
        </>
      }
    >
      <View style={styles.wide}>
        <CarStage
          testID="vehicle-form-stage"
          vehicle={named ? (sameCar ? vehicle : { brand: draft.brand, model: draft.model, year, bodyType: null, render: null }) : null}
          segments={EMPTY_SEGMENTS}
          width={width}
          share={0.62}
        />
      </View>
      <CarNameFields testID="vehicle-form" route="/vehicle/pick" value={draft} onChange={change} invalid={{ brand: error?.field === 'brand', model: error?.field === 'model' }} />
      <View style={styles.wide}>
        <YearRuler testID="vehicle-form-year" value={year} onChange={(next) => change({ year: next })} />
      </View>
      <PaintPicker testID="vehicle-form-paint" value={draft.color} onChange={(color) => change({ color })} />

      {vehicle ? null : (
        <MileageField
          testID="vehicle-form-odometer"
          label={t('vehicleForm.odometer')}
          placeholder={t('vehicleForm.odometerPlaceholder')}
          hint={t('vehicleForm.odometerHint')}
          measure={draft.measure}
          value={draft.odometer}
          error={error?.field === 'odometer' ? error.message : null}
          onChange={(odometer) => change({ odometer })}
        />
      )}
      {hasReadings ? null : (
        <Segmented
          testID="vehicle-form-measure"
          label={t('vehicleForm.measureSpoken')}
          value={draft.measure}
          onChange={(measure) => change({ measure })}
          options={[
            { value: 'km', label: t('vehicleForm.km') },
            { value: 'mi', label: t('vehicleForm.mi') },
          ]}
        />
      )}

      {details ? (
        <>
          <TextField
            testID="vehicle-form-plate"
            autoFocus={askPlate}
            label={t('vehicleForm.plate')}
            optional
            value={draft.plate}
            onChangeText={(plate) => change({ plate: sanitizePlate(plate) })}
            placeholder={t('vehicleForm.platePlaceholder')}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
          />
          <TextField
            testID="vehicle-form-engine"
            label={t('vehicleForm.engine')}
            optional
            value={draft.engine}
            onChangeText={(engine) => change({ engine })}
            placeholder={t('vehicleForm.enginePlaceholder')}
            maxLength={FREE_TEXT_MAX}
            autoCorrect={false}
          />
          <TextField
            testID="vehicle-form-trim"
            label={t('vehicleForm.trim')}
            optional
            value={draft.trimLevel}
            onChangeText={(trimLevel) => change({ trimLevel })}
            placeholder={t('vehicleForm.trimPlaceholder')}
            maxLength={FREE_TEXT_MAX}
            autoCorrect={false}
          />
          {hasReadings ? (
            <Field label={t('vehicleForm.measure')} hint={t('vehicleForm.measureLocked')}>
              <View style={styles.locked} accessible accessibilityLabel={`${t('vehicleForm.measureSpoken')}, ${t(`vehicleForm.${draft.measure}`)}`}>
                <Text weight={600}>{t(`vehicleForm.${draft.measure}`)}</Text>
              </View>
            </Field>
          ) : null}
        </>
      ) : (
        <Button testID="vehicle-form-details" variant="secondary" size="lg" block trailingIcon="expand" label={t('vehicleForm.details')} onPress={() => setDetails(true)} />
      )}

      {vehicle ? (
        <View style={styles.danger}>
          <Button
            testID="vehicle-form-withdraw"
            variant="ghostDanger"
            size="lg"
            block
            label={t('fleet.card.withdraw')}
            loading={withdraw.isPending}
            onPress={() =>
              void withdraw.run(vehicle).then((withdrawn) => {
                if (withdrawn) setDone(true);
              })
            }
          />
        </View>
      ) : null}
    </FormLayout>
  );
}

const styles = StyleSheet.create((theme) => ({
  wide: {
    marginHorizontal: -theme.space[5],
  },
  locked: {
    justifyContent: 'center',
    minHeight: theme.size.field,
    paddingHorizontal: theme.space[4],
    borderRadius: theme.radius['2xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface3,
  },
  danger: {
    paddingTop: theme.space[4],
  },
}));
