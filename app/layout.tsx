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

const SITE = "https://yojanavaani.vercel.app";
const TITLE = "Yojana Vaani — find the government schemes you can get";
const DESCRIPTION =
  "Speak in Odia, Hindi or English and find out which Odisha and central government schemes you qualify for, what documents to carry and where to apply.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "Yojana Vaani",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_IN",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "An Odia farming family by their house and paddy fields" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og.jpg"] },
};

export const viewport: Viewport = { themeColor: "#1c2450" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${mukta.variable} ${tiro.variable} ${fraunces.variable} ${oriya.variable} ${oriyaSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
