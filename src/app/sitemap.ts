import type { MetadataRoute } from "next";
import blogService from "../service/blogService";
import { SITE_URL, STATE_SLUGS } from "../lib/seo";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/state-explorer/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/group-explorer/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/rank-data/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/blog-post/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/contact-us/`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  const stateRoutes: MetadataRoute.Sitemap = STATE_SLUGS.map((slug) => ({
    url: `${SITE_URL}/state-explorer/${slug}/`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  let blogRoutes: MetadataRoute.Sitemap = [];
  try {
    const res = await blogService.getAllBlogs();
    if (res?.data?.success && Array.isArray(res.data.data)) {
      blogRoutes = res.data.data
        .filter((blog: any) => Boolean(blog?.slug))
        .map((blog: any) => ({
          url: `${SITE_URL}/blog-post/${blog.slug}/`,
          lastModified: blog.updatedAt ? new Date(blog.updatedAt) : now,
          changeFrequency: "monthly" as const,
          priority: 0.7,
        }));
    }
  } catch {
    // Graceful fallback when backend API is unavailable during static build
  }

  return [...staticRoutes, ...stateRoutes, ...blogRoutes];
}
