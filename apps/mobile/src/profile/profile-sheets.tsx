import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import { COUNTRIES, countryName, type Country } from '@/data/profile/countries';
import { useProfile, useUpdateProfile, type Profile } from '@/data/profile/queries';
import { KNOWLEDGE_CHOICES, levelChoice, levelDescription, levelTitle, type KnowledgeLevel } from '@/lib/knowledge';
import { CITY_MAX, NAME_MAX } from '@/onboarding/flow';
import { SheetError } from '@/reminders/sheet-parts';
import { Button } from '@/ui/button';
import { SelectField } from '@/ui/controls';
import { ErrorState, Skeleton, SkeletonGroup, TextSkeleton } from '@/ui/feedback';
import { TextField } from '@/ui/fields';
import { FormLayout } from '@/ui/form';
import { Icon } from '@/ui/icon';
import { SheetBody, SheetHeader } from '@/ui/sheet';
import { SheetRow } from '@/ui/sheet-row';
import { useUnsavedGuard } from '@/ui/use-unsaved-guard';

import { locationDraft, nameDraft, NOTICE_DISTANCES, noticeText, unsaved } from './profile-logic';

/*
 * Perfil's three sheets (S11), the PWA's NameSheet, LevelSheet and
 * LocationSheet, each the content of its own `formSheet` route
 * (`profile-name`, `profile-level`, `profile-location`). They save through
 * `useUpdateProfile`, which shows the change at once and puts it back if the
 * save fails, and close once it lands, as the PWA's do.
 */

/** «¿Cómo te llamamos?»: `profiles.display_name`. An empty name saves as none («Sin nombre»). */
export function NameSheet() {
  return <WithProfile testID="profile-name-sheet">{(profile) => <NameForm profile={profile} />}</WithProfile>;
}

function NameForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const update = useUpdateProfile();
  const [start] = useState(() => nameDraft(profile));
  const [name, setName] = useState(start);
  const [error, setError] = useState<string | null>(null);
  const input = useFocusAfterPresent();
  const { leave } = useUnsavedGuard(unsaved({ name: start }, { name }), useDiscardCopy());

  const save = () => {
    setError(null);
    update.mutateAsync({ displayName: name }).then(leave, (cause: unknown) => setError(errorMessage(cause, t)));
  };

  return (
    <FormLayout divider={false} testID="profile-name-sheet" footer={<SaveButton testID="profile-name-save" loading={update.isPending} error={error} onPress={save} />}>
      <Header testID="profile-name" title={t('profile.name.title')} />
      <TextField
        testID="profile-name-field"
        ref={input}
        label={t('profile.name.label')}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        maxLength={NAME_MAX}
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        onSubmitEditing={save}
      />
    </FormLayout>
  );
}

/**
 * «Nivel de conocimiento»: tapping a level saves it and closes the sheet. No
 * field and no save button, so it is a plain view rather than a `FormLayout`.
 */
export function LevelSheet() {
  return <WithProfile testID="profile-level-sheet">{(profile) => <LevelForm profile={profile} />}</WithProfile>;
}

function LevelForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const router = useRouter();
  const update = useUpdateProfile();
  const [error, setError] = useState<string | null>(null);
  // The optimistic save already shows the new level; the sheet reads it from the cache.
  const stored = useProfile().data?.knowledgeLevel ?? profile.knowledgeLevel;
  const current = stored && levelChoice(stored);

  const choose = (level: KnowledgeLevel) => {
    if (update.isPending) return;
    setError(null);
    update.mutateAsync({ knowledgeLevel: level }).then(
      () => router.back(),
      (cause: unknown) => setError(errorMessage(cause, t)),
    );
  };

  return (
    <SheetBody testID="profile-level-sheet">
      <Header testID="profile-level" title={t('profile.level.title')} body={t('profile.level.body')} />
      <View accessibilityRole="radiogroup" accessibilityLabel={t('profile.level.group')} style={styles.options}>
        {KNOWLEDGE_CHOICES.map((level) => (
          <SheetRow key={level} testID={`profile-level-${level}`} title={levelTitle(level, t)} subtitle={levelDescription(level, t)} selected={current === level} trailing={<Mark on={current === level} />} onPress={() => choose(level)} />
        ))}
      </View>
      {error ? <SheetError testID="profile-level-error" message={error} /> : null}
    </SheetBody>
  );
}

/** The chosen one carries a check; the others keep its place. */
function Mark({ on }: { on: boolean }) {
  return <View style={styles.mark}>{on ? <Icon name="successFill" size="lg" tone="ink" /> : null}</View>;
}

/** «Avisar antes»: how far ahead the notification for a Maintenance task goes out. */
export function NoticeSheet() {
  return <WithProfile testID="profile-notice-sheet">{(profile) => <NoticeForm profile={profile} />}</WithProfile>;
}

function NoticeForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const router = useRouter();
  const update = useUpdateProfile();
  const [error, setError] = useState<string | null>(null);
  const choose = (noticeDistanceKm: number) => {
    if (update.isPending) return;
    setError(null);
    update.mutateAsync({ noticeDistanceKm }).then(
      () => router.back(),
      (cause: unknown) => setError(errorMessage(cause, t)),
    );
  };
  return (
    <SheetBody testID="profile-notice-sheet">
      <Header testID="profile-notice" title={t('profile.notice.row')} body={t('profile.notice.body')} />
      <View accessibilityRole="radiogroup" accessibilityLabel={t('profile.notice.row')} style={styles.options}>
        {NOTICE_DISTANCES.map((distance) => (
          <SheetRow key={distance} testID={`profile-notice-${distance}`} title={noticeText(distance, profile.country, t)} selected={profile.noticeDistanceKm === distance} trailing={<Mark on={profile.noticeDistanceKm === distance} />} onPress={() => choose(distance)} />
        ))}
      </View>
      {error ? <SheetError testID="profile-notice-error" message={error} /> : null}
    </SheetBody>
  );
}

/** «Ubicación»: `profiles.country` and `profiles.city`, for Estimates of the person's area. */
export function LocationSheet() {
  return <WithProfile testID="profile-location-sheet">{(profile) => <LocationForm profile={profile} />}</WithProfile>;
}

function LocationForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const update = useUpdateProfile();
  const [start] = useState(() => locationDraft(profile));
  const [country, setCountry] = useState<Country>(start.country);
  const [city, setCity] = useState(start.city);
  const [error, setError] = useState<string | null>(null);
  const { leave } = useUnsavedGuard(unsaved(start, { country, city }), useDiscardCopy());

  const save = () => {
    setError(null);
    update.mutateAsync({ country, city }).then(leave, (cause: unknown) => setError(errorMessage(cause, t)));
  };

  return (
    <FormLayout divider={false} testID="profile-location-sheet" footer={<SaveButton testID="profile-location-save" loading={update.isPending} error={error} onPress={save} />}>
      <Header testID="profile-location" title={t('profile.location.title')} body={t('profile.location.body')} />
      <SelectField
        testID="profile-location-country"
        label={t('profile.location.country')}
        value={country}
        onChange={(next) => {
          setCountry(next);
          setError(null);
        }}
        options={COUNTRIES.map((c) => ({ value: c.id, label: t('profile.location.countryOption', { flag: c.flag, name: countryName(c.id, t) }) }))}
      />
      <TextField
        testID="profile-location-city"
        label={t('profile.location.city')}
        value={city}
        onChangeText={(text) => {
          setCity(text);
          setError(null);
        }}
        maxLength={CITY_MAX}
        autoCapitalize="words"
        textContentType="addressCity"
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        onSubmitEditing={save}
      />
    </FormLayout>
  );
}

/**
 * Draws a sheet once the profile is in hand. Perfil has usually loaded it
 * already; a sheet opened before that waits for it, and one that can't load
 * it says so with «Reintentar».
 */
function WithProfile({ children, testID }: { children: (profile: Profile) => ReactNode; testID: string }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const profile = useProfile();
  if (profile.data) return children(profile.data);
  return (
    <View testID={profile.isError ? `${testID}-error` : `${testID}-loading`} style={styles.sheet}>
      {profile.isError ? (
        <ErrorState onRetry={() => void profile.refetch()} />
      ) : (
        <SkeletonGroup>
          <TextSkeleton step="title3" width="55%" />
          <Skeleton width="100%" height={theme.size.field} round="xl" />
        </SkeletonGroup>
      )}
      <Button variant="secondary" block label={t('profile.close')} onPress={() => router.back()} />
    </View>
  );
}

/** The shared header, closing the sheet. */
function Header({ title, body, testID }: { title: string; body?: string; testID: string }) {
  const router = useRouter();
  return <SheetHeader testID={testID} title={title} subtitle={body} onClose={() => router.back()} />;
}

function SaveButton({ testID, loading, error, onPress }: { testID: string; loading: boolean; error: string | null; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      {error ? <SheetError testID={`${testID}-error`} message={error} /> : null}
      <Button testID={testID} block size="lg" label={t('profile.save')} loading={loading} onPress={onPress} />
    </>
  );
}

function useDiscardCopy() {
  const { t } = useTranslation();
  return {
    title: t('profile.discard.title'),
    message: t('profile.discard.body'),
    confirmLabel: t('profile.discard.confirm'),
    cancelLabel: t('profile.discard.cancel'),
  };
}

/** Focuses the field once the sheet has settled: `autoFocus` races the formSheet's presentation on iOS. */
function useFocusAfterPresent() {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    const focus = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(focus);
  }, []);
  return input;
}

const styles = StyleSheet.create((theme) => ({
  sheet: {
    gap: theme.space[4],
    padding: theme.space[5],
  },
  options: {
    gap: theme.space[2],
  },
  mark: {
    width: theme.size.icon.lg,
  },
}));
