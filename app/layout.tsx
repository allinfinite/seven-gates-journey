import type { Metadata } from 'next';
import './globals.css';

const site = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
export const metadata: Metadata = {
  ...(site ? {metadataBase: new URL(site)} : {}),
  title: { default: 'Seven Gates | A Guided Kabbalah Journey', template: '%s | Seven Gates' },
  description: 'Seven immersive 90-minute journeys through the emotional qualities of Kabbalah, with traditional Jewish musical inspiration, Hebrew prayer and English-guided contemplation. Created by Daniel Levy.',
  applicationName: 'Seven Gates',
  openGraph: {
    title: 'Seven Gates | A Guided Kabbalah Journey',
    description: 'Seven immersive 90-minute journeys. 10½ hours of music, prayer and contemplative guidance rooted in Jewish tradition.',
    type: 'website',
    locale: 'en_US',
    siteName: 'Seven Gates',
    images: [{ url: '/images/hero.webp', width: 1536, height: 1024, alt: 'The Seven Gates journey, a luminous gateway in a deep indigo landscape' }]
  },
  twitter: {
    card: 'summary_large_image', title: 'Seven Gates | A Guided Kabbalah Journey',
    description: 'A seven-part contemplative collection rooted in Jewish tradition.',
    images: ['/images/hero.webp']
  },
  icons: { icon: '/icon.svg' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
