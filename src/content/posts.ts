import { marked } from 'marked';

export type Post = { slug: string; title: string; date: string; summary: string; tags: string[]; minutes: number; body: string };
const files = import.meta.glob('./posts/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const SITE = 'https://www.msaimanish.tech';

export const posts: Post[] = Object.entries(files).map(([path, raw]) => {
  const [, head, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)!;
  const field = (k: string) => head.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, 'm'))?.[1] ?? '';
  return {
    slug: path.split('/').pop()!.replace('.md', ''), title: field('title'), date: field('date'), summary: field('summary'),
    tags: [...(head.split(/^tags:/m)[1]?.split(/^\w+:/m)[0] ?? '').matchAll(/-\s+(.+)/g)].map(m => m[1].trim()),
    minutes: Math.max(1, Math.ceil(body.trim().split(/\s+/).length / 220)), body,
  };
}).sort((a, b) => b.date.localeCompare(a.date));

export const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
// Links between posts and pages point at the live site.
export const html = (post: Post) => (marked.parse(post.body, { async: false }) as string)
  .replace(/href="\//g, `href="${SITE}/`).replace(/<a href="http/g, '<a target="_blank" rel="noreferrer" href="http');
