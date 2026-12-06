import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import { SupportChatWidget } from "@/components/SupportChatWidget";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.gettradequote.co.uk"),
  title: "TradeQuote AI — Voice-to-PDF Quotes for UK Tradespeople",
  description:
    "Turn a 20-second voice note into a branded A4 PDF quote from your van. Built for Gas Safe, NICEIC & FMB UK tradespeople with automatic 20% VAT.",
  alternates: {
    canonical: "https://www.gettradequote.co.uk",
  },
  openGraph: {
    title: "TradeQuote AI — Voice-to-PDF Quotes for UK Tradespeople",
    description:
      "Turn a 20-second voice note into a branded A4 PDF quote from your van. Built for Gas Safe, NICEIC & FMB UK tradespeople with automatic 20% VAT.",
    url: "https://www.gettradequote.co.uk",
    siteName: "TradeQuote AI",
    locale: "en_GB",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#06090F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GB"
      className={`${plusJakarta.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} dark h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full bg-[#06090F] text-slate-100 font-sans selection:bg-amber-400/30 selection:text-amber-200">
        {children}
        <SupportChatWidget />
      </body>
    </html>
  );
}
