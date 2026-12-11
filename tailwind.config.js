/** Prastova design tokens. Colours, radii, shadows and spacing REPLACE Tailwind defaults (no `extend`). */
const px = (n) => `${n}px`
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // 1 unit = 8px. Half unit = 4px. Anything finer is a hairline.
    spacing: {
      0: '0', px: '1px', 0.5: px(4), 1: px(8), 1.5: px(12), 2: px(16), 2.5: px(20), 3: px(24), 4: px(32),
      5: px(40), 6: px(48), 7: px(56), 8: px(64), 9: px(72), 10: px(80), 12: px(96), 14: px(112), 16: px(128),
      20: px(160), 24: px(192), 30: px(240), 35: px(280), 40: px(320),
    },
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      paper: '#FFFFFF',
      mist: { DEFAULT: '#F2F4F8', 2: '#E6EAF0' },     // cool light grey surfaces
      rule: { DEFAULT: '#D3D9E1', strong: '#9AA5B5' }, // thin dividers
      ink: { DEFAULT: '#14213D', 2: '#3B475E', 3: '#566176', 4: '#7A8496', hover: '#0D1730' },
      accent: { DEFAULT: '#4F46E5', hover: '#4338CA', tint: '#EEF0FF', soft: '#C7CBFA' }, // navigation, primary action, now-line
      amber: { DEFAULT: '#C77700', ink: '#8A5200', tint: '#FBF0DC' },  // billable time only
      green: { DEFAULT: '#1F7A4D', tint: '#E3F2EA' },                  // paid only
      red: { DEFAULT: '#B3261E', tint: '#FBE7E5' },                    // overdue / disputed only
    },
    borderRadius: { none: '0', sm: '6px', DEFAULT: '8px', md: '12px', lg: '16px', xl: '20px', full: '9999px' },
    boxShadow: { none: 'none', DEFAULT: 'none', card: '0 1px 2px rgba(20,33,61,.05), 0 6px 16px -6px rgba(20,33,61,.10)', float: '0 2px 4px rgba(20,33,61,.04), 0 24px 48px -16px rgba(20,33,61,.22)', pop: '0 1px 0 rgba(20,33,61,.12), 0 8px 16px -8px rgba(20,33,61,.28)' },
    fontFamily: {
      sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      cond: ['"IBM Plex Sans Condensed"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
    },
    fontSize: {
      '2xs': ['11px', '16px'], xs: ['12px', '16px'], sm: ['13px', '20px'], base: ['14px', '24px'],
      md: ['16px', '24px'], lg: ['18px', '24px'], xl: ['20px', '24px'], '2xl': ['24px', '32px'],
      '3xl': ['32px', '40px'], '4xl': ['48px', '56px'], '5xl': ['64px', '72px'],
    },
    extend: {
      minHeight: { touch: '56px' },
      minWidth: { touch: '56px' },
      transitionDuration: { DEFAULT: '150ms', state: '150ms' },
    },
  },
  plugins: [],
}
