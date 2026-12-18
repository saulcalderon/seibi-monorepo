import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Children, Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { deleteAccount, signOut, useAuth } from '@/auth/session';
import { useProfile, useUpdateProfile } from '@/data/profile/queries';
import { errorMessage } from '@/data/errors';
import { levelTitle } from '@/lib/knowledge';
import { CONTACT_EMAIL, openLegal, type LegalDocument } from '@/lib/legal';
import { sendSentryTestError, SENTRY_TESTS_AVAILABLE, throwSentryTestCrash } from '@/lib/sentry';
import { usePushPermission, usePushSwitch } from '@/push/hooks';
import { pushStatus } from '@/push/push-logic';
import { identityFromUser, initials } from '@/shell/identity';
import { TabScroll } from '@/shell/tab-scroll';
import { setThemePreference, THEME_PREFERENCES, useThemePreference } from '@/theme/preference';
import { Button } from '@/ui/button';
import { Card, IconTile, RowDivider } from '@/ui/card';
import { Segmented } from '@/ui/fields';
import { SettingRow, SettingSwitch } from '@/ui/setting-row';
import { Text } from '@/ui/text';
import { notify } from '@/ui/toast';

import { headerName, noticeText } from './profile-logic';

const DEV = process.env.EXPO_PUBLIC_APP_VARIANT === 'development';

/**
 * Perfil, from the avatar on Inicio: who you are, what Seibi asks you about,
 * how it reaches you, how it looks, help, and the way out. In Seibi Dev it
 * also links to the development screens; in a preview build, Sentry's test
 * errors.
 */
export function ProfileScreen() {
  return (
    <TabScroll testID="profile-screen" headed sky={0.7}>
      <View style={styles.content}>
        <Who />
        <You />
        <Notifications />
        <Appearance />
        <HelpAndLegal />
        {DEV ? <DevSection /> : null}
        {SENTRY_TESTS_AVAILABLE ? <SentryTest /> : null}
        <Account />
      </View>
    </TabScroll>
  );
}

/** A quiet title over a white card; its rows get a line between them. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const rows = Children.toArray(children);
  return (
    <View style={styles.section}>
      <Text step="subhead" weight={500} tone="muted" heading style={styles.sectionTitle}>
        {title}
      </Text>
      <Card style={styles.list}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <RowDivider after="smallTile" /> : null}
            {row}
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

function Who() {
  const { t } = useTranslation();
  const auth = useAuth();
  const profile = useProfile();
  const identity = identityFromUser(auth.status === 'signed-in' ? auth.session.user : null);
  const name = headerName(profile.data, identity, t);
  return (
    <View testID="signed-in-as" accessible accessibilityLabel={[name, identity.email].filter(Boolean).join(', ')} style={styles.who}>
      <View style={styles.avatar}>
        {identity.avatarUrl ? (
          <Image source={identity.avatarUrl} style={AVATAR} accessible={false} />
        ) : (
          <Text step="display" family="display" maxFontSizeMultiplier={1}>
            {initials(name)}
          </Text>
        )}
      </View>
      <Text testID="profile-name" step="title1" family="display" align="center">
        {name}
      </Text>
      {identity.email && identity.email !== name ? (
        <Text step="subhead" tone="muted" align="center">
          {identity.email}
        </Text>
      ) : null}
    </View>
  );
}

const AVATAR = { width: '100%', height: '100%' } as const;

function You() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile().data;
  return (
    <Section title={t('profile.you')}>
      <SettingRow testID="profile-name-row" icon="person" title={t('profile.name.row')} value={profile?.displayName ?? t('profile.name.unset')} onPress={() => router.push('/profile-name')} />
      <SettingRow testID="profile-level-row" icon="guide" title={t('profile.level.row')} value={levelTitle(profile?.knowledgeLevel, t)} onPress={() => router.push('/profile-level')} />
      <SettingRow testID="profile-location-row" icon="location" title={t('profile.location.row')} value={profile?.city ?? t('profile.location.unset')} onPress={() => router.push('/profile-location')} />
      <SettingRow testID="profile-one-row" icon="plan" title={t('one.name')} value={t('one.soon')} onPress={() => router.push('/one')} />
    </Section>
  );
}

/**
 * «Avisos» is on when the phone allows push and the person wants it. Turning
 * it on shows the system's question while the phone still can; once it was
 * told no for good, only Ajustes can, and the row opens them. How early and
 * the day before a visit only matter while it is on.
 */
function Notifications() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile().data;
  const update = useUpdateProfile();
  const permission = usePushPermission();
  const pushSwitch = usePushSwitch();
  const status = pushStatus(permission.data, profile?.notificationsEnabled ?? true);
  const on = status === 'on';
  return (
    <Section title={t('profile.notifications.title')}>
      {status === 'blocked' ? (
        <SettingRow testID="profile-notifications-blocked" icon="remindersOff" title={t('profile.notifications.label')} value={t('profile.notifications.blocked')} onPress={() => void Linking.openSettings()} />
      ) : (
        <SettingSwitch
          testID="profile-notifications"
          icon="reminders"
          title={t('profile.notifications.label')}
          value={on}
          onChange={(next) => void (next ? pushSwitch.enable() : pushSwitch.disable())}
          disabled={pushSwitch.busy || status === 'unknown'}
        />
      )}
      {on ? <SettingRow testID="profile-notice-row" icon="clock" title={t('profile.notice.row')} value={noticeText(profile?.noticeDistanceKm ?? 500, profile?.country, t)} onPress={() => router.push('/profile-notice')} /> : null}
      {on ? (
        <SettingSwitch
          testID="profile-appointments"
          icon="calendar"
          title={t('profile.notifications.appointments')}
          note={t('profile.notifications.appointmentsNote')}
          value={profile?.notifyAppointments ?? true}
          onChange={(notifyAppointments) => update.mutate({ notifyAppointments }, { onError: (error) => notify.error(errorMessage(error, t)) })}
        />
      ) : null}
    </Section>
  );
}

