import type { MetadataRoute } from "next";
import { getBaseUrl } from "@/lib/shop";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/", "/my", "/success"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
