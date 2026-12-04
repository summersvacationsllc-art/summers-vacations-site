import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import Script from "next/script";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_DESCRIPTION,
  DEFAULT_TITLE,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site-meta";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const GA_MEASUREMENT_ID = "G-LGZ67283DT";
const GA_INLINE_SCRIPT = [
  "window.dataLayer = window.dataLayer || [];",
  "function gtag(){window.dataLayer.push(arguments);}",
  "gtag('js', new Date());",
  "gtag('config', '" + GA_MEASUREMENT_ID + "');",
].join("\n");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_OG_DESCRIPTION,
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${fraunces.variable} antialiased`}
    >
      <body className="min-h-screen flex flex-col font-sans">
        <Script
          src={"https://www.googletagmanager.com/gtag/js?id=" + GA_MEASUREMENT_ID}
          strategy="afterInteractive"
        />
        <Script
          id="google-analytics"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{ __html: GA_INLINE_SCRIPT }}
        />
        {children}
      </body>
    </html>
  );
}
