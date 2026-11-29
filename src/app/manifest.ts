import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BLOCKCHEST — Watch-Only Crypto Terminal",
    short_name: "BLOCKCHEST",
    description:
      "Private watch-only crypto portfolio terminal for Bitcoin, Ethereum, Solana, and BNB Chain.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#08090D",
    theme_color: "#08090D",
    icons: [
      {
        src: "/icons/blockchest-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
