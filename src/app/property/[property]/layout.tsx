import type { Metadata } from "next";
import { metadataForPropertyPage } from "@/lib/seo";

type Props = { params: Promise<{ property: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { property } = await params;
  return metadataForPropertyPage(property);
}

export default function PropertyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
