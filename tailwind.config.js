/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        inter: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        pack: ['var(--font-pack)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Packs (exam prep and paid document builders): a quiet clinical-chart palette, deliberately unlike any
        // government or regulator site. All text colours pass WCAG AA on white and on pack-paper.
        pack: {
          ink: '#17262A',
          muted: '#4A5C5F',
          teal: '#0B6B61',
          tealDark: '#084F48',
          tealWash: '#E6F2EF',
          paper: '#F6F8F7',
          rule: '#D3DEDB',
          amber: '#8A4B00',
          amberWash: '#FDF3E3',
          ok: '#1D6B3A',
          okWash: '#E7F4EC',
          bad: '#B42318',
          badWash: '#FDECEA',
        },
        'canada-red': '#E31837',
        'canada-red-dark': '#8C031E',
        canada: {
          red: '#E31837',
          darkRed: '#8C031E',
          leaf: '#E31837',
          accent: '#FF4D4D',
          subtle: '#FFF1F2',
        },
        modern: {
          glass: 'rgba(255, 255, 255, 0.4)',
          glassBorder: 'rgba(255, 255, 255, 0.5)',
          glassDark: 'rgba(15, 23, 42, 0.7)',
          glassDarkBorder: 'rgba(255, 255, 255, 0.1)',
          neutral: {
            50: '#F8FAFC',
            100: '#F1F5F9',
            200: '#E2E8F0',
            300: '#CBD5E1',
            400: '#94A3B8',
            500: '#64748B',
            600: '#475569',
            700: '#334155',
            800: '#1E293B',
            900: '#0F172A',
          },
        },
      },
      backgroundImage: {
        'mesh-gradient':
          'radial-gradient(at 0% 0%, hsla(0, 100%, 98%, 1) 0, transparent 50%), radial-gradient(at 100% 0%, hsla(350, 100%, 92%, 1) 0, transparent 50%)',
        'glass-gradient':
          'linear-gradient(135deg, rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0.1))',
        'bento-gradient':
          'linear-gradient(180deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0) 100%)',
      },
      boxShadow: {
        glass: '0 2px 8px 0 rgba(0, 0, 0, 0.02)',
        'glass-hover': '0 4px 16px 0 rgba(227, 24, 55, 0.04)',
        premium:
          '0 4px 6px -1px rgba(0, 0, 0, 0.01), 0 2px 4px -1px rgba(0, 0, 0, 0.005)',
        bento:
          '0 0 0 1px rgba(0,0,0,0.01), 0 1px 3px rgba(0,0,0,0.01)',
        'bento-hover':
          '0 0 0 1px rgba(227, 24, 55, 0.03), 0 4px 12px rgba(227, 24, 55, 0.03)',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out forwards',
        'slide-up': 'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-in-right':
          'slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        mesh: 'mesh 30s ease infinite',
        float: 'float 8s ease-in-out infinite',
        glow: 'glow 4s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(30px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(100%)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        mesh: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-15px)' },
        },
        glow: {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '0.8' },
        },
      },
    },
  },
  plugins: [],
};
