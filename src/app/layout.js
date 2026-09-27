import "./globals.css";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import localFont from "next/font/local";
import Providers from "./providers";

const vazirmatn = localFont({
  src: "../fonts/Vazirmatn/Vazirmatn[wght].woff2",
  display: "swap",
  weight: "300 800",
  variable: "--font-vazirmatn",
});

export const metadata = {
  title: "پنل مدیریت باشگاه",
  description: "سیستم مدیریت باشگاه و امور مالی",
};
export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body
        className={`${vazirmatn.className} min-h-full bg-[var(--background)] text-[var(--foreground)] antialiased`}
      >
        <Providers>
          <Sidebar />

          <div className="min-h-screen lg:mr-72">
            <Header />

            <main className="w-full px-4 py-6 sm:px-6 lg:px-8">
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
