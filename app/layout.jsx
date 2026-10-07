import './globals.css';

export const metadata = {
  title: 'CloudPOS & ERP — Next-Gen Enterprise Platform',
  description: 'Ultra-modern Cloud Wholesale & Retail POS, Multi-Business ERP, Real-Time Inventory & Finance Management System',
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,600&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-poppins antialiased selection:bg-indigo-500 selection:text-white bg-slate-50 text-slate-900 dark:bg-[#060813] dark:text-slate-100 transition-colors duration-300">
        {children}
      </body>
    </html>
  );
}
