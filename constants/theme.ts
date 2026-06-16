export const Colors = {
  background: '#0A0A0A',
  surface: '#1A1A1A',
  surfaceElevated: '#242424',
  border: '#2A2A2A',
  borderLight: '#333333',

  primary: '#FF6B35',
  primaryDark: '#CC5520',
  primaryMuted: 'rgba(255, 107, 53, 0.15)',

  walk: '#34C759',
  walkDark: '#248A3D',
  walkMuted: 'rgba(52, 199, 89, 0.15)',
  run: '#FF6B35',
  runDark: '#CC5520',
  runMuted: 'rgba(255, 107, 53, 0.15)',

  textPrimary: '#FFFFFF',
  textSecondary: '#8A8A8A',
  textTertiary: '#555555',

  success: '#34C759',
  warning: '#FF9F0A',
  error: '#FF453A',

  tabBar: '#111111',
  tabBarBorder: '#1C1C1C',

  overlayLight: 'rgba(255,255,255,0.06)',
  overlayDark: 'rgba(0,0,0,0.4)',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const Typography = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, letterSpacing: 0.37 },
  title1: { fontSize: 28, fontWeight: '700' as const, letterSpacing: 0.36 },
  title2: { fontSize: 22, fontWeight: '700' as const, letterSpacing: 0.35 },
  title3: { fontSize: 20, fontWeight: '600' as const, letterSpacing: 0.38 },
  headline: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.41 },
  body: { fontSize: 17, fontWeight: '400' as const, letterSpacing: -0.41 },
  callout: { fontSize: 16, fontWeight: '400' as const, letterSpacing: -0.32 },
  subhead: { fontSize: 15, fontWeight: '400' as const, letterSpacing: -0.24 },
  footnote: { fontSize: 13, fontWeight: '400' as const, letterSpacing: -0.08 },
  caption: { fontSize: 12, fontWeight: '400' as const, letterSpacing: 0 },
  timerHero: { fontSize: 96, fontWeight: '100' as const, letterSpacing: -4 },
  timerLabel: { fontSize: 16, fontWeight: '500' as const, letterSpacing: 3 },
  segmentLabel: { fontSize: 44, fontWeight: '700' as const, letterSpacing: 2 },
};

export const Shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
};
