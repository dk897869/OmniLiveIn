/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#060818',
        surface: '#10152D',
        'surface-2': '#151B38',
        primary: '#7C3AED',
        secondary: '#2563EB',
        accent: '#EC4899',
        cyan: '#00D4FF',
        orange: '#FF9F43',
        muted: '#A0A8C0',
        success: '#22C55E',
        danger: '#EF4444',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'neon-purple': '0 0 24px rgba(124, 58, 237, 0.35)',
        'neon-blue': '0 0 24px rgba(0, 212, 255, 0.30)',
        'neon-pink': '0 0 24px rgba(236, 72, 153, 0.32)',
        'glass-card': '0 12px 40px rgba(0, 0, 0, 0.45)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #EC4899 0%, #7C3AED 55%, #2563EB 100%)',
        'cta-gradient': 'linear-gradient(90deg, #EC4899 0%, #7C3AED 100%)',
        'signup-gradient': 'linear-gradient(90deg, #9333EA 0%, #EC4899 50%, #FF9F43 100%)',
        'blue-gradient': 'linear-gradient(90deg, #00D4FF 0%, #2563EB 100%)',
        'girl-card': 'linear-gradient(135deg, rgba(236,72,153,0.45) 0%, rgba(124,58,237,0.28) 100%)',
        'boy-card': 'linear-gradient(135deg, rgba(0,212,255,0.40) 0%, rgba(37,99,235,0.28) 100%)',
        'random-card': 'linear-gradient(135deg, rgba(124,58,237,0.55) 0%, rgba(37,99,235,0.35) 100%)',
      },
      animation: {
        'radar-ping': 'radarPing 2.4s cubic-bezier(0, 0, 0.2, 1) infinite',
        'float-slow': 'floatSlow 6s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2.2s ease-in-out infinite',
      },
      keyframes: {
        radarPing: {
          '0%': { transform: 'scale(0.85)', opacity: '0.8' },
          '75%, 100%': { transform: 'scale(2.1)', opacity: '0' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.65' },
          '50%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