function Appearance() {
  const { t } = useTranslation();
  const preference = useThemePreference();
  return (
    <Section title={t('profile.appearance')}>
      <View style={styles.theme}>
        <IconTile icon="appearance" size="sm" />
        <View style={styles.grow}>
          <Segmented testID="theme" label={t('theme.label')} value={preference} onChange={setThemePreference} options={THEME_PREFERENCES.map((value) => ({ value, label: t(`theme.${value}`) }))} />
        </View>
      </View>
    </Section>
  );
}

function HelpAndLegal() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const open = (document: LegalDocument) => void openLegal(document, theme.colors.accent);
  const write = () => {
    Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch(() => notify.error(t('profile.legal.mailFailed', { email: CONTACT_EMAIL })));
  };
  return (
    <>
      <Section title={t('profile.help')}>
        <SettingRow testID="profile-contact" icon="mail" title={t('profile.legal.contact')} value={CONTACT_EMAIL} onPress={write} />
        <SettingRow testID="profile-version" icon="info" title={t('profile.version')} value={Constants.expoConfig?.version ?? ''} />
      </Section>
      <Section title={t('profile.legal.title')}>
        <SettingRow testID="profile-terms" icon="document" title={t('profile.legal.terms')} onPress={() => open('terms')} />
        <SettingRow testID="profile-privacy" icon="lock" title={t('profile.legal.privacy')} onPress={() => open('privacy')} />
      </Section>
    </>
  );
}

/** Sign-out and account deletion. */
function Account() {
  const { t } = useTranslation();

  function confirmDeleteAccount() {
    Alert.alert(t('account.delete.confirmTitle'), t('account.delete.confirmMessage'), [
      { text: t('account.delete.cancel'), style: 'cancel' },
      {
        text: t('account.delete.confirm'),
        style: 'destructive',
        onPress: () => {
          deleteAccount().catch(() => {
            Alert.alert(t('account.delete.failedTitle'), t('account.delete.failedMessage'));
          });
        },
      },
    ]);
  }

  function signOutOrSay() {
    signOut().catch(() => {
      Alert.alert(t('account.signOut.failedTitle'), t('account.signOut.failedMessage'));
    });
  }

  return (
    <View style={styles.account}>
      <Button testID="sign-out" variant="secondary" size="lg" label={t('account.signOut.action')} onPress={signOutOrSay} block />
      <Button testID="delete-account" variant="ghostDanger" size="lg" label={t('account.delete.action')} onPress={confirmDeleteAccount} block />
    </View>
  );
}

/** Seibi Dev only: the development screens, which no real screen links to, and the theme in use, for a flow to read. */
function DevSection() {
  const { t } = useTranslation();
  const { rt } = useUnistyles();
  const router = useRouter();
  const preference = useThemePreference();
  return (
    <>
      <Section title={t('profile.dev')}>
        <SettingRow testID="open-data-check" icon="inspection" title={t('dataCheck.open')} onPress={() => router.push('/data-check')} />
        <SettingRow testID="open-ui-kit" icon="theme" title={t('uiKit.open')} onPress={() => router.push('/ui-kit')} />
      </Section>
      <Text testID="theme-check" step="footnote" numeric tone="muted" style={styles.sectionTitle}>
        {t('profile.themeCheck', { theme: rt.themeName === 'dark' ? 'night' : 'light', source: preference === 'system' ? 'system' : 'preference' })}
      </Text>
    </>
  );
}

/** «Pruebas» (SENTRY_TESTS_AVAILABLE): a handled test error, and a crash that closes the app. */
function SentryTest() {
  const { t } = useTranslation();
  function send() {
    sendSentryTestError();
    notify.success(t('profile.sentryTest.sent'));
  }
  return (
    <Section title={t('profile.sentryTest.title')}>
      <SettingRow testID="send-sentry-test-error" icon="info" title={t('profile.sentryTest.action')} onPress={send} />
      <SettingRow testID="throw-sentry-test-crash" icon="warning" title={t('profile.sentryTest.crash')} onPress={throwSentryTestCrash} />
    </Section>
  );
}

const styles = StyleSheet.create((theme) => ({
  grow: {
    flex: 1,
  },
  content: {
    gap: theme.space[5],
    paddingHorizontal: theme.space[4],
  },
  who: {
    alignItems: 'center',
    gap: theme.space[1],
  },
  avatar: {
    width: theme.size.profileAvatar,
    height: theme.size.profileAvatar,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: theme.space[1.5],
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
  },
  section: {
    gap: theme.space[2],
  },
  sectionTitle: {
    paddingHorizontal: theme.space[1.5],
  },
  // Rows highlight to the card's edge, so the card clips them to its corners.
  list: {
    overflow: 'hidden',
  },
  theme: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingHorizontal: theme.space[3],
    paddingVertical: theme.space[2.5],
  },
  account: {
    gap: theme.space[2],
    paddingTop: theme.space[1],
  },
}));
