import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === "preview") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // Private routes separately send noindex/noarchive headers; robots isn't access control.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/checkout/"] },
    sitemap: SITE_ORIGIN + "/sitemap.xml",
  };
}
