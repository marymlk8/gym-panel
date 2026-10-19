import "./globals.css";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import localFont from "next/font/local";
import Providers from "./providers";
import Script from "next/script";

const vazirmatn = localFont({
  src: "../fonts/Vazirmatn/Vazirmatn[wght].woff2",
  display: "swap",
  weight: "200 600",
  variable: "--font-vazirmatn",
});

export const metadata = {
  title: "پنل مدیریت باشگاه",
  description: "سیستم مدیریت باشگاه و امور مالی",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl" className="h-full" suppressHydrationWarning>
      <head>
  {/* اسکریپت آنتی‌فلیکر تم با استاندارد Next.js */}
  <Script
    id="theme-initializer"
    strategy="beforeInteractive"
    dangerouslySetInnerHTML={{
      __html: `
        (function() {
          try {
            var theme = localStorage.getItem('gym-theme') || 'emerald';
            var mode = localStorage.getItem('gym-theme-mode') || 'system';
            var root = document.documentElement;

            root.setAttribute('data-theme', theme);

            if (mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
              root.classList.add('dark');
            } else {
              root.classList.remove('dark');
            }
          } catch (e) {
            console.error('Theme script error:', e);
          }
        })();
      `,
    }}
  />
</head>

      <body
        className={`${vazirmatn.className} ${vazirmatn.variable} min-h-full bg-[var(--background)] text-[var(--foreground)] antialiased`}
      >
        <Providers>
          <div className="bg-orbs" aria-hidden="true" />
          <Sidebar />

          <div className="min-h-screen lg:mr-64">
            <Header />

            <main className="w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              <div className="mx-auto w-full max-w-7xl">
                {children}
              </div>
            </main>

            <Footer />
          </div>
        </Providers>
      </body>
    </html>
  );
}
