import type { ReactNode } from 'react';
import { ScopedTheme, useUnistyles } from 'react-native-unistyles';

/**
 * Inicio's garage look for a screen inside the tabs (PR #54): the `garage`
 * palette in light, the night theme in night (Garage is not art-directed for
 * night). Draws no view, so the screen's scroll stays its first view.
 */
export function GarageLook({ children }: { children: ReactNode }) {
  const { rt } = useUnistyles();
  return <ScopedTheme name={rt.themeName === 'dark' ? 'dark' : 'garage'}>{children}</ScopedTheme>;
}
