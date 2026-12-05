import type { Metadata } from 'next';
import { Outfit, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'CHRONO-COURIER — The Heist That Happened Four Times',
  description:
    'One Heist. Four Timelines. Infinite Possibilities. A 2D top-down time-loop stealth puzzle heist game.',
  openGraph: {
    title: 'CHRONO-COURIER — The Heist That Happened Four Times',
    description:
      'Coordinate four versions of yourself across 30-second timelines to steal the Chrono Relics.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CHRONO-COURIER',
    description: 'One Heist. Four Timelines. Infinite Possibilities.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${jakarta.variable} ${jetbrainsMono.variable} dark`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#060A13] text-slate-100 font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-200 overflow-x-hidden"
      >
        {children}
      </body>
    </html>
  );
}
