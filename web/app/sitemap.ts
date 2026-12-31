import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { DOC_PAGES } from "@/lib/docs/nav";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const docs = DOC_PAGES.map((page) => `/docs/${page.slug}`);
  const paths = ["", "/download", "/docs", ...docs, "/releases", "/privacy"];

  return paths.map((path) => ({
    url: `${SITE_URL}${path || "/"}`,
    lastModified: now,
    changeFrequency: path === "" || path === "/download" ? "daily" : "weekly",
    priority: path === "" ? 1 : path === "/download" ? 0.9 : 0.6,
  }));
}
