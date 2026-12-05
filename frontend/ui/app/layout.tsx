import type { Metadata, Viewport } from 'next';
import '@meridiani/components/style.css';
import './globals.css';
import { gameText } from './gameText';
import { themeInitScript } from './themeInitScript';
import { AuthProvider } from './AuthProvider';
import AppChrome from './AppChrome';

export const metadata: Metadata = {
  title: { default: gameText.metadata.title, template: gameText.metadata.template },
  description: gameText.metadata.description,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="sl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <AuthProvider>
          <AppChrome>{children}</AppChrome>
        </AuthProvider>
      </body>
    </html>
  );
}
