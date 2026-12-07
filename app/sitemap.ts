import type { MetadataRoute } from "next";
import { allPosts } from "@/lib/posts";
import { absUrl } from "@/lib/site";
import { publicPages, type PublicPath } from "@/lib/seo";

/**
 * Public canonical routes plus published posts. Static pages omit lastmod
 * rather than pretending every deployment changed their content.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absUrl("/lidar"), changeFrequency: "weekly", priority: 0.9 },
    { url: absUrl("/lidar/map"), changeFrequency: "weekly", priority: 0.9 },
    ...(Object.keys(publicPages) as PublicPath[]).map((path) => ({
      url: absUrl(path),
      changeFrequency: "monthly" as const,
      priority: path === "/" ? 1 : path === "/privacy" || path === "/terms" ? 0.3 : 0.8,
    })),
  ];

  const postRoutes: MetadataRoute.Sitemap = allPosts().map((p) => ({
    url: absUrl(`/blog/${p.slug}`),
    lastModified: new Date((p.updated ?? p.date) + "T00:00:00"),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...postRoutes];
}
