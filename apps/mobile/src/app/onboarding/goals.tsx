import { useTranslation } from 'react-i18next';

import { useUpdateProfile } from '@/data/profile/queries';
import { GOALS, type Goal } from '@/onboarding/flow';
import { Option, OptionGroup } from '@/onboarding/option';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import type { IconName } from '@/ui/icon';

const ICONS: Record<Goal, IconName> = {
  dont_miss: 'reminders',
  spend_less: 'money',
  fair_price: 'eye',
  resale_history: 'tag',
  understand: 'guide',
};

/** «¿Qué quieres lograr con Seibi?» (`profiles.goals`), none, one or several. */
export default function GoalsStep() {
  const { t } = useTranslation();
  const { goals, setGoals } = useFirstRun();
  const { advance } = useStep('goals');
  const update = useUpdateProfile();

  const toggle = (goal: Goal) => setGoals(GOALS.filter((g) => (g === goal ? !goals.includes(g) : goals.includes(g))));
  const next = () => {
    update.mutate({ goals: [...goals] });
    advance();
  };

  return (
    <FirstRunStep step="goals" title={t('onboarding.goals.title')} body={t('onboarding.goals.body')} footer={<ContinueButton step="goals" onPress={next} />}>
      <OptionGroup label={t('onboarding.goals.title')} multiple>
        {GOALS.map((goal) => (
          <Option key={goal} multiple icon={ICONS[goal]} title={t(`onboarding.goals.${goal}`)} selected={goals.includes(goal)} onPress={() => toggle(goal)} testID={`first-run-goal-${goal}`} />
        ))}
      </OptionGroup>
    </FirstRunStep>
  );
}
