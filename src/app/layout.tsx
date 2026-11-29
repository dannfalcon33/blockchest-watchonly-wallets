import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Rajdhani } from "next/font/google";
import type { ReactNode } from "react";
import { getThemeFromCookie } from "@/lib/settings/preferences";
import "./globals.css";

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-rajdhani",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#07090D",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  applicationName: "BLOCKCHEST",
  title: {
    default: "BLOCKCHEST · Watch-Only Terminal",
    template: "%s | BLOCKCHEST",
  },
  description:
    "Private watch-only crypto portfolio terminal for Bitcoin, Ethereum, Solana, and BNB Chain.",
  icons: {
    icon: [{ url: "/icons/blockchest-icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icons/blockchest-icon.svg"],
    apple: [{ url: "/icons/blockchest-icon.svg", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    title: "BLOCKCHEST",
    statusBarStyle: "black-translucent",
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const initialTheme = await getThemeFromCookie();

  return (
    <html
      lang="en"
      data-theme={initialTheme}
      className={`${rajdhani.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
