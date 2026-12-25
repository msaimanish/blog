import type { MetadataRoute } from 'next';
import { getPosts } from '@/lib/blog';

const SITE_URL = 'https://www.msaimanish.tech';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_URL}/contact`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/blog`,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...getPosts().map(({ slug, date, updated }) => ({
      url: `${SITE_URL}/blog/${slug}`,
      lastModified: updated || date || undefined,
    })),
  ];
}
