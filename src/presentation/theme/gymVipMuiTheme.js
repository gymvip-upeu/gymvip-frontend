import { createTheme } from '@mui/material/styles';
import { mobileTokens } from './mobileTokens.js';

export const gymVipDesignTokens = {
  notificationBadge: '#D92D3A',
  dark: {
    bgCanvas: '#0B0D12',
    bgSurface: '#141822',
    bgElevated: '#1C2230',
    goldPrimary: '#D4AF37',
    goldLight: '#E6C762',
    goldDark: '#A8861D',
    textPrimary: '#F3F4F6',
    textSecondary: '#9CA3AF',
    contrastOnGold: '#0B0D12',
    borderSubtle: 'rgba(212, 175, 55, 0.24)',
    borderStrong: 'rgba(243, 244, 246, 0.55)',
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',
  },
  light: {
    bgCanvas: '#F4F6F9',
    bgSurface: '#FFFFFF',
    bgElevated: '#F9FAFB',
    goldPrimary: '#9A7B1C',
    goldLight: '#B69121',
    goldDark: '#7C6112',
    textPrimary: '#111827',
    textSecondary: '#4B5563',
    contrastOnGold: '#FFFFFF',
    borderSubtle: '#D1D5DB',
    borderStrong: '#111827',
    success: '#047857',
    warning: '#B45309',
    error: '#B91C1C',
    info: '#1D4ED8',
  },
  soft: {
    bgCanvas: '#20252D', bgSurface: '#2A313C', bgElevated: '#343E4B',
    goldPrimary: '#E6C56F', goldLight: '#F0D797', goldDark: '#C5A44C',
    textPrimary: '#F7F4ED', textSecondary: '#C6CBD3', contrastOnGold: '#20252D',
    borderSubtle: '#596473', borderStrong: '#E2E8F0',
    success: '#6ED4AC', warning: '#F3CB77', error: '#FF8B91', info: '#8DBBFF',
  },
  mobile: {
    bgCanvas: mobileTokens.background, bgSurface: mobileTokens.surface, bgElevated: mobileTokens.surfaceElevated,
    goldPrimary: mobileTokens.primary, goldLight: mobileTokens.secondary, goldDark: mobileTokens.primary,
    textPrimary: mobileTokens.text, textSecondary: mobileTokens.textSecondary,
    contrastOnGold: mobileTokens.background, secondary: mobileTokens.secondary,
    borderSubtle: mobileTokens.border, borderStrong: '#CBD5E1',
    success: mobileTokens.success, warning: mobileTokens.warning, error: mobileTokens.error, info: mobileTokens.secondary,
  },
  palette: {
    bgCanvas: '#0B0D12',
    bgSurface: '#141822',
    bgElevated: '#1C2230',
    goldPrimary: '#D4AF37',
    goldLight: '#E6C762',
    goldDark: '#A8861D',
    textPrimary: '#F3F4F6',
    textSecondary: '#9CA3AF',
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',
    borderSubtle: 'rgba(212, 175, 55, 0.24)',
  },
  radius: 12,
};

export function createGymVipMuiTheme(mode = 'dark', contrast = 'normal') {
  const isLight = mode === 'light';
  const isMobile = mode === 'mobile';
  const isHighContrast = contrast === 'high';
  const tokens = gymVipDesignTokens[mode] || gymVipDesignTokens.dark;
  const borderColor = isHighContrast ? tokens.borderStrong : tokens.borderSubtle;

  return createTheme({
    palette: {
      mode: isLight ? 'light' : 'dark',
      primary: {
        main: tokens.goldPrimary,
        light: tokens.goldLight,
        dark: tokens.goldDark,
        contrastText: tokens.contrastOnGold,
      },
      secondary: {
        main: tokens.secondary || tokens.info,
        contrastText: isMobile ? mobileTokens.background : '#FFFFFF',
      },
      background: {
        default: isMobile && isHighContrast ? '#000000' : tokens.bgCanvas,
        paper: isHighContrast && !isLight ? (isMobile ? '#0A0A0A' : '#090B10') : tokens.bgSurface,
      },
      text: {
        primary: isHighContrast ? (isLight ? '#000000' : '#FFFFFF') : tokens.textPrimary,
        secondary: isHighContrast ? (isLight ? '#1F2937' : '#E5E7EB') : tokens.textSecondary,
      },
      success: { main: tokens.success },
      warning: { main: tokens.warning },
      error: { main: tokens.error },
      divider: borderColor,
    },
    shape: {
      borderRadius: gymVipDesignTokens.radius,
    },
    typography: {
      fontFamily: "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif",
      h4: { fontWeight: 700, letterSpacing: '-0.02em' },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 600 },
      ...(isMobile ? {
        fontFamily: mobileTokens.fontFamily,
        h4: { fontSize: '1.75rem', lineHeight: '2.125rem', fontWeight: 700 },
        h5: { fontSize: '1.625rem', lineHeight: '2rem', fontWeight: 600 },
        h6: { fontSize: '1.125rem', lineHeight: '1.5rem', fontWeight: 600 },
        subtitle1: { fontSize: '0.9375rem', lineHeight: '1.25rem', fontWeight: 500 },
        body1: { fontSize: '0.9375rem', lineHeight: '1.375rem' },
        body2: { fontSize: '0.8125rem', lineHeight: '1.125rem' },
        button: { fontSize: '0.8125rem', lineHeight: '1rem', fontWeight: 600 },
        caption: { fontSize: '0.6875rem', lineHeight: '0.875rem', fontWeight: 500 },
      } : {}),
    },
    components: {
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: `${isHighContrast ? 2 : 1}px solid ${borderColor}`,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundColor: isHighContrast && !isLight ? (isMobile ? '#0A0A0A' : '#090B10') : tokens.bgSurface,
            border: `${isHighContrast ? 2 : 1}px solid ${borderColor}`,
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            borderRadius: 10,
          },
        },
      },
      ...(isMobile ? {
        MuiOutlinedInput: { styleOverrides: { notchedOutline: { borderColor: isHighContrast ? '#CBD5E1' : mobileTokens.outline } } },
      } : {}),
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
          },
        },
      },
    },
  });
}

export const gymVipMuiTheme = createGymVipMuiTheme('dark', 'normal');
export default gymVipMuiTheme;
