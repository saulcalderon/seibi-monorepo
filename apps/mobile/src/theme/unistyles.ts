import { StyleSheet } from 'react-native-unistyles';

import { art, palettes, scenes, shadows, type PaletteName } from './palettes';
import { Appearance } from 'react-native';

import { getThemePreference } from './preference';
import { themePlan } from './theme-choice';
import { fonts, largeTextScale, maxIconScale, opacity, radius, size, space, typeScale } from './tokens';

/**
 * Seibi's Unistyles themes. Imported once, from the app entry (`index.ts`),
 * before any `StyleSheet.create` runs.
 *
 * Components read roles from the theme in `StyleSheet.create((theme) => …)`
 * and never write a raw colour or size. A theme change (the phone's, or the
 * person's preference) updates the styles natively, without re-rendering
 * React; only components that call `useUnistyles()` re-render.
 */
function themeFrom(palette: PaletteName) {
  return {
    colors: palettes[palette],
    shadow: shadows[palette],
    art: art[palette],
    /** The sky, the platform and the tracks. */
    scene: scenes[palette],
    space,
    radius,
    size,
    opacity,
    type: typeScale,
    fonts,
    largeTextScale,
    maxIconScale,
  };
}

/**
 * `light` and `dark` follow the system (Unistyles reserves those two names
 * for adaptive themes; `dark` is the night palette).
 */
export const themes = {
  light: themeFrom('light'),
  dark: themeFrom('night'),
};

type AppThemes = typeof themes;

declare module 'react-native-unistyles' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Unistyles' documented way to type the themes.
  export interface UnistylesThemes extends AppThemes {}
}

const plan = themePlan(getThemePreference());

StyleSheet.configure({
  themes,
  settings: plan.theme ? { initialTheme: plan.theme } : { adaptiveThemes: true },
});

// Native views (alerts, `@expo/ui` controls, the status bar) follow React Native's scheme: a fixed choice sets it too.
if (plan.theme) Appearance.setColorScheme(plan.nativeScheme);
