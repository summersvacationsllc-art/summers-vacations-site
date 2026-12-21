import { notFound } from "next/navigation";
import { PROPERTY_DETAILS } from "@/lib/property-details";
import { buildVacationRentalJsonLd, safeJsonLd } from "@/lib/schema";
import { PROPERTIES, propertyKeyFromPageSlug } from "@/lib/site";
import PropertyPageClient from "./PropertyPageClient";

type Props = { params: Promise<{ property: string }> };

export default async function PropertyPage({ params }: Props) {
  const { property } = await params;
  const key = propertyKeyFromPageSlug(property || "");
  const detail = PROPERTY_DETAILS[key];
  const card = PROPERTIES.find((p) => p.slug === key);

  if (!detail || !card) {
    notFound();
  }

  const schema = buildVacationRentalJsonLd(key);

  return (
    <>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
        />
      )}
      <PropertyPageClient slug={key} />
    </>
  );
}
