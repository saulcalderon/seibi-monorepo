import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { Button } from '@/ui/button';
import { ErrorState, Skeleton, SkeletonGroup, TextSkeleton } from '@/ui/feedback';
import { Text } from '@/ui/text';

/*
 * What the sheets share besides their header (`src/ui/sheet.tsx`): waiting for
 * the garage, a message in place of the content, and an error line.
 */

/** A sheet with a message instead of its content (loading, a load error, a stale link), and «Cerrar». */
export function SheetMessage({ children, testID }: { children: ReactNode; testID: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View testID={testID} style={styles.message}>
      {children}
      <Button variant="secondary" block label={t('common.close')} onPress={() => router.back()} />
    </View>
  );
}

/**
 * Draws a sheet once the garage is in hand: the tab under it has usually
 * loaded it already; a sheet opened by a link waits for it, or offers
 * «Reintentar».
 */
export function WithGarage({ children, testID }: { children: (garage: ReturnType<typeof useGarage>) => ReactNode; testID: string }) {
  const { theme } = useUnistyles();
  const garage = useGarage();
  if (garage.isLoading) {
    return (
      <SheetMessage testID={`${testID}-loading`}>
        <SkeletonGroup>
          <TextSkeleton step="title3" width="55%" />
          <Skeleton width="100%" height={theme.size.field} round="xl" />
        </SkeletonGroup>
      </SheetMessage>
    );
  }
  if (garage.isError) {
    return (
      <SheetMessage testID={`${testID}-load-error`}>
        <ErrorState onRetry={garage.refetch} />
      </SheetMessage>
    );
  }
  return children(garage);
}

/** A save that failed, read out as it appears. */
export function SheetError({ message, testID }: { message: string; testID: string }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text testID={testID} step="subhead" weight={500} tone="overdue">
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  message: {
    gap: theme.space[4],
    padding: theme.space[5],
  },
}));
