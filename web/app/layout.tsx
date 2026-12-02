import type { Metadata, Viewport } from 'next'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { Background } from '@/components/ui/Background'
import { fa } from '@/lib/fa'
import { themeScript } from '@/lib/theme'
import { Providers } from './providers'
import './globals.css'

// why: the variable font comes from the npm package and is self-hosted at build time (no runtime Google calls, CSP font-src 'self').
// It is limited to the Arabic-script ranges (incl. Persian digits) and has no generated Arial fallback face, so Persian
// gets Vazirmatn and every Latin run falls through to Geist (a catch-all fallback face earlier in the stack would swallow both).
const vazirmatn = localFont({
  src: '../node_modules/vazirmatn/fonts/webfonts/Vazirmatn[wght].woff2',
  weight: '100 900',
  variable: '--font-vazirmatn',
  display: 'swap',
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200D, U+060C' }],
})

export const metadata: Metadata = {
  title: fa.app.name,
  description: fa.app.description,
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e8eef5' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
  colorScheme: 'dark light',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // why: the inline script sets data-theme before hydration, so React must not warn about that attribute
    <html lang="fa" dir="rtl" suppressHydrationWarning className={`${vazirmatn.variable} ${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Background />
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
