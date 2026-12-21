import type { Metadata, ResolvingMetadata } from "next";
import { buildSiteGraphJsonLd, safeJsonLd } from "@/lib/schema";
import { DEFAULT_OG_DESCRIPTION, DEFAULT_TITLE, SITE_NAME } from "@/lib/site-meta";

export async function generateMetadata(
  _: unknown,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const prev = await parent;
  return {
    alternates: { canonical: "/" },
    openGraph: {
      title: DEFAULT_TITLE,
      description: DEFAULT_OG_DESCRIPTION,
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url: "/",
      images: prev.openGraph?.images,
    },
  };
}

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = safeJsonLd(buildSiteGraphJsonLd());
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      {children}
    </>
  );
}
