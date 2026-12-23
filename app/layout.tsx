/**
 * Root Layout for Mercedonius Calendar
 *
 * Provides the HTML structure for the entire application.
 */

import Footer from './components/footer';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SettingsProvider } from './components/settings-context';
import { I18nProvider } from './components/i18n-provider';
import { AppProvider } from './context/AppContext.jsx';
import { AccessProvider } from './components/access-context';

export const metadata: Metadata = {
  title: 'Mercedonius — 13-Month Astronomical Calendar',
  description:
    'Mercedonius: a 13-month astronomical calendar with zodiac constellations, eclipses, moon phases, planetary weekdays and chakra frequencies.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Mercedonius',
  },
  icons: {
    apple: '/icons/apple-touch-icon.png',
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0a12',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" translate="yes">
      <body>
        <AppProvider>
          <I18nProvider>
            <SettingsProvider>
              <AccessProvider>
                <div className="celestial-background" />
                {children}
                <Footer />
              </AccessProvider>
            </SettingsProvider>
          </I18nProvider>
        </AppProvider>
      </body>
    </html>
  );

}
