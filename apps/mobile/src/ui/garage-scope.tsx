import type { ReactNode } from 'react';
import { ScopedTheme, useUnistyles } from 'react-native-unistyles';

/**
 * Draws its children on Garage's palette in light and on night in night
 * (Garage is not art-directed for night). The in-app screens and sheets with
 * the garage look wrap their content in it.
 */
export function GarageScope({ children }: { children: ReactNode }) {
  const { rt } = useUnistyles();
  return <ScopedTheme name={rt.themeName === 'dark' ? 'dark' : 'garage'}>{children}</ScopedTheme>;
}
