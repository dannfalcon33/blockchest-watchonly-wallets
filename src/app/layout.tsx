import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { getThemeFromCookie } from "@/lib/settings/preferences";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#08090D",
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
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
