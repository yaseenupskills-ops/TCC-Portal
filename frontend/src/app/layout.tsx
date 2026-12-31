import type { Metadata, Viewport } from "next";
import { Hind_Madurai, Inter, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const hindMadurai = Hind_Madurai({
  variable: "--font-hind-madurai",
  subsets: ["latin", "tamil"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TCC Portal | தமிழ் கணினி மன்றம்",
  description:
    "Official Tamil Computing Club portal for projects, certificates, QR attendance, and weekly team tasks.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF7F0" },
    { media: "(prefers-color-scheme: dark)", color: "#14112B" },
  ],
};

/**
 * Applies the saved theme (or Light by default) before first paint to avoid flicker.
 */
const THEME_INIT_SCRIPT = `(function(){try{var k="tcc-theme";var p=localStorage.getItem(k);var t=(p==="dark")?"dark":(p==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):"light");document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","light");}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${inter.variable} ${hindMadurai.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-bg-app text-text-primary font-sans selection:bg-gold/50 selection:text-text-primary">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
