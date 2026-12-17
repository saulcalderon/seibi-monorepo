import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useProfile, useUpdateProfile } from '@/data/profile/queries';
import { KNOWLEDGE_CHOICES, levelChoice, levelDescription, levelTitle, type KnowledgeChoice } from '@/lib/knowledge';
import { Option, OptionGroup } from '@/onboarding/option';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import type { IconName } from '@/ui/icon';
import { Text } from '@/ui/text';

const ICONS: Record<KnowledgeChoice, IconName> = { none: 'guide', basic: 'service', advanced: 'mileage' };

/** «¿Cuánto sabes de carros?» (`profiles.knowledge_level`), with how Seibi would say the same thing at each level. */
export default function LevelStep() {
  const { t } = useTranslation();
  const { car } = useFirstRun();
  const { advance } = useStep('level');
  const profile = useProfile();
  const update = useUpdateProfile();
  const [level, setLevel] = useState<KnowledgeChoice>(() => levelChoice(profile.data?.knowledgeLevel));

  const next = () => {
    update.mutate({ knowledgeLevel: level });
    advance();
  };

  return (
    <FirstRunStep step="level" title={t('onboarding.level.title')} paint={car.color} footer={<ContinueButton step="level" onPress={next} />}>
      <OptionGroup label={t('onboarding.level.title')}>
        {KNOWLEDGE_CHOICES.map((choice) => (
          <Option key={choice} testID={`first-run-level-${choice}`} icon={ICONS[choice]} title={levelTitle(choice, t)} body={levelDescription(choice, t)} selected={level === choice} onPress={() => setLevel(choice)} />
        ))}
      </OptionGroup>
      <View style={styles.example} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${t('onboarding.level.example')}: ${t(`onboarding.level.says.${level}`)}`}>
        <Text step="subhead" weight={500} tone="muted">
          {t('onboarding.level.example')}
        </Text>
        <View style={styles.message}>
          <View style={styles.avatar}>
            <Text step="headline" family="display" tone="onAccent" maxFontSizeMultiplier={1}>
              {t('onboarding.initial')}
            </Text>
          </View>
          <View style={styles.bubble}>
            <Text>{t(`onboarding.level.says.${level}`)}</Text>
          </View>
        </View>
      </View>
    </FirstRunStep>
  );
}

const styles = StyleSheet.create((theme) => ({
  example: {
    gap: theme.space[3],
    paddingTop: theme.space[4],
  },
  message: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.space[2.5],
  },
  avatar: {
    width: theme.size.control.sm,
    height: theme.size.control.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accentStrong,
  },
  bubble: {
    flex: 1,
    padding: theme.space[4],
    borderRadius: theme.radius['3xl'],
    borderBottomLeftRadius: theme.radius.xs,
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.card,
  },
}));
