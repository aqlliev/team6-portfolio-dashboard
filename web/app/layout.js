// Root layout: wraps every page with the same <html>, fonts and global styles.
// Fonts are loaded with next/font, which downloads them at build time and serves them from our own
// site (no request to Google from the visitor's browser, and no layout jump while fonts load).
import { IBM_Plex_Mono, IBM_Plex_Sans, Instrument_Serif } from 'next/font/google';
import './globals.css';

const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-serif' });
const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono' });

export const metadata = {
  title: '5-Year Portfolio Test · Team 6',
  description: 'Would ₩100M in 8 well-known Korean and US stocks have beaten the Korean stock market over five years? A data story with real prices.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
