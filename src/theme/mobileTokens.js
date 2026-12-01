// Exact values from mobile Theme.kt, Color.kt, Shape.kt and Type.kt.
// The web action foreground uses the existing background token for AA small text.
export const mobileTokens = Object.freeze({
  primary: '#008DDA', onPrimary: '#FFFFFF', secondary: '#38BDF8',
  background: '#0B1320', surface: '#142033', surfaceElevated: '#1E2D44',
  text: '#F8FAFC', textSecondary: '#94A3B8', border: '#334155', outline: '#64748B',
  success: '#22C55E', warning: '#F59E0B', error: '#EF4444',
  radius: { small: 8, medium: 12, large: 16, extraLarge: 24 },
  fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
});

export const mobileCssVariables = {
  '--color-bg': mobileTokens.background,
  '--color-surface-panel': mobileTokens.surface,
  '--color-surface-elevated': mobileTokens.surfaceElevated,
  '--color-surface-input': mobileTokens.background,
  '--color-border': mobileTokens.border,
  '--color-border-focus': mobileTokens.secondary,
  '--color-action-primary': mobileTokens.primary,
  '--color-gold': mobileTokens.secondary,
  '--color-gold-hover': mobileTokens.secondary,
  '--color-gold-subtle': 'rgb(56 189 248 / 12%)',
  '--color-gold-border': mobileTokens.outline,
  '--color-text-primary': mobileTokens.text,
  '--color-text-secondary': mobileTokens.textSecondary,
  '--color-text-muted': mobileTokens.textSecondary,
  '--color-success': mobileTokens.success,
  '--color-warning': mobileTokens.warning,
  '--color-danger': mobileTokens.error,
  '--color-neutral': mobileTokens.textSecondary,
  '--font-family': mobileTokens.fontFamily,
  '--radius-sm': '8px', '--radius-md': '12px', '--radius-lg': '16px', '--radius-xl': '24px',
};

export function mobilePreferenceVariables(contrast = 'normal') {
  return contrast === 'high' ? { ...mobileCssVariables,
    '--color-bg': '#000000', '--color-surface-panel': '#0A0A0A',
    '--color-surface-elevated': '#141414', '--color-text-primary': '#FFFFFF',
    '--color-text-secondary': '#E5E7EB', '--color-text-muted': '#E5E7EB', '--color-border': '#CBD5E1',
  } : mobileCssVariables;
}
