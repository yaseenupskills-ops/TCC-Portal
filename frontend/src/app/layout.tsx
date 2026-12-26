import type { Metadata } from "next";
import { Arima, Inter } from "next/font/google";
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

export const metadata: Metadata = {
  title: "TCC Portal",
  description:
    "Member portal for the Tamil Computing Club (TCC) — profiles, member IDs, and QR attendance.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${arima.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-stone-bg text-stone-text font-sans selection:bg-vermilion/40 selection:text-stone-text">
        {children}
      </body>
    </html>
  );
}
