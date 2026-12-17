// The «Tema» choice as plain data: what is stored and what each choice
// applies. `preference.ts` carries it out on the phone (the kv-store,
// Unistyles, React Native's colour scheme); this file has no native imports,
// so the unit tests read it.

/**
 * The theme the person picked: always `light` (the default until night is
 * designed, Saúl 2026-12-16) or `night`, or follow the phone (`system`). The PWA's Perfil calls these Auto, Claro and
 * Oscuro (`theme.<preference>` in es.json), in this order.
 */
export const THEME_PREFERENCES = ['system', 'light', 'night'] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

/** The stored value (`theme.v1`) as a preference: nothing stored is `light`. */
export function parseThemePreference(saved: string | null): ThemePreference {
  return saved === 'system' || saved === 'night' ? saved : 'light';
}

type SystemPlan = { stored: 'system'; adaptive: true; theme: null; nativeScheme: 'unspecified' };
type FixedPlan = { stored: 'night' | null; adaptive: false; theme: 'light' | 'dark'; nativeScheme: 'light' | 'dark' };

/**
 * What a preference applies:
 * - `stored`: the kv-store value, `null` to remove it (Claro is the default);
 * - `adaptive`: whether Unistyles follows the phone;
 * - `theme`: the Unistyles theme for a fixed choice. Unistyles reserves the
 *   names `light` and `dark` for following the system, so the night palette
 *   is registered as `dark`;
 * - `nativeScheme`: React Native's colour scheme, which native views (alerts,
 *   `@expo/ui` controls, the status bar) follow.
 */
export function themePlan(preference: ThemePreference): SystemPlan | FixedPlan {
  if (preference === 'system') return { stored: 'system', adaptive: true, theme: null, nativeScheme: 'unspecified' } as const;
  const theme = preference === 'night' ? 'dark' : 'light';
  return { stored: preference === 'night' ? 'night' : null, adaptive: false, theme, nativeScheme: theme } as const;
}
