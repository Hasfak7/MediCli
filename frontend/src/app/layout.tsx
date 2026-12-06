import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MediChannel - Hospital Channelling and Appointment System',
  description: 'A secure, real-time hospital channelling system for Lanka Care Hospital Colombo',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased relative selection:bg-teal-500/30 selection:text-teal-200`}>
        {/* Subtle Clinical Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-15%,rgba(20,184,166,0.16),transparent)]"
        />

        <AuthProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
          <footer className="border-t border-slate-800/80 bg-slate-950/90 py-6 px-4">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span className="font-medium text-slate-400">MediChannel © 2026 Lanka Care Hospital Colombo</span>
              </div>
              <div>
                All personal &amp; medical records protected with AES-256-GCM encryption
              </div>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
