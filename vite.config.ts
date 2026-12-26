import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { marked } from 'marked';
import { defineConfig, type Plugin } from 'vite';

const SITE = 'https://www.msaimanish.tech', POSTS = 'src/content/posts';
const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Every post keeps its own address, /blog/<slug>, with its own title and description for search engines and shared links. The page then opens the post inside the 3D site. */
function pages(): Plugin {
  return {
    name: 'pages', apply: 'build',
    closeBundle() {
      const shell = readFileSync('dist/index.html', 'utf8');
      const page = (path: string, title: string, about: string, words: string, article = false) => {
        const swap = (html: string, find: RegExp, to: string) => { if (!find.test(html)) throw new Error(`index.html no longer matches ${find}`); return html.replace(find, () => to); };
        let html = swap(shell, /<title>.*?<\/title>/, `<title>${safe(title)} | Manish</title>`);
        for (const key of ['name="description"', 'property="og:description"']) html = swap(html, new RegExp(`<meta ${key} content="[^"]*"`), `<meta ${key} content="${safe(about)}"`);
        html = swap(html, /<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${safe(title)}"`);
        html = swap(html, /<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${SITE}${path}"`);
        html = swap(html, /<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${SITE}${path}"`);
        if (article) html = swap(html, /<meta property="og:type" content="[^"]*"/, '<meta property="og:type" content="article"');
        html = swap(html, /(?<=class="leave-plain"><a href=")[^"]*/, `/classic${path}/`);
        html = swap(html, /<noscript>[\s\S]*?<\/noscript>/, `<noscript>${words}</noscript>`);
        mkdirSync(`dist${path}`, { recursive: true }); writeFileSync(`dist${path}/index.html`, html);
      };
      const posts = readdirSync(POSTS).filter(f => f.endsWith('.md')).map(file => {
        const [, head, body] = readFileSync(`${POSTS}/${file}`, 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)!;
        const field = (k: string) => head.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, 'm'))?.[1] ?? '';
        return { slug: file.replace('.md', ''), title: field('title'), summary: field('summary'), date: field('updated') || field('date'), body };
      }).sort((a, b) => b.date.localeCompare(a.date));
      for (const p of posts) page(`/blog/${p.slug}`, p.title, p.summary, `<article><h1>${safe(p.title)}</h1>${marked.parse(p.body, { async: false })}</article>`, true);
      page('/blog', 'Blog', 'Notes by Sai Manish Reddy M on the work behind the work.', `<h1>Blog</h1><ul>${posts.map(p => `<li><a href="/blog/${p.slug}">${safe(p.title)}</a></li>`).join('')}</ul>`);
      page('/contact', 'Contact', 'Get in touch with Sai Manish Reddy M.', '<h1>Contact</h1><p><a href="mailto:msaimanishreddy123@gmail.com">msaimanishreddy123@gmail.com</a></p>');
      const url = (path: string, date = '') => `<url><loc>${SITE}${path}</loc>${date && `<lastmod>${date}</lastmod>`}</url>`;
      writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${url('/')}${url('/contact')}${url('/blog')}${posts.map(p => url(`/blog/${p.slug}`, p.date)).join('')}</urlset>\n`);
    },
  };
}

export default defineConfig({
  plugins: [pages()],
  // The previous site lives in classic/ and is none of this one's business.
  optimizeDeps: { entries: ['index.html'] },
  server: { port: 5199, strictPort: true, watch: { ignored: ['**/classic/**'] } },
  preview: { port: 5198, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, rollupOptions: { input: ['index.html', '404.html'] } },
});
