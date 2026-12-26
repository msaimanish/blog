// Packs the previous site's chat route, its notes and the post list into api/chat.mjs, the one server function of this repository.
// Run after changing classic/app/api/chat, classic/lib or a post: npm run chat
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const root = new URL('..', import.meta.url).pathname, posts = `${root}classic/content/blog`;
export async function pack() {
  const field = (head, k) => head.match(new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, 'm'))?.[1] ?? '';
  const list = readdirSync(posts).filter(f => /\.mdx?$/.test(f)).map(f => { const head = readFileSync(`${posts}/${f}`, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)[1]; return { slug: f.replace(/\.mdx?$/, ''), title: field(head, 'title'), summary: field(head, 'summary'), date: field(head, 'date'), draft: field(head, 'draft') === 'true' }; })
    .filter(p => !p.draft).sort((a, b) => b.date.localeCompare(a.date));
  const stand = { 'next/server': 'export const NextResponse = Response;', '@/lib/blog': `export const getPosts = () => ${JSON.stringify(list)};` };
  const out = await build({
    root, configFile: false, logLevel: 'silent', publicDir: false,
    plugins: [{ name: 'stand-ins', enforce: 'pre', resolveId: id => id in stand ? `\0${id}` : id.startsWith('@/') ? `${root}classic/${id.slice(2)}.ts` : null, load: id => stand[id.slice(1)] ?? null }],
    build: { write: false, ssr: `${root}classic/app/api/chat/route.ts`, target: 'node22', minify: false, rollupOptions: { output: { format: 'es' } } },
  });
  return `// Made by tools/chat.mjs from classic/app/api/chat/route.ts: change that, then run npm run chat.\n${[out].flat()[0].output[0].code}`;
}
if (process.argv[1] === new URL(import.meta.url).pathname) { writeFileSync(`${root}api/chat.mjs`, await pack()); console.log('api/chat.mjs written'); }
