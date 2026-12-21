import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["edge-tts-universal"],
  async redirects() {
    // Short, shareable booking links for print/marketing (business cards etc.).
    // Temporary (307) so the target can change later without browser caching.
    const doubleCondoBooking =
      "https://notchcondos.guestybookings.com/properties/68eeb561cce11f00119cac37" +
      "?utm_source=short_link&utm_medium=print&utm_campaign=double_condo";
    // Legacy print/marketing hosts. After each host is attached to this Vercel
    // project, send every path to the matching https destination.
    // statusCode 301 (not permanent: true) so clients get HTTP 301, not 308.
    // Host values are regexes; dots are escaped so they match literally.
    const hostRedirects = (
      hosts: string[],
      destination: string,
    ) =>
      hosts.flatMap((host) =>
        ["/", "/:path*"].map((source) => ({
          source,
          has: [{ type: "host" as const, value: host }],
          destination,
          statusCode: 301 as const,
        })),
      );
    return [
      ...hostRedirects(
        ["mybransonapp\\.com", "www\\.mybransonapp\\.com"],
        "https://mybransonvacation.com/branson",
      ),
      ...hostRedirects(
        ["branson-condo\\.com", "www\\.branson-condo\\.com"],
        "https://mybransonvacation.com",
      ),
      ...["/doublecondo", "/DoubleCondo", "/double-condo", "/book/double-condo"].map(
        (source) => ({ source, destination: doubleCondoBooking, permanent: false }),
      ),
      // Short link for the Silver Dollar Suite direct booking page.
      ...["/suite", "/book/silver-dollar-suite"].map((source) => ({
        source,
        destination: "/property/silver-dollar-suite",
        permanent: false,
      })),
      // Klein listing renamed: old property URL moves permanently (308).
      {
        source: "/property/silver-dollar-city-adventure-escape",
        destination: "/property/silver-dollar-adventure-escape",
        permanent: true,
      },
      {
        source: "/property/remodeled-condo",
        destination: "/property/silver-dollar-hideaway",
        permanent: true,
      },
      {
        source: "/property/scotts-unit",
        destination: "/property/silver-dollar-hideaway",
        permanent: true,
      },
      {
        source: "/property/no-stairs-condo",
        destination: "/property/silver-dollar-hideaway",
        permanent: true,
      },
      {
        source: "/property-photos/scotts-unit/:path*",
        destination: "/property-photos/silver-dollar-hideaway/:path*",
        permanent: true,
      },
      {
        source: "/guidebook/scotts-unit",
        destination: "/guidebook/remodeled-condo",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [{ source: "/owners", destination: "/owners.html" }];
  },
  async headers() {
    return [
      {
        source: "/jeb",
        headers: [{ key: "Permissions-Policy", value: "microphone=(self)" }],
      },
      {
        source: "/kiosk.html",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
      {
        source: "/reports/kiosks",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/kiosk-version.json",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
      {
        // Test guidebook only. The door code is rendered on this route and must
        // not be cached, indexed, or leaked via Referer. No other route matches.
        source: "/guidebook-test/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
          { key: "CDN-Cache-Control", value: "no-store" },
          { key: "Vercel-CDN-Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
