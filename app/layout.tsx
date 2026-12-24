import type { Metadata } from 'next';
import { Space_Grotesk, Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ForexSync — MYR/VND Spot Rate, Historical Chart & Remittance Desk',
  description:
    'Convert Malaysian Ringgit to Vietnamese Dong and 18+ regional currencies, inspect multi-horizon historical curves, compare indicative remittance spreads, and browse cross rates.',
  openGraph: {
    title: 'ForexSync — MYR/VND Spot Rate & Remittance Desk',
    description:
      'Spot converter, multi-horizon historical chart, indicative remittance comparison, and cross-currency matrix.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakarta.variable} ${ibmPlexMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="font-sans antialiased bg-[var(--canvas)] text-[var(--ink)] selection:bg-[var(--accent)] selection:text-white"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
