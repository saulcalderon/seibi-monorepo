import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button, IconButton } from '@/ui/button';
import { FormLayout } from '@/ui/form';
import { Text } from '@/ui/text';

import type { Step } from './flow';
import { useStep } from './state';

/**
 * One first-run step: the way back, where it sits among the steps, one
 * question, and its action at the bottom, which rides on the keyboard.
 */
export function FirstRunStep({
  step,
  title,
  body,
  paint,
  error,
  footer,
  children,
}: {
  step: Step;
  title: string;
  body?: string;
  /** The car's paint tints the light once there is a car. */
  paint?: string | null;
  /** Something the step tried to save and couldn't, over its action. */
  error?: string | null;
  footer: ReactNode;
  children?: ReactNode;
}) {
  return (
    <FormLayout
      divider={false}
      testID={`first-run-${step}`}
      sky={1}
      paint={paint}
      header={<StepBar step={step} />}
      footer={
        <>
          {error ? (
            <Text testID={`first-run-${step}-error`} step="subhead" weight={500} tone="overdue" align="center" accessibilityRole="alert" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          {footer}
        </>
      }
    >
      <View style={styles.heading}>
        <Text heading step="largeTitle" family="display" testID={`first-run-${step}-title`}>
          {title}
        </Text>
        {body ? <Text tone="muted">{body}</Text> : null}
      </View>
      {children}
    </FormLayout>
  );
}

/** «Continuar», the black pill every step ends with. */
export function ContinueButton({ step, label, disabled, loading, onPress }: { step: Step; label?: string; disabled?: boolean; loading?: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  return <Button testID={`first-run-${step}-continue`} block size="lg" label={label ?? t('onboarding.continue')} disabled={disabled} loading={loading} onPress={onPress} />;
}

/** The way back, a line per step and «3 de 11». The first step has nowhere to go back to. */
function StepBar({ step }: { step: Step }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { index, count } = useStep(step);
  const place = t('onboarding.place', { index: index + 1, count });
  return (
    <View style={[styles.bar, { paddingTop: insets.top + theme.space[2] }]}>
      {index > 0 ? <IconButton testID="first-run-back" variant="secondary" icon="back" label={t('common.back')} onPress={() => router.back()} /> : null}
      <View style={styles.progress} accessible accessibilityRole="progressbar" accessibilityLabel={t('onboarding.step', { index: index + 1, count })}>
        <View style={styles.lines}>
          {Array.from({ length: count }, (_, i) => (
            <Line key={i} done={i <= index} />
          ))}
        </View>
        <Text testID="first-run-place" step="subhead" weight={500} tone="muted" numeric>
          {place}
        </Text>
      </View>
    </View>
  );
}

function Line({ done }: { done: boolean }) {
  styles.useVariants({ done });
  return <View style={styles.line} />;
}

const styles = StyleSheet.create((theme) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
    paddingHorizontal: theme.space[5],
    paddingBottom: theme.space[3],
  },
  progress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
    minHeight: theme.size.target,
  },
  lines: {
    flex: 1,
    flexDirection: 'row',
    gap: theme.space[1],
  },
  line: {
    flex: 1,
    height: theme.size.stepBar,
    borderRadius: theme.radius.pill,
    variants: {
      done: {
        true: { backgroundColor: theme.colors.ink },
        false: { backgroundColor: theme.scene.track },
      },
    },
  },
  heading: {
    gap: theme.space[1.5],
  },
}));
