import type { Metadata } from "next";
import { parseSupplyOrderQuery, type SearchParamRecord } from "@/lib/supply-order";
import { SupplyOrderView } from "./SupplyOrderView";

export const metadata: Metadata = {
  title: "Supply order | Summers Vacations LLC",
  description: "Owner supply order for Summers Vacations LLC.",
  robots: { index: false, follow: false },
};

export default async function SupplyOrderPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamRecord>;
}) {
  const order = parseSupplyOrderQuery(await searchParams);
  return <SupplyOrderView order={order} />;
}
