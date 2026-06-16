import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'Flappy Bird Global | Zero-Stack Leaderboard',
  description:
    'Play Flappy Bird, compete on the global leaderboard, and scale from zero to millions with serverless AWS.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <div className="relative min-h-screen overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(78,192,202,0.25),_transparent_45%),radial-gradient(circle_at_bottom_right,_rgba(247,201,72,0.18),_transparent_35%)]" />
          <Navbar />
          <main className="relative mx-auto max-w-6xl px-4 pb-16 pt-24">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
