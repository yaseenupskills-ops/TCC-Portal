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

/**
 * Runs synchronously before first paint so there is zero flash of the wrong theme.
 */
const THEME_INIT_SCRIPT = `(function(){try{var k="tcc-theme";var p=localStorage.getItem(k);var t=(p==="light"||p==="dark")?p:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${arima.variable} ${cormorant.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-bg-app text-text-primary font-sans selection:bg-primary/25 selection:text-text-primary">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
