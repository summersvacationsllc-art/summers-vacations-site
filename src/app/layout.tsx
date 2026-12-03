import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";

// Weight-axis variable fonts from @fontsource-variable (OFL files sit beside them).
// The previous next/font/google calls named discrete weights and did not set
// Fraunces axes, so SOFT, WONK, and opsz are not included. Every value passed to
// next/font/local is a literal because Turbopack reads the call at compile time.
// unicode-range is the latin subset next/font/google applied to these families.
const plusJakarta = localFont({
  src: [
    {
      path: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2",
      weight: "800",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-plus-jakarta",
  declarations: [
    { prop: "font-family", value: "Plus Jakarta Sans" },
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

const Fraunces = localFont({
  src: [
    {
      path: "../fonts/fraunces-latin-wght-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/fraunces-latin-wght-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/fraunces-latin-wght-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-fraunces",
  adjustFontFallback: "Times New Roman",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

const GA_MEASUREMENT_ID = "G-LGZ67283DT";
const GA_INLINE_SCRIPT = [
  "window.dataLayer = window.dataLayer || [];",
  "function gtag(){window.dataLayer.push(arguments);}",
  "gtag('js', new Date());",
  "gtag('config', '" + GA_MEASUREMENT_ID + "');",
].join("\n");

export const metadata: Metadata = {
  title: "My Branson Vacation | Family Condos Near Table Rock Lake",
  description:
    "Warm, local hosting for your Branson family vacation. Clean condos near Silver Dollar City, Table Rock Lake, and the Strip — we take care of everything so you can just have fun.",
  openGraph: {
    title: "My Branson Vacation | Family Condos Near Table Rock Lake",
    description:
      "High-value Branson stays with a local host who truly looks after your family. Book your adventure today.",
    type: "website",
    locale: "en_US",
    siteName: "My Branson Vacation",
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
      className={`${plusJakarta.variable} ${Fraunces.variable} antialiased`}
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
