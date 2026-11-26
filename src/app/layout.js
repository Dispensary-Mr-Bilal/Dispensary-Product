import './globals.css';
import { Inter, Montserrat } from 'next/font/google';
import { ThemeProvider } from '@/components/providers/ThemeProvider';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const montserrat = Montserrat({
  subsets: ['latin'],
  variable: '--font-montserrat',
  weight: ['600', '700'],
  display: 'swap',
});

export const metadata = {
  title: 'DMS — Dispensary Management System',
  description: 'Complete Dispensary, Clinic, and Healthcare Management ERP Platform',
  icons: {
    icon: [
      { url: '/img/favicon.png', type: 'image/png' },
    ],
    shortcut: '/img/favicon.png',
    apple: '/img/favicon.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${montserrat.variable}`}>
      <body className="min-h-screen bg-[#F8FAFC] dark:bg-[#071629] text-[#102746] dark:text-white antialiased font-sans selection:bg-[#087F8C] selection:text-white">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
