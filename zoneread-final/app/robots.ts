import type { MetadataRoute } from "next";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://getzoneread.com";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/learn", "/support"],
        // Nothing behind auth or holding a family's contract should be indexed.
        disallow: ["/account", "/account/settings", "/admin", "/api/", "/reset", "/forgot"],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
