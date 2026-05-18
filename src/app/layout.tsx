import type { Metadata } from 'next';
import { Inter, Outfit } from 'next/font/google';
import './globals.css';
import { auth } from '@/lib/auth';
import AuthSessionProvider from '@/app/providers';

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin']
});

const outfit = Outfit({
  variable: '--font-heading',
  subsets: ['latin']
});

export const metadata: Metadata = {
  title: 'Intentio — Goal Setting & Tracking Portal',
  description: 'Enterprise OKR lifecycle management: goal setting, approval workflows, quarterly check-ins, and compliance auditing.',
  keywords: ['Intentio', 'OKRs', 'Goal Setting', 'Performance Tracking', 'Enterprise SaaS'],
  authors: [{ name: 'Intentio HR & Operations' }]
};

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
        <AuthSessionProvider session={session}>
          {children}
        </AuthSessionProvider>
      </body>
    </html>
  );
}
