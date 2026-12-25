import type { Metadata, Viewport } from 'next'
import { Golos_Text, Unbounded } from 'next/font/google'
import './globals.css'

const displayFont = Unbounded({
  subsets: ['cyrillic', 'latin'],
  variable: '--font-unbounded',
  display: 'swap',
})

const bodyFont = Golos_Text({
  subsets: ['cyrillic', 'latin'],
  variable: '--font-golos',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Волна — плеер без рекламы',
  description:
    'Слушайте свою музыку с телефона или компьютера: без рекламы, без интернета и без регистрации. Треки хранятся только на вашем устройстве.',
  applicationName: 'Волна',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Волна',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  formatDetection: { telephone: false, email: false, address: false },
}

export const viewport: Viewport = {
  themeColor: '#0b0c0e',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className={`${displayFont.variable} ${bodyFont.variable} bg-background`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">{children}</body>
    </html>
  )
}
