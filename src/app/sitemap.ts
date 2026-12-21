import type { MetadataRoute } from "next";
import { absoluteUrl, publicPagePaths } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPagePaths().map((path) => ({
    url: absoluteUrl(path),
  }));
}
