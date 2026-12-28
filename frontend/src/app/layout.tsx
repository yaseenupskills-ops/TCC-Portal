import type { Metadata } from "next";
import { Arima, Cormorant_Garamond, Inter } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const arima = Arima({
  variable: "--font-arima",
  subsets: ["latin", "tamil"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TCC Portal",
  description:
    "Member portal for the Tamil Computing Club (TCC) — profiles, work uploads, QR attendance, and weekly tasks.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${arima.variable} ${cormorant.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-bg-app text-text-primary font-sans selection:bg-vermilion/40 selection:text-text-primary">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
