import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin, Bakbak_One } from "next/font/google";
import report from "@/data/catalog/report.json";
import "./globals.css";

// Bakbak One: an Indian hand-lettered poster face, for the sign. Anek Latin (variable, with a width axis) for everything else.
const bakbak = Bakbak_One({ variable: "--font-bakbak", weight: "400", subsets: ["latin", "latin-ext"] });
const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin", "latin-ext"], axes: ["wdth"] });
// Anek Devanagari for Hindi: picked by :lang(hi), and the fallback for any Devanagari in Latin text.
const anekDeva = Anek_Devanagari({ variable: "--font-anek-deva", subsets: ["devanagari"], display: "swap" });

/** Sets the saved theme before the first paint, so a dark-mode shopper never sees a white flash. */
const THEME_SCRIPT = `try{var t=localStorage.getItem("jhola:theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;

// The public address, used for link previews (og:url, og:image). Read at build time: on the server
// it comes from /opt/jhola/.env.production.local (https://jhola.ramiyer.tech).
const TITLE = "Jhola: an AI agent that builds your grocery cart";
const SITE_URL = process.env.SITE_URL || "http://localhost:3000";
/** "3,300+": the catalogue size, rounded down so it stays true as products come and go. */
const CATALOG_SIZE = `${(Math.floor(report.products / 100) * 100).toLocaleString("en-IN")}+`;
const DESCRIPTION = `Jhola is an AI shopping agent you chat with. Describe a dish, a list or an occasion and it builds a cart of groceries and household items from ${CATALOG_SIZE} real products: in stock, the right amounts, within budget. Then change anything by asking.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s · Jhola" },
  description: DESCRIPTION,
  applicationName: "Jhola",
  authors: [{ name: "Ram Iyer", url: "https://github.com/iyerbrah" }],
  // Link previews (LinkedIn, Slack, WhatsApp, email). The image comes from app/opengraph-image.tsx.
  openGraph: { type: "website", url: "/", siteName: "Jhola", title: TITLE, description: DESCRIPTION, locale: "en_IN" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0a5a32" },
    { media: "(prefers-color-scheme: dark)", color: "#0f6b3c" },
  ],
  // The phone layout pins the composer to the bottom: let it sit above the home indicator.
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // Font variables go on <html> so the theme tokens (defined on :root) can see them.
    <html lang="en" className={`${bakbak.variable} ${anek.variable} ${anekDeva.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
