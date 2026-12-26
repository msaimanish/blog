import type { Metadata } from 'next';
import './globals.css';
import './folio.css';
import './writing.css';
import './navigation.css';
import './chat.css';
import NavSlider from '@/components/NavSlider';
import EffectsCanvas from '@/components/EffectsCanvas';
import ChatBubble from '@/components/ChatBubble';
import ThemeToggle from '@/components/ThemeToggle';
import To3D from '@/components/To3D';

const SITE_URL = 'https://www.msaimanish.tech';

const SITE_TITLE =
  'Manish';

const SITE_DESCRIPTION =
  'Sai Manish Reddy M is an AI Intern at Smartshopz LLP and a Computer Science student at GITAM University. Explore his work in computer vision, AI agents, and full-stack engineering.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: SITE_TITLE,
    template: '%s | Manish',
  },

  description: SITE_DESCRIPTION,

  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Manish',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },

  twitter: {
    card: 'summary_large_image',
    images: ['/opengraph-image'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Fonts load in parallel with the stylesheet (this replaces the @import that used to sit at the top of globals.css). */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Shared across all routes by the App Router root layout. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,700;12..96,800&family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&display=swap" />
        {/* Apply the saved theme before first paint so dark-mode visitors never see a white flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('manish-portfolio-theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}",
          }}
        />
      </head>
      <body>
        <EffectsCanvas />
        <div className="site-controls">
          <NavSlider />
          <ThemeToggle />
        </div>
        <main className="site-shell">{children}</main>
        <ChatBubble />
        {process.env.NEXT_PUBLIC_BASE && <To3D />}
      </body>
    </html>
  );
}
