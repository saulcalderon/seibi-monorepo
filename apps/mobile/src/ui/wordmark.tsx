import type { TypeStep } from '@/theme/tokens';

import { Text } from './text';

export interface WordmarkProps {
  step?: TypeStep;
  testID?: string;
}

/**
 * The name set in the app's own type, lower case. It is drawing, not words to
 * read: it does not grow with the system text size, and VoiceOver and
 * TalkBack skip it, so whatever holds it carries the brand name.
 */
export function Wordmark({ step = 'title2', testID }: WordmarkProps) {
  return (
    <Text testID={testID} step={step} family="display" allowFontScaling={false} accessible={false} importantForAccessibility="no">
      {WORDMARK}
    </Text>
  );
}

const WORDMARK = 'seibi';
