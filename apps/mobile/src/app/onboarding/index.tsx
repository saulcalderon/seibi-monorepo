import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, useWindowDimensions, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useUpdateProfile } from '@/data/profile/queries';
import { canContinueName, NAME_MAX } from '@/onboarding/flow';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { Text } from '@/ui/text';
import { EMPTY_SEGMENTS, Platform } from '@/vehicle/platform';

/** «¿Cómo te llamas?»: the name Seibi greets you by (`profiles.display_name`), over the platform the car will stand on. */
export default function NameStep() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { width } = useWindowDimensions();
  const { name, setName } = useFirstRun();
  const { advance } = useStep('name');
  const update = useUpdateProfile();
  const ready = canContinueName(name);
  const [focused, setFocused] = useState(false);
  styles.useVariants({ focused });

  const next = () => {
    if (!ready) return;
    // Saved in the background: the next step doesn't wait for it.
    update.mutate({ displayName: name });
    advance();
  };

  return (
    <FirstRunStep step="name" title={t('onboarding.name.title')} footer={<ContinueButton step="name" disabled={!ready} onPress={next} />}>
      <View style={styles.field}>
        <TextInput
          testID="first-run-name-field"
          accessibilityLabel={t('onboarding.name.label')}
          placeholder={t('onboarding.name.placeholder')}
          placeholderTextColor={theme.colors.subtle}
          selectionColor={theme.colors.accent}
          cursorColor={theme.colors.accent}
          value={name}
          onChangeText={setName}
          maxLength={NAME_MAX}
          autoFocus
          autoCapitalize="words"
          autoComplete="given-name"
          autoCorrect={false}
          textContentType="givenName"
          returnKeyType="next"
          submitBehavior="submit"
          maxFontSizeMultiplier={1.3}
          onSubmitEditing={next}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
      </View>
      <Text step="subhead" tone="muted">
        {t('onboarding.name.body')}
      </Text>
      <View style={styles.platform}>
        <Platform width={width} segments={EMPTY_SEGMENTS} />
        <Text step="subhead" tone="muted" align="center" style={styles.caption}>
          {t('onboarding.name.platform')}
        </Text>
      </View>
    </FirstRunStep>
  );
}

const styles = StyleSheet.create((theme) => ({
  field: {
    borderBottomWidth: theme.size.border.thin,
    variants: {
      focused: {
        true: { borderBottomColor: theme.colors.accent },
        false: { borderBottomColor: theme.colors.line },
      },
    },
  },
  input: {
    paddingVertical: theme.space[2],
    fontSize: theme.type.odometer.fontSize,
    letterSpacing: theme.type.odometer.letterSpacing,
    fontFamily: theme.fonts.display,
    color: theme.colors.ink,
  },
  platform: {
    justifyContent: 'center',
    marginTop: theme.space[10],
    marginHorizontal: -theme.space[5],
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: theme.space[8],
  },
}));
