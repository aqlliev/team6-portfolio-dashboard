// Root layout: wraps every page with the same <html>, fonts and global styles.
// Fonts are loaded with next/font, which downloads them at build time and serves them from our own
// site (no request to Google from the visitor's browser, and no layout jump while fonts load).
import { IBM_Plex_Mono, IBM_Plex_Sans, Instrument_Serif } from 'next/font/google';
import './globals.css';

const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-serif' });
const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono' });

export const metadata = {
  title: 'The Portfolio Ledger · Team 6',
  description: 'How would a mix of Korean and US stocks have done over the last 5 years?',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
