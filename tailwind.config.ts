import type { Config } from 'tailwindcss';

// Brand: tan #AB8D69 (from the logo). `brand-dark` is for text/buttons: #AB8D69 on white is only ~3:1 contrast.
// Type: one simple sans everywhere. The decorative serif (`font-hero`) is used for the homepage hero only.
const config: Config = {
  // relative: resolve globs from this file, not the shell's working directory
  content: { relative: true, files: ['./src/**/*.{ts,tsx}'] },
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#AB8D69', dark: '#74593A', light: '#D9C7AE' },
        walnut: { DEFAULT: '#1E1611', soft: '#2B2118' },
        bone: '#F7F3EC',
        sand: '#EFE8DD',
        line: '#E8E0D4',
        ink: '#241B13',
      },
      fontFamily: {
        display: ['var(--font-body)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        hero: ['var(--font-hero)', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(36,27,19,.04), 0 6px 20px rgba(36,27,19,.05)',
        lift: '0 2px 4px rgba(36,27,19,.05), 0 18px 40px rgba(36,27,19,.11)',
      },
    },
  },
  plugins: [],
};
export default config;
