import * as AppleAuthentication from 'expo-apple-authentication';
import { type ComponentType, useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { AccessibilityInfo, useWindowDimensions, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { signInWithApple } from '@/auth/apple';
import { googleSignInAvailable, signInWithGoogle } from '@/auth/google';
import { AppleSignInButton, GoogleSignInButton } from '@/auth/provider-buttons';
import { SAMPLE_CAR } from '@/intro/art';
import { openLegal } from '@/lib/legal';
import { Sky } from '@/ui/sky';
import { Text } from '@/ui/text';
import { Wordmark } from '@/ui/wordmark';
import { CarStage } from '@/vehicle/car-stage';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';

// Development and preview builds only (EXPO_PUBLIC_TEST_SIGN_IN=1 in their
// eas.json profiles). In any other build the condition is `undefined === '1'`
// at bundle time, Metro drops the require, and the form is not in the bundle.
const EmailSignIn: ComponentType | null =
  process.env.EXPO_PUBLIC_TEST_SIGN_IN === '1'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('@/auth/email-sign-in') as typeof import('@/auth/email-sign-in')).EmailSignIn
    : null;

type Provider = 'apple' | 'google';

/**
 * Login: the name, a car on its platform, what Seibi is for, Apple and
 * Google, and the legal line. The root layout's guards open it without a
 * session and leave it as soon as one exists; nothing here navigates.
 */
export default function SignInScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { width } = useWindowDimensions();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Apple's button can't grow with the text size; it matches Google's, which does.
  const [googleHeight, setGoogleHeight] = useState<number>(theme.size.control.lg);

  useEffect(() => {
    if (process.env.EXPO_OS === 'ios') void AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  async function signIn(provider: Provider) {
    setBusy(provider);
    setError(null);
    try {
      await (provider === 'apple' ? signInWithApple() : signInWithGoogle());
      // A successful sign-in opens (app) through the root layout's guards;
      // a cancelled one leaves the screen as it was.
    } catch (cause) {
      const message = t(provider === 'apple' ? 'signIn.appleFailed' : 'signIn.googleFailed');
      // Development builds add the provider's own words, for whoever sets the providers up.
      const detail = __DEV__ && cause instanceof Error ? `\n${cause.message}` : '';
      setError(`${message}${detail}`);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.screen}>
      <Sky strength={1} />
      <KeyboardAwareScrollView
        testID="sign-in-screen"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={theme.space[6]}
      >
        <View style={styles.main}>
          <View testID="sign-in-lockup" accessible accessibilityRole="image" accessibilityLabel={t('brand.name')} style={styles.lockup}>
            <Wordmark step="title1" />
          </View>
          <View style={styles.stage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <CarStage testID="sign-in-vehicle" vehicle={SAMPLE_CAR} segments={EMPTY_SEGMENTS} width={width} />
          </View>
          <View style={styles.copy}>
            <Text testID="sign-in-title" heading step="display" family="display">
              {t('signIn.title')}
            </Text>
            <Text step="headline" tone="muted">
              {t('signIn.subtitle')}
            </Text>
          </View>
          <View style={styles.buttons}>
            {appleAvailable ? (
              <AppleSignInButton
                testID="sign-in-apple"
                height={googleSignInAvailable ? googleHeight : theme.size.control.lg}
                disabled={busy !== null}
                onPress={() => void signIn('apple')}
              />
            ) : null}
            {googleSignInAvailable ? (
              <GoogleSignInButton
                testID="sign-in-google"
                label={t('signIn.google')}
                busy={busy === 'google'}
                disabled={busy !== null}
                onHeight={setGoogleHeight}
                onPress={() => void signIn('google')}
              />
            ) : null}
            {error ? (
              <Text testID="sign-in-error" step="footnote" weight={500} tone="overdue" align="center" accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
          </View>
          {EmailSignIn ? <EmailSignIn /> : null}
        </View>
        <Text testID="sign-in-legal" step="caption" tone="muted" align="center" style={styles.legal}>
          <Trans
            i18nKey="signIn.legal"
            components={{
              terms: (
                <Text
                  step="caption"
                  weight={600}
                  accessibilityRole="link"
                  style={styles.link}
                  onPress={() => void openLegal('terms', theme.colors.accent)}
                />
              ),
              privacy: (
                <Text
                  step="caption"
                  weight={600}
                  accessibilityRole="link"
                  style={styles.link}
                  onPress={() => void openLegal('privacy', theme.colors.accent)}
                />
              ),
            }}
          />
        </Text>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  content: {
    flexGrow: 1,
    paddingTop: rt.insets.top + theme.space[3],
    paddingBottom: rt.insets.bottom + theme.space[3],
    paddingHorizontal: theme.space[5],
  },
  // The picture takes what the words and the buttons leave.
  main: {
    flex: 1,
    gap: theme.space[6],
    paddingBottom: theme.space[4],
  },
  lockup: {
    alignItems: 'center',
  },
  stage: {
    flexGrow: 1,
    justifyContent: 'center',
    marginHorizontal: -theme.space[5],
  },
  copy: {
    gap: theme.space[2],
    paddingHorizontal: theme.space[1],
  },
  buttons: {
    gap: theme.space[2.5],
  },
  legal: {
    alignSelf: 'center',
    maxWidth: theme.size.readable,
  },
  link: {
    color: theme.colors.ink,
    textDecorationLine: 'underline',
  },
}));
