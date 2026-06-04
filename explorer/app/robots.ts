import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://ardor.tools";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // search is a redirect endpoint — no value in crawling it
      disallow: ["/search"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
