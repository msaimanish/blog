import type { Place } from '../worlds/map';

/** Every page has an address of its own. The stop being looked at follows a #, and an open post is /blog/<post>. */
const PATHS: Record<Place, string> = { cortex: '/', work: '/work', about: '/about', toolkit: '/toolkit', milestones: '/milestones', notes: '/blog', contact: '/contact' };
export const address = (place: Place, stop = '', read = false) => read && stop ? `/blog/${stop}` : PATHS[place] + location.search + (stop ? `#${stop}` : '');

export function route(): { place: Place; stop: string; read: string } {
  // Links from before, like /#/work/nexcord, still lead to the same thing.
  if (location.hash.startsWith('#/')) {
    const [, place, stop = '', mode] = location.hash.split('/');
    history.replaceState(history.state, '', address(place in PATHS ? place as Place : 'cortex', stop, mode === 'read'));
  }
  const [, page, slug = ''] = location.pathname.split('/');
  const place = (Object.keys(PATHS) as Place[]).find(p => PATHS[p] === `/${page}`) ?? 'cortex', read = place === 'notes' ? slug : '';
  return { place, stop: read || decodeURIComponent(location.hash.slice(1)), read };
}
