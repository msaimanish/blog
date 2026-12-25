/** A small picture of what stands behind each portal, shown until the real thing is ready. Made by `npm run windows`. */
const files = import.meta.glob('./windows/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
export const glimpse = (name: string): string | undefined => files[`./windows/${name}.webp`];
