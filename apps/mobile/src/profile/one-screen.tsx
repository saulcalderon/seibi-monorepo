import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { openLegal } from '@/lib/legal';
import { Button, IconButton } from '@/ui/button';
import { Icon } from '@/ui/icon';
import { Sky } from '@/ui/sky';
import { Text } from '@/ui/text';
import { CarImage, type CarLook } from '@/vehicle/car-image';
import { CarStage } from '@/vehicle/car-stage';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';

/** docs/PLAN.md → Seibi One. The store's own prices take their place with the purchase. */
const PLANS = ['yearly', 'monthly'] as const;
type Plan = (typeof PLANS)[number];
const BENEFITS = ['cars', 'assistant', 'report'] as const;

const SECOND: CarLook = { brand: 'Hyundai', model: 'Accent', year: 2021, bodyType: 'sedan', render: null };

/**
 * Seibi One, for more than one car. The purchase opens with the App Store
 * release: until then it says so instead of offering a button that fails,
 * and everything in it is free to use.
 */
export function OneScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { vehicles } = useGarage();
  const { active } = useActiveVehicle(vehicles);
  const [plan, setPlan] = useState<Plan>('yearly');
  const second = vehicles.find((v) => v.id !== active?.id) ?? SECOND;
  return (
    <View style={styles.screen} testID="one-screen">
      <Sky strength={1} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.space[4] }]}>
        <View style={styles.stage}>
          <View style={styles.behind}>
            <CarImage vehicle={second} width={width * 0.6} decorative />
          </View>
          <CarStage vehicle={active} width={width} share={0.66} segments={EMPTY_SEGMENTS} />
        </View>
        <View style={styles.words}>
          <Text weight={600} tone="accent">
            {t('one.name')}
          </Text>
          <Text step="title1" family="display" heading>
            {t('one.title')}
          </Text>
          <View style={styles.benefits}>
            {BENEFITS.map((benefit) => (
              <View key={benefit} style={styles.benefit}>
                <View style={styles.check}>
                  <Icon name="check" size="xs" tone="accent" fixed />
                </View>
                <Text weight={500} style={styles.shrink}>
                  {t(`one.benefits.${benefit}`)}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.plans} accessibilityRole="radiogroup">
            {PLANS.map((id) => (
              <PlanCard key={id} id={id} selected={plan === id} onPress={() => setPlan(id)} />
            ))}
          </View>
          <Text step="subhead" tone="muted">
            {t('one.free')}
          </Text>
          <Button testID="one-buy" size="lg" block disabled label={t('one.soon')} />
          <Text step="footnote" tone="muted" align="center">
            {t('one.soonBody')}
          </Text>
          <View style={styles.legal}>
            {(['terms', 'privacy'] as const).map((document) => (
              <Pressable key={document} accessibilityRole="link" onPress={() => void openLegal(document, theme.colors.accent)} style={styles.link}>
                <Text step="footnote" weight={500} tone="muted">
                  {t(`profile.legal.${document}`)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
      <View style={styles.close}>
        <IconButton testID="one-close" variant="secondary" icon="close" label={t('common.close')} onPress={() => router.back()} />
      </View>
    </View>
  );
}

function PlanCard({ id, selected, onPress }: { id: Plan; selected: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  styles.useVariants({ selected });
  const words = { name: t(`one.plans.${id}.name`), price: t(`one.plans.${id}.price`), note: t(`one.plans.${id}.note`) };
  return (
    <Pressable testID={`one-plan-${id}`} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${words.name}, ${words.price}, ${words.note}`} onPress={onPress} style={styles.plan}>
      <Text step="subhead" weight={500} tone="muted">
        {words.name}
      </Text>
      <Text step="title2" family="display" numeric>
        {words.price}
      </Text>
      <Text step="subhead" tone="muted">
        {words.note}
      </Text>
      {id === 'yearly' ? (
        <Text step="subhead" weight={600} tone="accent">
          {t('one.trial')}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  content: {
    flexGrow: 1,
  },
  stage: {
    paddingTop: theme.space[16],
  },
  behind: {
    position: 'absolute',
    top: theme.space[6],
    right: theme.space[1],
  },
  words: {
    gap: theme.space[3],
    paddingTop: theme.space[4],
    paddingHorizontal: theme.space[5],
  },
  benefits: {
    gap: theme.space[2.5],
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
  },
  check: {
    width: theme.space[6],
    height: theme.space[6],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accentSoft,
  },
  shrink: {
    flexShrink: 1,
  },
  plans: {
    flexDirection: 'row',
    gap: theme.space[2.5],
  },
  plan: {
    flex: 1,
    padding: theme.space[4],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    // An outline, so choosing never moves the layout.
    outlineStyle: 'solid',
    variants: {
      selected: {
        true: { outlineWidth: theme.size.border.focus, outlineColor: theme.colors.ink },
        false: { outlineWidth: theme.size.border.thin, outlineColor: theme.colors.line },
      },
    },
  },
  legal: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.space[5],
  },
  link: {
    minHeight: theme.size.target,
    justifyContent: 'center',
  },
  close: {
    position: 'absolute',
    top: theme.space[4],
    left: theme.space[4],
  },
}));
