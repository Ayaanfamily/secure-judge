import type { Metadata } from "next";
import { Newsreader, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Secure Judge",
  description: "IOI-style algorithmic contest judge and archive.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-paper text-ink font-sans flex flex-col">
        <Navbar />
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-8 py-8 md:py-10">
          {children}
        </main>
        <footer className="border-t border-rule mt-16">
          <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
            <span>SECURE JUDGE &mdash; IOI-STYLE EVALUATION SYSTEM</span>
            <span>JUDGE.JAINAYAAN.COM</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
