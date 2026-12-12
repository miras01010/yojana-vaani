import type { Metadata, Viewport } from "next";
import { Fraunces, Mukta, Noto_Sans_Oriya, Noto_Serif_Oriya, Tiro_Devanagari_Hindi } from "next/font/google";
import "./globals.css";

// Mukta: body text (Latin + Devanagari). Tiro Devanagari Hindi: Hindi headings.
// Fraunces: English headings and the big rupee figures. Noto Oriya pair for Odia.
const mukta = Mukta({ variable: "--font-mukta", subsets: ["latin", "devanagari"], weight: ["400", "500", "600", "700"] });
const tiro = Tiro_Devanagari_Hindi({ variable: "--font-tiro", subsets: ["latin", "devanagari"], weight: "400", style: ["normal", "italic"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["500", "600", "700"] });
const oriya = Noto_Sans_Oriya({ variable: "--font-oriya", subsets: ["oriya"], weight: ["400", "500", "600"] });
const oriyaSerif = Noto_Serif_Oriya({ variable: "--font-oriya-serif", subsets: ["oriya"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: "Yojana Saathi — find the government schemes you can get",
  description:
    "Speak in Hindi, English or Odia and find out which Odisha and central government schemes you qualify for, and what documents to carry.",
};

export const viewport: Viewport = { themeColor: "#1c2450" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="hi"
      className={`${mukta.variable} ${tiro.variable} ${fraunces.variable} ${oriya.variable} ${oriyaSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
