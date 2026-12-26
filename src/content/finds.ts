/**
 * Small true things about Manish, hidden in the objects. Each comes from the site's own pages or the notes the classic chat answers from.
 * `at` is the page and stop whose object tells it on a second tap. `wide` ones need more room than a phone has.
 */
export type Find = { id: string; at?: string; text: string; wide?: true; href?: string };
export const finds: Find[] = [
  { id: 'echoes', text: 'Still freezing: ECHOES, a C++ village where rumours spread.', wide: true, href: 'https://github.com/msaimanish/ECHOES' },
  { id: 'lights', text: 'You played every crystal. Look up.', wide: true },
  { id: 'name', text: 'The whole name is Sai Manish Reddy M.' },
  { id: 'toronto', text: 'I studied maths and physics in Toronto from 2022 to 2024.' },
  { id: 'flanges', at: 'work/invoice-reviewer', text: 'Its sample bill charges for 50 flanges. Only 40 arrived.' },
  { id: 'raid', at: 'work/raid-relay', text: 'Built for a Twitch raid’s first 60 seconds.' },
  { id: 'shapes', at: 'work/forceboard', text: 'It has 3D data structures you can play with, too.' },
  { id: 'beads', at: 'about/manish', text: 'That’s me, in {beads} beads.' },
  { id: 'physics', at: 'about/toronto', text: 'Quantum physics was one of my courses here.' },
  { id: 'first', at: 'about/matplotlib', text: 'My first contribution to someone else’s project.' },
  { id: 'django', at: 'toolkit/engineering', text: 'Slidesmart and tPay both ran on Django.' },
  { id: 'slides', at: 'milestones/cup', text: 'Slidesmart turned long YouTube videos into slides.' },
  { id: 'faces', at: 'milestones/pay', text: 'tPay learned from more than 3,000 images.' },
  { id: 'weeds', at: 'milestones/sprout', text: 'Our weed detector was trained on Google’s TPUs.' },
  { id: 'sky', at: 'contact/write', text: 'This sky keeps Hyderabad’s hours.' },
];

/** The results each project recorded, for the numbers beside the ice on Home. The full sentence is `proof` in portfolio.ts. */
export const gauges: Record<string, [number: string, words: string]> = {
  nexcord: ['54 of 54', 'test scenarios ended as expected'],
  'invoice-reviewer': ['4 of 4', 'errors found, once matches were confirmed'],
  ghostnet: ['1,000', 'malformed messages turned away'],
};
